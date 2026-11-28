import http from "node:http";
import fs from "node:fs";
import path from "node:path";

function loadEnvFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const content = fs.readFileSync(filePath, "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore errors loading env files
  }
}

// Load .env.local first, then .env as fallback
const cwd = process.cwd();
loadEnvFile(path.join(cwd, ".env.local"));
loadEnvFile(path.join(cwd, ".env"));

const PORT = Number(process.env.VONAGE_RELAY_PORT) || 8787;
const HOST = "127.0.0.1";

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(data));
}

function handleCorsPreflight(res) {
  res.writeHead(204, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end();
}

function isLiveConfigured() {
  const key = process.env.VONAGE_API_KEY;
  const secret = process.env.VONAGE_API_SECRET;
  const dryRun = process.env.VONAGE_DRY_RUN === "true";
  return Boolean(key && secret && !dryRun);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);

  if (req.method === "OPTIONS") {
    handleCorsPreflight(res);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/vonage/health") {
    const live = isLiveConfigured();
    sendJson(res, 200, {
      ok: true,
      hasApiKey: Boolean(process.env.VONAGE_API_KEY),
      hasApiSecret: Boolean(process.env.VONAGE_API_SECRET),
      mode: live ? "live" : "dry_run",
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/vonage/sms") {
    let bodyText = "";
    req.on("data", (chunk) => {
      bodyText += chunk;
      if (bodyText.length > 50000) {
        req.destroy();
      }
    });

    req.on("end", async () => {
      let body;
      try {
        body = JSON.parse(bodyText);
      } catch {
        sendJson(res, 400, { ok: false, error: "Invalid JSON body" });
        return;
      }

      const rawTo = typeof body.to === "string" ? body.to.trim() : String(body.to || "").trim();
      const rawText = typeof body.text === "string" ? body.text.trim() : "";

      // Validate 'to': optional leading '+', 7 to 15 digits
      const phoneRegex = /^\+?[0-9]{7,15}$/;
      if (!rawTo || !phoneRegex.test(rawTo)) {
        sendJson(res, 400, {
          ok: false,
          error: "Validation failed: 'to' must be 7-15 digits with optional leading '+'",
        });
        return;
      }

      // Validate 'text': non-empty string, <= 1000 chars
      if (!rawText || rawText.length > 1000) {
        sendJson(res, 400, {
          ok: false,
          error: "Validation failed: 'text' must be non-empty and <= 1000 characters",
        });
        return;
      }

      if (isLiveConfigured()) {
        try {
          const from = process.env.VONAGE_FROM || "TribalOS";
          const vonageRes = await fetch("https://rest.nexmo.com/sms/json", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              api_key: process.env.VONAGE_API_KEY,
              api_secret: process.env.VONAGE_API_SECRET,
              from,
              to: rawTo.replace(/^\+/, ""),
              text: rawText,
            }),
          });

          const data = await vonageRes.json();
          const firstMsg = data?.messages?.[0];
          if (firstMsg?.status === "0") {
            sendJson(res, 200, {
              ok: true,
              mode: "live",
              messageId: firstMsg["message-id"],
            });
          } else {
            sendJson(res, 200, {
              ok: false,
              mode: "live",
              error: firstMsg?.["error-text"] || "Vonage delivery failed with non-zero status",
            });
          }
        } catch (err) {
          sendJson(res, 502, {
            ok: false,
            mode: "live",
            error: err instanceof Error ? err.message : "Failed to reach Vonage SMS API",
          });
        }
      } else {
        // Dry-run mode
        sendJson(res, 200, {
          ok: true,
          mode: "dry_run",
          messageId: `dryrun_${Date.now()}`,
          note: "Simulated Vonage SMS dispatch (set VONAGE_API_SECRET for live delivery)",
        });
      }
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: "Not found" });
});

server.listen(PORT, HOST, () => {
  // Safe log: never logs any secret values
  const live = isLiveConfigured();
  console.log(`[TribalOS] Vonage relay listening on http://${HOST}:${PORT} (mode: ${live ? "live" : "dry_run"})`);
});

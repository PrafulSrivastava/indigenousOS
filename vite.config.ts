/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const DEFAULT_GRADIUM_URL = "https://eu.api.gradium.ai/api/post/speech/tts";
const DEFAULT_GRADIUM_VOICE_ID = "YTpq7expH9539ERJ";

interface NodeProcessLike {
  cwd(): string;
  env: Record<string, string | undefined>;
}

const nodeProcess = (globalThis as unknown as { process?: NodeProcessLike })
  .process;

function readRequestBody(req: Connect.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = req as unknown as {
      on(event: string, listener: (arg?: unknown) => void): void;
    };
    const chunks: Uint8Array[] = [];
    const decoder = new TextDecoder();
    stream.on("data", (chunk) => {
      if (chunk instanceof Uint8Array) {
        chunks.push(chunk);
      } else if (typeof chunk === "string") {
        chunks.push(new TextEncoder().encode(chunk));
      }
    });
    stream.on("end", () => {
      const total = chunks.reduce((sum, c) => sum + c.length, 0);
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.length;
      }
      resolve(decoder.decode(merged));
    });
    stream.on("error", (err) => reject(err));
  });
}

function attachGradiumMiddleware(
  middlewares: Connect.Server,
  getApiKey: () => string
) {
  middlewares.use("/api/gradium/status", (_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ configured: Boolean(getApiKey()) }));
  });

  middlewares.use("/api/gradium/tts", async (req, res) => {
    const method = (req as unknown as { method?: string }).method;
    if (method !== "POST") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "GRADIUM_API_KEY is not configured" }));
      return;
    }

    try {
      const rawBody = await readRequestBody(req);
      const parsed = JSON.parse(rawBody) as {
        text?: string;
        voiceId?: string;
      };
      const text = typeof parsed.text === "string" ? parsed.text.trim() : "";
      if (!text) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Missing text" }));
        return;
      }

      const upstream = await fetch(DEFAULT_GRADIUM_URL, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          voice_id: parsed.voiceId || DEFAULT_GRADIUM_VOICE_ID,
          text: text.slice(0, 2000),
          output_format: "wav",
          only_audio: true,
        }),
      });

      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => "");
        res.statusCode = upstream.status;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            error: `Gradium API error ${upstream.status}: ${errText.slice(0, 200)}`,
          })
        );
        return;
      }

      const audioBytes = new Uint8Array(await upstream.arrayBuffer());
      res.statusCode = 200;
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Cache-Control", "no-store");
      res.end(audioBytes);
    } catch (err) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : "Gradium proxy error",
        })
      );
    }
  });
}

function gradiumProxyPlugin(apiKey: string): Plugin {
  const getKey = () => apiKey || nodeProcess?.env.GRADIUM_API_KEY || "";
  return {
    name: "indigenous-os-gradium-proxy",
    configureServer(server) {
      attachGradiumMiddleware(server.middlewares, getKey);
    },
    configurePreviewServer(server) {
      attachGradiumMiddleware(server.middlewares, getKey);
    },
  };
}

export default defineConfig(({ mode }) => {
  const cwd = nodeProcess?.cwd() || ".";
  const env = loadEnv(mode, cwd, "");
  const gradiumApiKey =
    env.GRADIUM_API_KEY || nodeProcess?.env.GRADIUM_API_KEY || "";

  return {
    plugins: [
      react(),
      gradiumProxyPlugin(gradiumApiKey),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.svg", "logo.svg", "apple-touch-icon.svg", "audio/en/*.wav"],
        manifest: {
          name: "indigenous OS — Offline Meaning Layer",
          short_name: "indigenous OS",
          description:
            "Council-governed, offline meaning layer for Nicobar communities.",
          theme_color: "#f7f4ef",
          background_color: "#ffffff",
          display: "standalone",
          start_url: "/",
          icons: [
            {
              src: "favicon.svg",
              sizes: "any",
              type: "image/svg+xml",
              purpose: "any maskable",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,jpg,woff2,json,wav}"],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: "index.html",
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    server: {
      host: "127.0.0.1",
      port: 5173,
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
    },
    test: {
      // Unit tests only; the browser tests in e2e/ run with Playwright.
      include: ["src/**/*.test.ts"],
    },
  };
});

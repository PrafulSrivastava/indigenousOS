import { INFRASTRUCTURE_PILLARS } from "../marketplace/helpers";
import type { MarketplaceListing, MarketplaceOrder } from "../model/types";
import { DEFAULT_RELAY_URL, isValidPhoneNumber } from "./client";

/**
 * Format compact SMS (<= 360 chars) confirming marketplace order payout breakdown
 * for cooperatives and logistics coordinators.
 */
export function formatOrderPayoutSms(
  order: MarketplaceOrder,
  listing: MarketplaceListing
): string {
  const pillarLabel =
    INFRASTRUCTURE_PILLARS[order.infrastructurePillar]?.label ??
    order.infrastructurePillar;

  let text = `[INDIGENOUS-OS ORDER] ${order.id}\n${order.quantity}x ${listing.title}\nHub: ${order.hub}\nArtisan (80%): Rs.${order.artisanPayoutInr}\nInfra (15%): Rs.${order.infraFundInr} (${pillarLabel})\nCo-op: ${listing.cooperativeName}`;

  if (text.length > 360) {
    text = text.slice(0, 359).trimEnd() + "…";
  }

  return text;
}

/**
 * Format hub consolidation SMS alert (<= 360 chars) for cooperative drop-off
 * or buyer dispatch updates.
 */
export function formatHubConsolidationSms(
  hub: string,
  orders: MarketplaceOrder[],
  target: "cooperative" | "buyer",
  shipEtaHours = 48
): string {
  const normHub = hub.trim().toLowerCase();
  const matched = orders.filter((o) => o.hub.trim().toLowerCase() === normHub);
  const targetOrders = matched.length > 0 ? matched : orders;

  const count = targetOrders.length;
  const totalArtisanPayout = targetOrders.reduce(
    (sum, o) => sum + (o.artisanPayoutInr || 0),
    0
  );

  let text: string;

  if (target === "cooperative") {
    text =
      `[INDIGENOUS-OS HUB ALERT: ${hub}]\n` +
      `Consolidation ship departs in ${shipEtaHours}h. ` +
      `Pending orders: ${count}, Total artisan payout: Rs.${totalArtisanPayout}. ` +
      `Please drop off items at ${hub} consolidation depot before departure.`;
  } else {
    const orderRef =
      count === 1
        ? `Order #${targetOrders[0]?.id || "1"}`
        : `${count} orders`;
    text =
      `[INDIGENOUS-OS DISPATCH UPDATE]\n` +
      `${orderRef} cleared ${hub} for consolidated mainland dispatch. ` +
      `Scheduled vessel departure in ${shipEtaHours}h.`;
  }

  if (text.length > 360) {
    text = text.slice(0, 359).trimEnd() + "…";
  }

  return text;
}

export interface VerifyStartResult {
  ok: boolean;
  mode?: "live" | "dry_run";
  requestId?: string;
  demoCode?: string;
  note?: string;
  error?: string;
}

export interface VerifyCheckResult {
  ok: boolean;
  mode?: "live" | "dry_run";
  verified?: boolean;
  note?: string;
  error?: string;
}

/**
 * Trigger Vonage 2FA verification for cooperative identity registration.
 */
export async function startCooperativeVerify(
  params: { to: string; brand?: string; isOffline?: boolean },
  relayUrl: string = DEFAULT_RELAY_URL,
  fetchImpl: typeof fetch = fetch
): Promise<VerifyStartResult> {
  const cleanTo = params.to.trim();
  if (!isValidPhoneNumber(cleanTo)) {
    throw new Error(
      "Enter a valid E.164 phone number (7–15 digits, optional leading '+')."
    );
  }

  if (params.isOffline) {
    return {
      ok: true,
      mode: "dry_run",
      requestId: "dryverify_offline_" + Date.now(),
      demoCode: "482910",
      note: "Offline demo verification (code: 482910)",
    };
  }

  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 5000)
    : null;

  try {
    const res = await fetchImpl(`${relayUrl}/api/vonage/verify/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: cleanTo,
        brand: params.brand || "indigenous OS Co-op",
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!res.ok) {
      return {
        ok: false,
        error:
          typeof data.error === "string"
            ? data.error
            : `Relay responded with HTTP ${res.status}`,
      };
    }

    return {
      ok: Boolean(data.ok),
      mode: data.mode as "live" | "dry_run" | undefined,
      requestId:
        typeof data.requestId === "string" ? data.requestId : undefined,
      demoCode:
        typeof data.demoCode === "string" ? data.demoCode : undefined,
      note: typeof data.note === "string" ? data.note : undefined,
      error: typeof data.error === "string" ? data.error : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Unable to reach Vonage relay",
    };
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

/**
 * Validate submitted verification PIN for cooperative registration.
 */
export async function checkCooperativeVerify(
  params: { requestId: string; code: string; isOffline?: boolean },
  relayUrl: string = DEFAULT_RELAY_URL,
  fetchImpl: typeof fetch = fetch
): Promise<VerifyCheckResult> {
  const cleanCode = params.code.trim();

  if (params.isOffline) {
    const isMatch = cleanCode === "482910";
    return {
      ok: isMatch,
      mode: "dry_run",
      verified: isMatch,
      note: isMatch
        ? "Offline verification code accepted."
        : "Invalid verification code (demo code: 482910).",
      error: isMatch ? undefined : "Invalid verification code",
    };
  }

  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 5000)
    : null;

  try {
    const res = await fetchImpl(`${relayUrl}/api/vonage/verify/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: params.requestId,
        code: cleanCode,
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!res.ok) {
      return {
        ok: false,
        error:
          typeof data.error === "string"
            ? data.error
            : `Relay responded with HTTP ${res.status}`,
      };
    }

    return {
      ok: Boolean(data.ok),
      mode: data.mode as "live" | "dry_run" | undefined,
      verified:
        typeof data.verified === "boolean"
          ? data.verified
          : Boolean(data.ok),
      note: typeof data.note === "string" ? data.note : undefined,
      error: typeof data.error === "string" ? data.error : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Unable to reach Vonage relay",
    };
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

export interface VoiceAlertResult {
  ok: boolean;
  mode?: "live" | "dry_run" | "offline_queued";
  callId?: string;
  script?: string;
  note?: string;
  error?: string;
}

/**
 * Format spoken audio announcement script for artisan telephone notifications.
 */
export function formatArtisanVoiceScript(
  order: MarketplaceOrder,
  listing: MarketplaceListing
): string {
  const pillarLabel =
    INFRASTRUCTURE_PILLARS[order.infrastructurePillar]?.label ??
    order.infrastructurePillar;

  return (
    `Greetings from indigenous OS. A new verified purchase order has been placed for ` +
    `${listing.cooperativeName}. ` +
    `Item: ${order.quantity} unit${order.quantity === 1 ? "" : "s"} of ${listing.title}. ` +
    `Delivery destination is ${order.hub}. ` +
    `Artisan direct payout is ₹${order.artisanPayoutInr}. ` +
    `Community infrastructure fund contribution is ₹${order.infraFundInr} allocated to ${pillarLabel}. ` +
    `Thank you for preserving indigenous craftsmanship.`
  );
}

/**
 * Dispatch or queue an automated voice call reading the artisan order payout details.
 */
export async function dispatchArtisanVoiceAlert(
  params: {
    to: string;
    order: MarketplaceOrder;
    listing: MarketplaceListing;
    language?: "en-IN" | "hi-IN";
    isOffline?: boolean;
  },
  relayUrl: string = DEFAULT_RELAY_URL,
  fetchImpl: typeof fetch = fetch
): Promise<VoiceAlertResult> {
  const cleanTo = params.to.trim();
  if (!isValidPhoneNumber(cleanTo)) {
    throw new Error(
      "Enter a valid E.164 phone number (7–15 digits, optional leading '+')."
    );
  }

  const script = formatArtisanVoiceScript(params.order, params.listing);

  if (params.isOffline) {
    return {
      ok: true,
      mode: "offline_queued",
      script,
      note: "Device offline — voice alert script prepared for local playback and queued.",
    };
  }

  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 5000)
    : null;

  try {
    const language = params.language || "en-IN";
    const res = await fetchImpl(`${relayUrl}/api/vonage/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: cleanTo,
        text: script,
        language,
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!res.ok) {
      return {
        ok: false,
        script,
        error:
          typeof data.error === "string"
            ? data.error
            : `Relay responded with HTTP ${res.status}`,
      };
    }

    return {
      ok: Boolean(data.ok),
      mode: data.mode as "live" | "dry_run" | undefined,
      callId: typeof data.callId === "string" ? data.callId : undefined,
      script,
      note: typeof data.note === "string" ? data.note : undefined,
      error: typeof data.error === "string" ? data.error : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      script,
      error:
        err instanceof Error ? err.message : "Unable to reach Vonage relay",
    };
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

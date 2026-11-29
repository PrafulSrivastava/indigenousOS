import {
  ISLAND_LABELS,
  listOutboxMessages,
  saveOutboxMessage,
  updateOutboxMessage,
} from "../db/index";
import type {
  Island,
  MeaningCard,
  ModelInput,
  OutboxKind,
  OutboxMessage,
  PhraseEntry,
} from "../model/types";
import { getReferralFacilityForIsland } from "../protocols/matcher";

export const DEFAULT_RELAY_URL =
  (typeof import.meta !== "undefined" &&
    import.meta.env &&
    import.meta.env.VITE_VONAGE_RELAY_URL) ||
  "http://127.0.0.1:8787";

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

export function isValidPhoneNumber(phone: string): boolean {
  return PHONE_REGEX.test(phone.trim());
}

export function formatReferralSms(
  input: ModelInput,
  card: MeaningCard,
  _safetyOverrides: string[] = [],
  hardStop = false
): string {
  if (hardStop) {
    throw new Error(
      "PVTG hard-stop active: SMS dispatch prohibited under protection protocol."
    );
  }

  const facility = getReferralFacilityForIsland(input.context.island);
  const islandName =
    ISLAND_LABELS[input.context.island] || input.context.island;
  const village = input.context.village?.trim();
  const loc = village ? `${village}, ${islandName}` : islandName;
  const symptoms =
    card.entities
      .filter((e) => e.type === "symptom")
      .map((e) => e.text.trim())
      .filter(Boolean)
      .join(", ") || "Unspecified";

  let text = `[INDIGENOUS-OS REFERRAL]\nUrgency: ${card.urgency.toUpperCase()}\nFacility: ${facility}\nLocation: ${loc}\nSymptoms: ${symptoms}\nNo drugs prescribed (Schedule K)`;

  if (text.length > 360) {
    const fixedLen = text.length - symptoms.length;
    const allowedSymptoms = Math.max(10, 360 - fixedLen - 3);
    const truncated = symptoms.slice(0, allowedSymptoms).trimEnd() + "…";
    text = `[INDIGENOUS-OS REFERRAL]\nUrgency: ${card.urgency.toUpperCase()}\nFacility: ${facility}\nLocation: ${loc}\nSymptoms: ${truncated}\nNo drugs prescribed (Schedule K)`;
  }

  return text;
}

export function formatBroadcastSms(
  phrase: PhraseEntry,
  island: Island
): string {
  const islandName = ISLAND_LABELS[island] || island;
  return `[INDIGENOUS-OS ALERT: ${islandName}]\nRef: ${phrase.id}\nEN: ${phrase.english_gloss}\nHI: ${phrase.hindi}`;
}

export interface DispatchSmsResult {
  ok: boolean;
  mode?: "live" | "dry_run";
  messageId?: string;
  error?: string;
  note?: string;
}

export async function dispatchSmsToRelay(
  to: string,
  text: string,
  relayUrl: string = DEFAULT_RELAY_URL,
  fetchImpl: typeof fetch = fetch
): Promise<DispatchSmsResult> {
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 5000)
    : null;

  try {
    const res = await fetchImpl(`${relayUrl}/api/vonage/sms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, text }),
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
      messageId: typeof data.messageId === "string" ? data.messageId : undefined,
      error: typeof data.error === "string" ? data.error : undefined,
      note: typeof data.note === "string" ? data.note : undefined,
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

export interface QueueAndDispatchParams {
  to: string;
  text: string;
  kind: OutboxKind;
  isOffline?: boolean;
}

export interface OutboxDependencies {
  saveMessage?: typeof saveOutboxMessage;
  updateMessage?: typeof updateOutboxMessage;
  listMessages?: typeof listOutboxMessages;
  fetchImpl?: typeof fetch;
  relayUrl?: string;
}

export async function queueAndDispatchSms(
  params: QueueAndDispatchParams,
  deps?: OutboxDependencies
): Promise<OutboxMessage> {
  const cleanTo = params.to.trim();
  if (!isValidPhoneNumber(cleanTo)) {
    throw new Error(
      "Enter a valid E.164 phone number (7–15 digits, optional leading '+')."
    );
  }

  const save = deps?.saveMessage ?? saveOutboxMessage;
  const update = deps?.updateMessage ?? updateOutboxMessage;
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const relayUrl = deps?.relayUrl ?? DEFAULT_RELAY_URL;

  const id = `sms_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const message: OutboxMessage = {
    id,
    createdAt: new Date().toISOString(),
    to: cleanTo,
    text: params.text,
    kind: params.kind,
    status: "queued_offline",
  };

  await save(message);

  if (params.isOffline) {
    const patch: Partial<OutboxMessage> = {
      status: "queued_offline",
      error: "Device offline — queued for store-and-forward dispatch.",
    };
    await update(id, patch);
    return { ...message, ...patch };
  }

  const dispatchRes = await dispatchSmsToRelay(
    message.to,
    message.text,
    relayUrl,
    fetchImpl
  );

  if (dispatchRes.ok) {
    const patch: Partial<OutboxMessage> = {
      status: "sent",
      sentAt: new Date().toISOString(),
      messageId: dispatchRes.messageId,
      mode: dispatchRes.mode,
      error: undefined,
    };
    await update(id, patch);
    return { ...message, ...patch };
  } else {
    const patch: Partial<OutboxMessage> = {
      status: "queued_offline",
      error: dispatchRes.error,
    };
    await update(id, patch);
    return { ...message, ...patch };
  }
}

export interface FlushResult {
  sent: number;
  failed: number;
  remaining: number;
}

export async function flushOutbox(
  deps?: OutboxDependencies
): Promise<FlushResult> {
  const list = deps?.listMessages ?? listOutboxMessages;
  const update = deps?.updateMessage ?? updateOutboxMessage;
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const relayUrl = deps?.relayUrl ?? DEFAULT_RELAY_URL;

  const all = await list();
  const pending = all.filter(
    (m) => m.status === "queued_offline" || m.status === "failed"
  );

  let sent = 0;
  let failed = 0;

  for (const msg of pending) {
    const res = await dispatchSmsToRelay(msg.to, msg.text, relayUrl, fetchImpl);
    if (res.ok) {
      await update(msg.id, {
        status: "sent",
        sentAt: new Date().toISOString(),
        messageId: res.messageId,
        mode: res.mode,
        error: undefined,
      });
      sent++;
    } else {
      await update(msg.id, {
        status: "failed",
        error: res.error,
      });
      failed++;
    }
  }

  return {
    sent,
    failed,
    remaining: pending.length - sent,
  };
}

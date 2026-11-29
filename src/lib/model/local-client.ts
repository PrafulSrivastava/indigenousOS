import { VALID_PHRASE_IDS } from "./phrase-bank";
import { normalizeCardConstraints, validateMeaningCard } from "./schema";
import { buildSystemPrompt, buildUserMessage } from "./system-prompt";
import type { MeaningCard, ModelClient, ModelInput } from "./types";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

export function stripReasoningAndFences(raw: string): string {
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const fenceMatch = cleaned.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  return cleaned;
}

function buildStructuredOutputSchema() {
  return {
    type: "object",
    additionalProperties: false,
    required: [
      "domain",
      "intent",
      "urgency",
      "evacuation_flag",
      "entities",
      "practice",
      "phrase_id",
      "needs_review",
      "restricted_cue",
    ],
    properties: {
      domain: {
        type: "string",
        enum: ["health", "hazard", "legal_welfare", "knowledge_practice", "other"],
      },
      intent: {
        type: "string",
        enum: [
          "symptom_report",
          "evacuate",
          "deadline_notice",
          "ask_help",
          "share_remedy",
          "share_recipe",
          "share_farming",
          "other",
        ],
      },
      urgency: {
        type: "string",
        enum: ["low", "medium", "high", "critical"],
      },
      evacuation_flag: { type: "boolean" },
      entities: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "text"],
          properties: {
            type: {
              type: "string",
              enum: [
                "symptom",
                "place",
                "deadline",
                "plant",
                "ingredient",
                "duration",
                "people_count",
              ],
            },
            text: { type: "string" },
          },
        },
      },
      practice: {
        anyOf: [
          { type: "null" },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "materials", "use", "preparation"],
            properties: {
              type: {
                type: "string",
                enum: ["medicine", "recipe", "farming", "craft", "cultural"],
              },
              materials: {
                type: "array",
                items: { type: "string" },
              },
              use: { type: "string" },
              preparation: { type: "string" },
            },
          },
        ],
      },
      phrase_id: {
        anyOf: [
          { type: "null" },
          { type: "string", enum: Array.from(VALID_PHRASE_IDS) },
        ],
      },
      needs_review: { type: "boolean" },
      restricted_cue: { type: "boolean" },
    },
  };
}

export class LocalClient implements ModelClient {
  private readonly baseUrl: string;
  private readonly modelName: string;
  private readonly timeoutMs: number;

  constructor(baseUrl: string, modelName: string, timeoutMs = 60_000) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.modelName = modelName;
    this.timeoutMs = timeoutMs;
  }

  private async postChat(messages: ChatMessage[]): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.modelName,
          temperature: 0,
          max_tokens: 1024,
          reasoning_effort: "none",
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "IndigenousOSMeaningCard",
              strict: true,
              schema: buildStructuredOutputSchema(),
            },
          },
          messages,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        throw new Error(
          `Local model server returned HTTP ${response.status}${bodyText ? `: ${bodyText.slice(0, 200)}` : ""}`
        );
      }

      const data = (await response.json()) as ChatCompletionResponse;
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new Error("Local model returned an empty response.");
      }

      return content;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(
          `Local model request timed out after ${Math.round(this.timeoutMs / 1000)}s (${this.baseUrl}).`
        );
      }
      if (err instanceof Error) {
        throw err;
      }
      throw new Error("Failed to reach local model server.");
    } finally {
      clearTimeout(timer);
    }
  }

  private parseAndValidate(
    rawContent: string
  ): { ok: true; card: MeaningCard } | { ok: false; reason: string } {
    const cleaned = stripReasoningAndFences(rawContent);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid JSON";
      return { ok: false, reason: `JSON parse failed: ${msg}` };
    }

    const validation = validateMeaningCard(parsed);
    if (!validation.ok) {
      return {
        ok: false,
        reason: `Schema validation failed: ${validation.errors.join("; ")}`,
      };
    }

    return {
      ok: true,
      card: normalizeCardConstraints(validation.card, VALID_PHRASE_IDS),
    };
  }

  async extract(input: ModelInput): Promise<MeaningCard> {
    const baseMessages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt() },
      { role: "user", content: buildUserMessage(input) },
    ];

    const firstRaw = await this.postChat(baseMessages);
    const firstResult = this.parseAndValidate(firstRaw);
    if (firstResult.ok) {
      return firstResult.card;
    }

    // One repair retry on invalid JSON or schema failure
    const repairMessages: ChatMessage[] = [
      ...baseMessages,
      { role: "assistant", content: firstRaw },
      {
        role: "user",
        content: `Return only valid JSON matching the IndigenousOSMeaningCard schema. Fix these errors: ${firstResult.reason}`,
      },
    ];

    const retryRaw = await this.postChat(repairMessages);
    const retryResult = this.parseAndValidate(retryRaw);
    if (retryResult.ok) {
      return retryResult.card;
    }

    throw new Error(
      `Local model output did not match IndigenousOSMeaningCard schema after retry. ${retryResult.reason}`
    );
  }
}

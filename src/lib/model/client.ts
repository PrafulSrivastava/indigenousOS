import { LocalClient } from "./local-client";
import { MockClient } from "./mock-client";
import type { ModelClient } from "./types";

export * from "./types";
export {
  getTranslatorClient,
  getTranslatorConfig,
  getTranslatorMode,
  LocalTranslatorClient,
  MockTranslatorClient,
} from "./translator";

export function getModelMode(): "mock" | "local" {
  return import.meta.env.VITE_MODEL_MODE === "local" ? "local" : "mock";
}

export function getModelConfig(): {
  mode: "mock" | "local";
  url: string;
  name: string;
} {
  const mode = getModelMode();
  const url = (
    import.meta.env.VITE_MODEL_URL || "http://127.0.0.1:8080"
  ).replace(/\/+$/, "");
  const name = import.meta.env.VITE_MODEL_NAME || "indigenous-os";
  return { mode, url, name };
}

export function getModelClient(): ModelClient {
  const config = getModelConfig();
  if (config.mode === "local") {
    return new LocalClient(config.url, config.name);
  }
  return new MockClient();
}

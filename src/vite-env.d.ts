/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_MODEL_MODE?: "mock" | "local";
  readonly VITE_MODEL_URL?: string;
  readonly VITE_MODEL_NAME?: string;
  readonly VITE_TRANSLATOR_MODE?: "mock" | "local";
  readonly VITE_TRANSLATOR_URL?: string;
  readonly VITE_TRANSLATOR_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

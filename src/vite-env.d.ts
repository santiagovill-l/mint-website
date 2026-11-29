/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly MINT_VITE_POSTHOG_PROJECT_TOKEN?: string;
  readonly MINT_VITE_POSTHOG_HOST?: string;
  readonly VITE_POSTHOG_PROJECT_TOKEN?: string;
  readonly VITE_POSTHOG_HOST?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

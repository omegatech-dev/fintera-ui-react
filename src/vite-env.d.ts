/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_PUBLIC_PORTAL_URL?: string;
  readonly VITE_CUSTOMER_PORTAL_URL?: string;
  readonly VITE_ROLLBAR_ACCESS_TOKEN?: string;
  readonly VITE_ROLLBAR_ENVIRONMENT?: string;
  readonly VITE_ROLLBAR_REPLAY_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Types for the virtual module injected by vite-plugin-pwa (its own
// vanillajs.d.ts declares this module shape; the package is only a dev
// dependency and the plugin resolves the module at build time).
declare module 'virtual:pwa-register' {
  export interface RegisterSWOptions {
    immediate?: boolean;
    onNeedRefresh?: () => void;
    onOfflineReady?: () => void;
    onRegisteredSW?: (swUrl: string, registration?: ServiceWorkerRegistration) => void;
    onRegisterError?: (error: unknown) => void;
  }

  /**
   * Registers the service worker returning a callback to reload the current
   * page when an update is found.
   */
  export function registerSW(options?: RegisterSWOptions): (reloadPage?: boolean) => Promise<void>;
}

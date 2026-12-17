import React from "react";
import ReactDOM from "react-dom/client";
import { Provider as RollbarProvider, ErrorBoundary } from "@rollbar/react";
import Rollbar from "rollbar/replay";
import type RollbarDefault from "rollbar";
import App from "./App";
import "./assets/css/style.css";
import "./index.css";
// Quill CSS is loaded with the editor component to reduce initial bundle egress
import { AuthProvider } from './contexts/AuthContext';
import { BrandingProvider } from './contexts/BrandingContext';
import { GeneralSettingsProvider } from './contexts/GeneralSettingsContext';
import { ConfirmProvider } from './shared/ui/ConfirmProvider';
import { buildRollbarConfig } from './lib/rollbarConfig';
import { createNoopRollbar } from './lib/noopRollbar';
import { setApiValidationReporter } from './lib/apiValidation';
import { registerSW } from "virtual:pwa-register";

if (import.meta.env.MODE === "production") {
  registerSW();
}

// Initialize Rollbar only when an access token is provided to avoid noisy errors in
// non-production or local environments. The provider stays mounted with an
// inert stub in that case: useRollbar throws without a provider and would
// crash the whole tree on boot.
const ROLLBAR_LEVELS = ["debug", "info", "warning", "error", "critical"] as const;
type RollbarLevel = (typeof ROLLBAR_LEVELS)[number];
const isRollbarLevel = (value: string): value is RollbarLevel =>
  ROLLBAR_LEVELS.some((level) => level === value);

// The config builder widens trigger.level to string[]; narrow it to the SDK's
// literal Level union before handing it to the Rollbar constructor.
const rollbarConfig = buildRollbarConfig();
const rollbarConfiguration: RollbarDefault.Configuration | null = rollbarConfig
  ? {
      ...rollbarConfig,
      replay: {
        ...rollbarConfig.replay,
        triggers: rollbarConfig.replay.triggers.map((trigger) => ({
          ...trigger,
          level: trigger.level.filter(isRollbarLevel),
        })),
      },
    }
  : null;
const rollbar: Rollbar | undefined = rollbarConfiguration
  ? new Rollbar(rollbarConfiguration)
  : (createNoopRollbar() as unknown as Rollbar);

setApiValidationReporter((report) => {
  rollbar.error("Invalid API response", {
    endpoint: report.endpoint,
    method: report.method,
    status: report.status,
    code: report.code,
    issues: report.issues,
  });
});

const appTree = (
  <BrandingProvider>
    <AuthProvider>
      <GeneralSettingsProvider>
        <ConfirmProvider>
          <App />
        </ConfirmProvider>
      </GeneralSettingsProvider>
    </AuthProvider>
  </BrandingProvider>
);

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error('Missing root element');

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <RollbarProvider instance={rollbar}>
      <ErrorBoundary>{appTree}</ErrorBoundary>
    </RollbarProvider>
  </React.StrictMode>
);

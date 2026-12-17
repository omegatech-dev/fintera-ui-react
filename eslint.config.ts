import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";

export default defineConfig([
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "**/node_modules/**",
      "**/dist/**",
      ".baseline/**",
      ".npm-cache/**",
      ".agents/**",
      "coverage/**",
    ],
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "no-case-declarations": "off",
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true, allowCompoundComponents: true },
      ],

      "@typescript-eslint/no-explicit-any": "error",

      // The SPA was migrated from JavaScript and still trusts several untyped API,
      // JSON.parse and third-party boundaries. Keeping these as errors (~570 findings)
      // would block the baseline before the types can be tightened feature by feature.
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-call": "off",

      // Implicit stringification and template interpolation of `unknown` API values are
      // widespread in legacy display/logging code; typing those call sites is separate work.
      "@typescript-eslint/no-base-to-string": "off",
      "@typescript-eslint/restrict-template-expressions": "off",

      // Many assertions are intentionally retained while types are re-derived during the
      // TS migration; removing them is mechanical cleanup, not a correctness gate.
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/no-extra-non-null-assertion": "off",
      "@typescript-eslint/no-redundant-type-constituents": "off",

      // Async callbacks are common even when current implementations have no `await`, and
      // React event props intentionally accept async handlers (onClick, onSubmit, etc.).
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-misused-promises": "off",

      // Fire-and-forget UI calls (refetch, toast, navigation, background sync) are intentional;
      // annotating every one with `void` is a separate cleanup.
      "@typescript-eslint/no-floating-promises": "off",
      "@typescript-eslint/unbound-method": "off",

      // Real bug patterns, kept as warnings so they are visible without blocking on the
      // projects/contracts code currently being migrated.
      "@typescript-eslint/no-non-null-asserted-optional-chain": "warn",
      "@typescript-eslint/prefer-promise-reject-errors": "warn",

      // React Compiler-era rules assume compiler-ready components. This legacy SPA still
      // uses ref mirrors written during render and derived state set from effects; enabling
      // them as errors adds ~130 findings and would force a rewrite. Keep rules-of-hooks
      // and exhaustive-deps active and revisit these per feature.
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/static-components": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/refs": "off",
      "react-hooks/globals": "off",
      "react-hooks/immutability": "off",
    },
  },
]);

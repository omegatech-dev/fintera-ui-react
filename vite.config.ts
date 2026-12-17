import path from "path";
import { defineConfig } from "vitest/config";
import { VitePWA, type VitePWAOptions } from "vite-plugin-pwa";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { API_CACHE_NAME, IMAGE_CACHE_NAME } from "./src/lib/apiCache";

// Add PWA configuration
const pwaConfig = {
  registerType: "autoUpdate",
  includeAssets: [],
  workbox: {
    // woff2 fonts and favicon.ico must be precached for offline first loads;
    // nginx caches them for a year but the browser still misses on a cold,
    // offline start without the service worker copy.
    globPatterns: ["**/*.{js,css,html,png,jpg,jpeg,gif,svg,webp,woff2,ico}"],
    navigateFallback: "/index.html",
    navigateFallbackAllowlist: [/^(?!\/__).*/],
    runtimeCaching: [
      {
        // Branding accepts WebP/JPEG and uploads land as .webp; without these
        // formats uploaded images bypass the runtime cache entirely.
        urlPattern: /\.(png|jpe?g|gif|svg|webp|avif|ico)$/i,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: IMAGE_CACHE_NAME,
          // Bound the Cache Storage footprint; without this the image cache
          // grows forever across visits.
          expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
        },
      },
      // Binary downloads must not occupy the small JSON api-cache budget or
      // risk serving a stale file. Kept ahead of the api-cache rule because
      // Workbox uses the first matching route.
      {
        urlPattern:
          /\/api\/v1\/(?:reports\/[^?]*_(?:export|pdf)|payments\/\d+\/download_receipt|historical_sales\/[^/]+\/evidence|identity_documents\/)|[?&]download=1/,
        handler: "NetworkOnly",
      },
      // Cache GET API responses briefly to reduce Railway egress on repeat visits
      {
        urlPattern: /^https?:\/\/[^/]+\/api\/v1\//,
        handler: "NetworkFirst",
        options: {
          networkTimeoutSeconds: 8,
          cacheName: API_CACHE_NAME,
          expiration: { maxEntries: 64, maxAgeSeconds: 60 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
    ],
  },
  manifest: {
    id: "/",
    name: "Fintera — Gestión de financiamiento",
    short_name: "Fintera",
    description: "Gestión de proyectos, contratos, pagos y comisiones inmobiliarias.",
    lang: "es",
    dir: "ltr",
    scope: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F7F9",
    theme_color: "#15803D",
    categories: ["business", "finance", "productivity"],
    icons: [
      {
        src: "pwa-64x64.png",
        sizes: "64x64",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "maskable-icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  },
} satisfies Partial<VitePWAOptions>;

// https://vitejs.dev/config/
export default defineConfig({
  base: "/",
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@config": path.resolve(import.meta.dirname, "./config.ts"),
    },
  },
  plugins: [react(), tailwindcss(), VitePWA(pwaConfig)],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // Performance/benchmark suites can exceed the 5s default under CI load.
    testTimeout: 20000,
    hookTimeout: 20000,
  },
  server: {
    watch: {
      usePolling: true,
    },
  },
  optimizeDeps: {
    include: ['jwt-decode']
  },
  build: {
    rolldownOptions: {
      output: {
        // Explicit Rolldown groups replace the legacy manualChunks shim:
        // that shim pulled recursively included dependencies (React) into the
        // charts chunk, which made chart.js an initial modulepreload.
        codeSplitting: {
          groups: [
            {
              name: "vendor",
              priority: 40,
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]|node_modules[\\/]@fortawesome[\\/]|node_modules[\\/]@rollbar[\\/]react[\\/]/,
            },
            {
              name: "charts",
              priority: 30,
              test: /node_modules[\\/](chart\.js|react-chartjs-2)[\\/]/,
            },
            {
              name: "motion",
              priority: 20,
              test: /node_modules[\\/]framer-motion[\\/]/,
            },
            {
              name: "quill",
              priority: 20,
              test: /node_modules[\\/]quill[\\/]/,
            },
            {
              name: "date-fns",
              priority: 10,
              test: /node_modules[\\/]date-fns[\\/]/,
            },
            {
              name: "rollbar",
              priority: 10,
              test: /node_modules[\\/](@rollbar|rollbar)[\\/]/,
            },
            {
              name: "driver",
              priority: 10,
              test: /node_modules[\\/]driver\.js[\\/]/,
            },
            {
              name: "dompurify",
              priority: 10,
              test: /node_modules[\\/]dompurify[\\/]/,
            },
          ],
        },
        chunkFileNames: "assets/[name]-[hash].js",
        entryFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      }
    },
    chunkSizeWarningLimit: 600,
  }
});

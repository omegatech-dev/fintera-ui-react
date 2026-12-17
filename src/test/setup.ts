// Node 22+ ships an experimental global `localStorage` that can shadow the
// jsdom implementation and is unusable unless Node is started with
// `--localstorage-file`. Provide a small in-memory Storage so application code
// and tests share a working implementation.
class MemoryStorage {
  #store = new Map<string, string>();

  get length(): number {
    return this.#store.size;
  }

  key(index: number): string | null {
    return Array.from(this.#store.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    const normalized = String(key);
    return this.#store.has(normalized) ? this.#store.get(normalized) ?? null : null;
  }

  setItem(key: string, value: string): void {
    this.#store.set(String(key), String(value));
  }

  removeItem(key: string): void {
    this.#store.delete(String(key));
  }

  clear(): void {
    this.#store.clear();
  }
}

function installStorage(name: string) {
  const storage = new MemoryStorage();
  const targets = new Set([globalThis]);
  if (typeof window !== "undefined") targets.add(window);

  for (const target of targets) {
    Object.defineProperty(target, name, {
      value: storage,
      configurable: true,
      writable: true,
    });
  }
}

installStorage("localStorage");
installStorage("sessionStorage");

// jsdom 31.3 changed its Blob internals and the jsdom environment's
// URL.createObjectURL polyfill can no longer read them, throwing on every
// Blob. Provide a deterministic stand-in; tests that assert on object URLs
// override these themselves.
if (typeof window !== "undefined") {
  window.URL.createObjectURL = () => "blob:test-url";
  window.URL.revokeObjectURL = () => {};
}

// SWR caches are module-level and survive renders; clear them between tests
// to keep fetch-count assertions deterministic.
import { beforeEach } from "vitest";
import { clearQueryInvalidators } from "@/shared/query/queryInvalidation";
import { clearApiQueryCache } from "@/shared/query/sessionCache";

beforeEach(() => {
  clearApiQueryCache();
  clearQueryInvalidators();
});

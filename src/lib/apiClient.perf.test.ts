import { describe, it, vi, beforeEach, expect, type Mock } from 'vitest';
import { request, setAuthToken } from './apiClient';

interface StorageMock {
    getItem: Mock;
    setItem: Mock;
    removeItem: Mock;
    clear: Mock;
}

// Mock window.fetch
global.fetch = vi.fn(() =>
    Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ data: 'success' }),
        text: () => Promise.resolve('{"data": "success"}'),
    })
) as unknown as typeof fetch;

// Mock localStorage
const store: Record<string, string> = {};
const localStorageMock: StorageMock = {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: unknown) => {
        store[key] = String(value);
    }),
    removeItem: vi.fn((key: string) => {
        delete store[key];
    }),
    clear: vi.fn(() => {
        for (const key of Object.keys(store)) delete store[key];
    }),
};

Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
});

describe('apiClient Performance Benchmark', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.setItem('token', 'benchmark-token-value');
    });

    it('measures request performance when falling back to the persisted token', async () => {
        // With no in-memory token, the client must fall back to localStorage.
        setAuthToken(null);
        const iterations = 50000;
        const start = performance.now();

        for (let i = 0; i < iterations; i++) {
            await request('/test-endpoint');
        }

        const end = performance.now();
        const duration = end - start;
        console.log(`[Baseline] ${iterations} requests took ${duration.toFixed(2)}ms`);
        console.log(`[Baseline] Average per request: ${(duration / iterations).toFixed(4)}ms`);

        // The persisted token is the only source while the context hydrates.
        expect(localStorageMock.getItem).toHaveBeenCalled();
    });

    it('measures request performance with optimized in-memory token', async () => {
        setAuthToken('benchmark-token-value');
        const iterations = 50000;
        const start = performance.now();

        for (let i = 0; i < iterations; i++) {
            await request('/test-endpoint');
        }

        const end = performance.now();
        const duration = end - start;
        console.log(`[Optimized] ${iterations} requests took ${duration.toFixed(2)}ms`);
        console.log(`[Optimized] Average per request: ${(duration / iterations).toFixed(4)}ms`);

        // Ensure localStorage was NOT called (short-circuited)
        expect(localStorageMock.getItem).not.toHaveBeenCalled();
    });
});

import { describe, expect, test } from 'vitest';
// We copy the logic here to avoid importing the component file which has dependencies that might fail in this isolated test environment without full app context.
// The goal is to benchmark the logic change.

// Mock translation function
const t = (key: string): string => key;

// Original implementation logic
const originalFormatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return t("common.justNow") || "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
};

// Optimized implementation logic (as implemented in RecentActivity.jsx)
const formatTimeAgo = (
    dateString: string,
    now: Date,
    t: (key: string) => string
) => {
    const date = new Date(dateString);
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return t("common.justNow") || "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
};

describe('Date Formatting Benchmark', () => {
    const iterations = 1000000;
    const expectedOutput = /^(?:common\.justNow|\d+[mhd] ago)$/;
    const dates = Array.from({ length: iterations }, (_, i) => {
        const d = new Date();
        d.setMinutes(d.getMinutes() - (i % 10000)); // Distribute dates
        return d.toISOString();
    });

    test('Original Implementation (new Date() in loop)', () => {
        const start = performance.now();
        const outputs = dates.map(date => originalFormatDate(date));
        const elapsed = performance.now() - start;
        console.log(`Original Implementation: ${elapsed.toFixed(4)}ms`);

        expect(outputs).toHaveLength(iterations);
        expect(outputs.every(output => expectedOutput.test(output))).toBe(true);
        expect(outputs[0]).toBe('common.justNow');
        expect(outputs[iterations - 1]).toBe('6d ago');
        expect(originalFormatDate(new Date(Date.now() - 5 * 60_000).toISOString())).toBe('5m ago');
        expect(originalFormatDate(new Date(Date.now() - 2 * 60 * 60_000).toISOString())).toBe('2h ago');
        expect(originalFormatDate(new Date(Date.now() - 3 * 24 * 60 * 60_000).toISOString())).toBe('3d ago');
        expect(Number.isFinite(elapsed)).toBe(true);
        expect(elapsed).toBeGreaterThanOrEqual(0);
    });

    test('Optimized Implementation (Shared now)', () => {
        const now = new Date();
        const start = performance.now();
        const outputs = dates.map(date => formatTimeAgo(date, now, t));
        const elapsed = performance.now() - start;
        console.log(`Optimized Implementation: ${elapsed.toFixed(4)}ms`);

        expect(outputs).toHaveLength(iterations);
        expect(outputs.every(output => expectedOutput.test(output))).toBe(true);
        expect(outputs[0]).toBe('common.justNow');
        expect(formatTimeAgo(new Date(now.getTime() - 5 * 60_000).toISOString(), now, t)).toBe('5m ago');
        expect(formatTimeAgo(new Date(now.getTime() - 2 * 60 * 60_000).toISOString(), now, t)).toBe('2h ago');
        expect(formatTimeAgo(new Date(now.getTime() - 3 * 24 * 60 * 60_000).toISOString(), now, t)).toBe('3d ago');
        expect(Number.isFinite(elapsed)).toBe(true);
        expect(elapsed).toBeGreaterThanOrEqual(0);
    });
});

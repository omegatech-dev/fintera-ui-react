import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import Menu from "./Menu";

expect.extend(matchers);

const originalMatchMedia = window.matchMedia;

type Listener = (event: MediaQueryListEvent) => void;

function installMatchMedia(initialMatches: boolean) {
  const changeListeners = new Set<Listener>();
  const media = {
    matches: initialMatches,
    media: "(max-width: 639px)",
    addEventListener: vi.fn((_type: string, listener: Listener) => {
      changeListeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: Listener) => {
      changeListeners.delete(listener);
    }),
    emit(matches: boolean) {
      media.matches = matches;
      changeListeners.forEach((listener) =>
        listener({ matches } as MediaQueryListEvent)
      );
    },
  };
  const matchMedia = vi.fn().mockReturnValue(media);
  window.matchMedia = matchMedia as unknown as typeof window.matchMedia;
  return { media, matchMedia, changeListeners };
}

const renderRowMenus = (count: number) =>
  render(
    <div>
      {Array.from({ length: count }, (_, index) => (
        <Menu
          key={index}
          label={`Row actions ${index}`}
          icon={<span aria-hidden="true">…</span>}
          items={[
            { label: "Approve", onSelect: vi.fn() },
            { label: "Delete", tone: "danger", onSelect: vi.fn() },
          ]}
        />
      ))}
    </div>
  );

afterEach(() => {
  cleanup();
  window.matchMedia = originalMatchMedia;
});

describe("Menu performance", () => {
  it("shares one viewport media-query listener across every mounted menu", () => {
    const { matchMedia, media, changeListeners } = installMatchMedia(false);

    const { unmount } = renderRowMenus(30);

    // One matchMedia lookup and one change listener for all 30 row menus.
    expect(matchMedia).toHaveBeenCalledTimes(1);
    expect(media.addEventListener).toHaveBeenCalledTimes(1);
    expect(changeListeners.size).toBe(1);

    unmount();

    expect(media.removeEventListener).toHaveBeenCalledTimes(1);
    expect(changeListeners.size).toBe(0);
  });

  it("re-renders open menus when the shared breakpoint changes", () => {
    const { media } = installMatchMedia(false);
    const { unmount } = renderRowMenus(2);

    const triggers = screen.getAllByRole("button", { name: /Row actions/ });
    expect(triggers[0]).toBeDefined();
    act(() => {
      triggers[0]!.click();
    });

    const menu = screen.getByRole("menu", { name: "Row actions 0" });
    expect(menu).toHaveClass("fixed", "z-[90]");

    act(() => {
      media.emit(true);
    });

    expect(screen.getByRole("menu", { name: "Row actions 0" })).toHaveClass(
      "inset-x-3"
    );
    unmount();
  });
});

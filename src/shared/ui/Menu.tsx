import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

const MOBILE_QUERY = "(max-width: 639px)";
const VIEWPORT_MARGIN = 8;
const TRIGGER_GAP = 4;

type MenuItem = { key?: string; label: string; icon?: ReactNode; disabled?: boolean; tone?: "danger"; onSelect?: () => void };
type MenuEntry = MenuItem | "-" | { separator: true } | { type: "separator" } | { section: string };
type MenuProps = { label: string; icon: ReactNode; items: MenuEntry[]; align?: "left" | "right" };
type MenuPosition = { top: number; left: number };

const isMenuItem = (item: MenuEntry): item is MenuItem =>
  typeof item === "object" && "label" in item;
const isSection = (item: MenuEntry): item is { section: string } =>
  typeof item === "object" && "section" in item;
const isSeparatorEntry = (item: MenuEntry): item is "-" | { separator: true } | { type: "separator" } =>
  item === "-" || (typeof item === "object" && ("separator" in item || "type" in item));

// Every Menu (including each row action menu in a table) needs the same
// viewport breakpoint. A per-instance matchMedia listener subscribed once per
// mounted menu; share a single listener and snapshot instead.
type MediaListener = () => void;
let mobileMediaQuery: MediaQueryList | null = null;
let mobileMatches = false;
let mobileListenerAttached = false;
const mobileListeners = new Set<MediaListener>();

const canMatchMedia = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function";

const getMobileMediaQuery = (): MediaQueryList | null => {
  if (!canMatchMedia()) return null;
  if (!mobileMediaQuery) {
    mobileMediaQuery = window.matchMedia(MOBILE_QUERY);
    mobileMatches = mobileMediaQuery.matches;
  }
  return mobileMediaQuery;
};

const handleMobileChange = (event: MediaQueryListEvent) => {
  mobileMatches = event.matches;
  mobileListeners.forEach((listener) => listener());
};

const subscribeIsMobile = (listener: MediaListener) => {
  const media = getMobileMediaQuery();
  if (!media) return () => {};
  mobileListeners.add(listener);
  if (!mobileListenerAttached) {
    mobileListenerAttached = true;
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", handleMobileChange);
    } else {
      media.addListener?.(handleMobileChange);
    }
  }
  return () => {
    mobileListeners.delete(listener);
    if (mobileListeners.size === 0 && mobileMediaQuery && mobileListenerAttached) {
      if (typeof mobileMediaQuery.removeEventListener === "function") {
        mobileMediaQuery.removeEventListener("change", handleMobileChange);
      } else {
        mobileMediaQuery.removeListener?.(handleMobileChange);
      }
      mobileMediaQuery = null;
      mobileListenerAttached = false;
    }
  };
};

const getIsMobileSnapshot = () => {
  const media = getMobileMediaQuery();
  return media ? mobileMatches : false;
};
const getIsMobileServerSnapshot = () => false;

function useIsMobile() {
  return useSyncExternalStore(
    subscribeIsMobile,
    getIsMobileSnapshot,
    getIsMobileServerSnapshot
  );
}

function Menu({ label, icon, items, align = "right" }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  const close = useCallback(({ restoreFocus = false } = {}) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    if (!open || isMobile) {
      setPosition(null);
      return;
    }
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;

    const triggerRect = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    const left = Math.min(
      Math.max(
        align === "right" ? triggerRect.right - menuRect.width : triggerRect.left,
        VIEWPORT_MARGIN
      ),
      Math.max(VIEWPORT_MARGIN, viewportWidth - menuRect.width - VIEWPORT_MARGIN)
    );

    const below = triggerRect.bottom + TRIGGER_GAP;
    const above = triggerRect.top - menuRect.height - TRIGGER_GAP;
    const fitsBelow = below + menuRect.height <= viewportHeight - VIEWPORT_MARGIN;
    const fitsAbove = above >= VIEWPORT_MARGIN;
    const useAbove = !fitsBelow && (fitsAbove || triggerRect.top > viewportHeight / 2);

    const top = Math.min(
      Math.max(useAbove ? above : below, VIEWPORT_MARGIN),
      Math.max(VIEWPORT_MARGIN, viewportHeight - menuRect.height - VIEWPORT_MARGIN)
    );

    setPosition({ top, left });
  }, [align, isMobile, open]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointer = (event: globalThis.PointerEvent) => {
      if (
        event.target instanceof Node &&
        (triggerRef.current?.contains(event.target) || menuRef.current?.contains(event.target))
      ) {
        return;
      }
      close();
    };
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close({ restoreFocus: true });
      }
    };
    const handleScroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) {
        return;
      }
      close();
    };
    const handleResize = () => close();

    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);

    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [close, open]);

  useEffect(() => {
    if (!open) return;
    const first = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])');
    first?.focus({ preventScroll: true });
  }, [open, isMobile]);

  const focusItem = (direction: "first" | "last" | "next" | "previous") => {
    const nodes = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') || []
    );
    if (!nodes.length) return;
    const current = nodes.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex;
    if (direction === "first") nextIndex = 0;
    else if (direction === "last") nextIndex = nodes.length - 1;
    else if (direction === "next") nextIndex = current < 0 ? 0 : (current + 1) % nodes.length;
    else nextIndex = current <= 0 ? nodes.length - 1 : current - 1;
    nodes[nextIndex]?.focus();
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusItem("next");
        break;
      case "ArrowUp":
        event.preventDefault();
        focusItem("previous");
        break;
      case "Home":
        event.preventDefault();
        focusItem("first");
        break;
      case "End":
        event.preventDefault();
        focusItem("last");
        break;
      case "Tab":
        close();
        break;
      default:
        break;
    }
  };

  const selectItem = (item: MenuItem) => {
    if (item.disabled) return;
    close({ restoreFocus: true });
    item.onSelect?.();
  };

  // Closed menus are mounted for every table row; defer building their item
  // elements until the panel actually opens.
  const renderedItems = open ? items.map((item, index) => {
    if (isSeparatorEntry(item)) {
      return (
        <div
          key={`separator-${index}`}
          role="separator"
          className="my-1 h-px bg-line"
        />
      );
    }
    if (!isMenuItem(item)) {
      return (
        <div
          key={`section-${index}`}
          role="presentation"
          className="px-2.5 pb-1 pt-2 text-micro font-bold uppercase tracking-wide text-ink-3"
        >
          {isSection(item) ? item.section : null}
        </div>
      );
    }
    return (
      <button
        key={item.key || `menu-item-${index}`}
        type="button"
        role="menuitem"
        disabled={item.disabled}
        onClick={() => selectItem(item)}
        className={`flex min-h-10 w-full items-center gap-2.5 rounded-chip px-2.5 py-2 text-left text-body transition-colors ${
          item.tone === "danger"
            ? "text-danger hover:bg-danger-soft"
            : "text-ink-2 hover:bg-surface-2 hover:text-ink"
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {item.icon ? (
          <span
            aria-hidden="true"
            className={`flex w-4 shrink-0 justify-center ${
              item.tone === "danger" ? "text-danger" : "text-ink-3"
            }`}
          >
            {item.icon}
          </span>
        ) : null}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      </button>
    );
  }) : null;

  const menu = open ? (
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={handleMenuKeyDown}
      style={
        isMobile
          ? undefined
          : {
              top: position?.top ?? 0,
              left: position?.left ?? 0,
              visibility: position ? "visible" : "hidden",
            }
      }
      className={
        isMobile
          ? "motion-dialog fixed inset-x-3 bottom-3 z-[90] max-h-[70vh] overflow-y-auto rounded-card border border-line bg-surface p-2 shadow-pop"
          : "motion-pop-in fixed z-[90] max-h-[min(70vh,360px)] min-w-48 overflow-y-auto rounded-control border border-line bg-surface p-1 shadow-pop"
      }
    >
      {isMobile && (
        <div className="flex items-center justify-between px-2.5 pb-1 pt-1">
          <p className="text-micro font-bold uppercase tracking-wide text-ink-3">
            {label}
          </p>
        </div>
      )}
      {renderedItems}
    </div>
  ) : null;

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 w-10 items-center justify-center rounded-control text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
      >
        {icon}
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <>
              {isMobile && (
                <div
                  aria-hidden="true"
                  onClick={() => close()}
                  className="fixed inset-0 z-[85] bg-ink/20"
                />
              )}
              {menu}
            </>,
            document.body
          )
        : null}
    </div>
  );
}

export default Menu;

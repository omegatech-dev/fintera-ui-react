import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const SIZES = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
  xl: "max-w-6xl",
};

type DialogProps = {
  open: boolean;
  onClose?: () => void;
  title?: ReactNode;
  description?: ReactNode;
  ariaLabel?: string;
  size?: keyof typeof SIZES;
  side?: "center" | "right";
  flush?: boolean;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
};

function Dialog({
  open,
  onClose,
  title,
  description,
  ariaLabel,
  size = "md",
  side = "center",
  flush = false,
  footer,
  children,
  className = "",
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    previouslyFocused.current = document.activeElement;
    const panel = panelRef.current;
    const firstFocusable = panel?.querySelector<HTMLElement>(FOCUSABLE);
    (firstFocusable || panel)?.focus?.();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== "Tab" || !panel) return;

      const nodes = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (node) => node.offsetParent !== null
      );
      if (!nodes.length) return;

      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      (previouslyFocused.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const isSide = side === "right";

  return createPortal(
    <div
      role="presentation"
      className={
        isSide
          ? "motion-fade-in fixed inset-0 z-[60] flex justify-end bg-black/40 p-0"
          : "motion-fade-in fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      }
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={!title && ariaLabel ? ariaLabel : undefined}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={
          isSide
            ? `motion-dialog flex h-[100dvh] max-h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden border-l border-line bg-surface shadow-pop ${flush ? "" : "p-5"} ${className}`
            : `motion-dialog flex max-h-[calc(100dvh-1rem)] w-full ${SIZES[size]} flex-col overflow-hidden rounded-t-sheet bg-surface shadow-pop sm:rounded-sheet ${flush ? "" : "p-5"} ${className}`
        }
      >
        {title && (
          <h2 id={titleId} className="shrink-0 text-section font-bold text-ink">
            {title}
          </h2>
        )}
        {description && (
          <p id={descriptionId} className="mt-1 shrink-0 text-body text-ink-2">
            {description}
          </p>
        )}
        <div className={`min-h-0 flex-1 overflow-y-auto ${flush ? "" : "mt-4"}`}>
          {children}
        </div>
        {footer && (
          <div className="mt-5 flex shrink-0 justify-end gap-2">{footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default Dialog;

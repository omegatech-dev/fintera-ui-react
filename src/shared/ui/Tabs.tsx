import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

type TabItem = { value: string; label: ReactNode };
type TabsProps = {
  items: TabItem[];
  value: string;
  onChange?: (value: string) => void;
  className?: string;
};

function Tabs({ items, value, onChange, className = "" }: TabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = items.findIndex((item) => item.value === value);

  useEffect(() => {
    if (selectedIndex < 0) return;
    refs.current[selectedIndex]?.scrollIntoView?.({
      inline: "nearest",
      block: "nearest",
    });
  }, [selectedIndex, value]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();

    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    if (event.key === "ArrowLeft")
      next = (index - 1 + items.length) % items.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;

    const nextItem = items[next];
    if (!nextItem) return;
    onChange?.(nextItem.value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      className={`flex gap-6 overflow-x-auto overflow-y-hidden border-b border-line ${className}`}
    >
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange?.(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-body transition-colors duration-150 ${
              selected
                ? "border-brand font-bold text-ink"
                : "border-transparent font-semibold text-ink-3 hover:text-ink-2"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;

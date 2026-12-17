import type { ReactNode } from "react";

type CardProps = {
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children?: ReactNode;
};

function Card({ title, action, className = "", bodyClassName = "", children }: CardProps) {
  return (
    <section
      className={`card-hover rounded-card border border-line bg-surface hover:border-line-strong ${className}`}
    >
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 px-5 pt-5">
          {title && (
            <h3 className="text-title font-bold text-ink">{title}</h3>
          )}
          {action}
        </header>
      )}
      <div className={bodyClassName || "p-5"}>{children}</div>
    </section>
  );
}

export default Card;

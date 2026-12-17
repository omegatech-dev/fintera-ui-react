import { forwardRef, type InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid = false, className = "", ...props },
  ref
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`h-11 w-full rounded-control border bg-surface px-3 text-[16px] text-ink outline-none sm:text-body-lg ${
        invalid ? "border-danger" : "border-line-strong"
      } ${className}`}
      {...props}
    />
  );
});

export default Input;

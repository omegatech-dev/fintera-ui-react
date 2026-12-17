import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

type FieldProps = {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  id?: string;
  children: ReactElement | ReactNode;
};

type FieldControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "false" | "true";
  required?: boolean;
};

function Field({ label, hint, error, required = false, id, children }: FieldProps) {
  const autoId = useId();
  const fieldId = id || `field-${autoId}`;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy =
    [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const control = isValidElement<FieldControlProps>(children)
    ? cloneElement(children, {
        id: children.props.id || fieldId,
        "aria-describedby":
          [children.props["aria-describedby"], describedBy]
            .filter(Boolean)
            .join(" ") || undefined,
        "aria-invalid": error ? true : children.props["aria-invalid"],
        required: required || children.props.required,
      })
    : children;

  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label
          htmlFor={fieldId}
          className="text-label font-semibold text-ink-2"
        >
          {label}
          {required && <span className="text-danger"> *</span>}
        </label>
      )}
      {control}
      {hint && !error && (
        <p id={hintId} className="text-micro text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-micro text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default Field;

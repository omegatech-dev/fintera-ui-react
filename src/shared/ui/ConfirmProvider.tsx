import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import ConfirmDialog from "./ConfirmDialog";

type ConfirmOptions = {
  title?: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
};
type ConfirmHandler = (options?: ConfirmOptions) => Promise<boolean>;

// Bridge so non-component modules can await a confirmation without a hook.
let externalHandler: ConfirmHandler | null = null;

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return externalHandler
    ? externalHandler(options)
    : Promise.resolve(false);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((result: boolean) => void) | null>(null);

  const confirm = useCallback(
      (nextOptions: ConfirmOptions = {}) =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setOptions({
          tone: "danger",
          confirmLabel: "Confirmar",
          cancelLabel: "Cancelar",
          ...nextOptions,
        });
      }),
    []
  );

  useEffect(() => {
    externalHandler = confirm;
    return () => {
      externalHandler = null;
    };
  }, [confirm]);

  const close = (result: boolean) => {
    setOptions(null);
    resolver.current?.(result);
    resolver.current = null;
  };

  return (
    <>
      {children}
      <ConfirmDialog
        open={Boolean(options)}
        title={options?.title}
        description={options?.description}
        confirmLabel={options?.confirmLabel}
        cancelLabel={options?.cancelLabel}
        tone={options?.tone}
        onClose={() => close(false)}
        onConfirm={() => close(true)}
      />
    </>
  );
}

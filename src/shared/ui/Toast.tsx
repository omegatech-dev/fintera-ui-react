import { useEffect, type ReactNode } from "react";

type ToastProps = {
  visible: boolean;
  message: ReactNode;
  type?: "success" | "error" | "warning" | "info";
  duration?: number;
  onClose?: () => void;
};

function Toast({ visible, message, type = "success", duration = 3000, onClose }: ToastProps) {
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => onClose && onClose(), duration);
    return () => clearTimeout(t);
  }, [visible, duration, onClose]);

  if (!visible) return null;

  const base = "fixed right-6 bottom-6 z-[10000] max-w-xs px-4 py-3 rounded-lg shadow-lg";
  const style =
    type === "success"
      ? "bg-green-600 text-white"
      : type === "error"
        ? "bg-red-600 text-white"
        : type === "warning"
          ? "bg-warning text-white"
          : "bg-gray-800 text-white";

  return (
    <div role="status" aria-live="polite" className={`motion-fade-up ${base} ${style}`}>
      <div className="text-sm">{message}</div>
    </div>
  );
}

export default Toast;

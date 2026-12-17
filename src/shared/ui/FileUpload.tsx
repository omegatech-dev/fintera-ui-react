import { useId, type DragEvent, type ChangeEvent } from "react";
import { useLocale } from "@/contexts/LocaleContext";

type FileUploadProps = {
  label?: string;
  accept?: string;
  multiple?: boolean;
  files?: File[];
  onChange?: (files: File[]) => void;
  hint?: string;
  disabled?: boolean;
};

function FileUpload({
  label,
  accept,
  multiple = true,
  files = [],
  onChange,
  hint,
  disabled = false,
}: FileUploadProps) {
  const inputId = useId();
  const { t } = useLocale();

  const handleFiles = (fileList: FileList | null) => {
    if (disabled) return;
    onChange?.(fileList ? Array.from(fileList) : []);
  };

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-label font-semibold text-ink-2"
        >
          {label}
        </label>
      )}
      <label
        htmlFor={inputId}
        aria-disabled={disabled || undefined}
        onDragOver={(event: DragEvent<HTMLLabelElement>) => event.preventDefault()}
        onDrop={(event: DragEvent<HTMLLabelElement>) => {
          event.preventDefault();
          handleFiles(event.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-line-strong bg-surface-2 px-4 py-6 text-center transition-colors ${
          disabled
            ? "cursor-not-allowed opacity-60"
            : "cursor-pointer hover:border-brand/60"
        }`}
      >
        <span className="text-body font-semibold text-ink-2">
          {t("common.dropzone")}
        </span>
        {hint && <span className="text-micro text-ink-3">{hint}</span>}
        <input
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          onChange={(event: ChangeEvent<HTMLInputElement>) => handleFiles(event.target.files)}
        />
      </label>
      {files.length > 0 && (
        <ul className="flex flex-col gap-1 text-micro text-ink-3">
          {files.map((file) => (
            <li key={`${file.name}-${file.size}`}>{file.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FileUpload;

import { confirmDialog } from "@/shared/ui/ConfirmProvider";
import Banner from "@/shared/ui/Banner";
import Button from "@/shared/ui/Button";
import Input from "@/shared/ui/Input";
import { type ChangeEvent, useCallback, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { type GetProjectId, projectsApi, type UpdateDrawingData } from "../../api";
import { useLocale } from "../../../../contexts/LocaleContext";
import { useToast } from "../../../../contexts/ToastContext";
import { apiQueryKey } from "@/shared/query/queryKeys";
import MediaSection from "./MediaSection";
import DrawingList, { type ProjectDrawing } from "./DrawingList";
import { DRAWING_ACCEPT, validateDrawingFile } from "./mediaFiles";

type ProjectDrawingsPanelProps = { projectId: GetProjectId; canManage: boolean };
type RejectedFile = { name: string; reason: "type" | "size" };
type EditingDrawing = { id: number; name: string; version: string; note: string };
type DrawingsResponse = { drawings?: ProjectDrawing[]; data?: ProjectDrawing[]; errors?: unknown[] };

export default function ProjectDrawingsPanel({ projectId, canManage }: ProjectDrawingsPanelProps) {
  const { t } = useLocale();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [rejected, setRejected] = useState<RejectedFile[]>([]);
  const [editing, setEditing] = useState<EditingDrawing | null>(null);

  const {
    data,
    error: queryError,
    isLoading: loading,
    mutate,
  } = useSWR<DrawingsResponse>(
    projectId ? apiQueryKey(`/api/v1/projects/${projectId}/drawings`) : null,
    () => projectsApi.listDrawings(projectId) as Promise<DrawingsResponse>
  );
  const drawings = useMemo<ProjectDrawing[]>(
    () => data?.drawings || data?.data || [],
    [data]
  );
  const error = queryError
    ? queryError.message || t("media.loadError")
    : null;
  const refresh = useCallback(async () => {
    try {
      await mutate();
    } catch {
      // The query error state drives the retry UI.
    }
  }, [mutate]);

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0) return;

    const valid: File[] = [];
    const failures: RejectedFile[] = [];
    for (const file of files) {
      const result = validateDrawingFile(file);
      if (result.ok) valid.push(file);
      else failures.push({ name: file.name, reason: result.reason });
    }
    setRejected(failures);
    if (valid.length === 0) return;

    setUploading(true);
    try {
      const formData = new FormData();
      valid.forEach((file, index) => {
        formData.append(`files[${index}]`, file);
        formData.append(`names[${index}]`, file.name.replace(/\.[^.]+$/, ""));
      });
      const response = await projectsApi.uploadDrawings(projectId, formData) as DrawingsResponse;
      const uploaded = response.drawings?.length || 0;
      if (response.errors?.length) {
        showToast(t("media.uploadPartial", { count: uploaded }), "error");
      } else {
        showToast(t("media.uploadSuccess", { count: uploaded }), "success");
      }
      await refresh();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : t("media.uploadError"), "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (drawing: ProjectDrawing) => {
    const confirmed = await confirmDialog({
      title: t("media.deleteConfirm", { name: drawing.name }),
      confirmLabel: t("common.delete"),
    });
    if (!confirmed) return;
    try {
      await projectsApi.deleteDrawing(drawing.id);
      showToast(t("media.deleteSuccess"), "success");
      await refresh();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : t("media.deleteError"), "error");
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    try {
      const update: UpdateDrawingData = {
        name: editing.name,
        version: editing.version,
        note: editing.note,
      };
      await projectsApi.updateDrawing(editing.id, update);
      setEditing(null);
      showToast(t("media.updateSuccess"), "success");
      await refresh();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : t("media.updateError"), "error");
    }
  };

  return (
    <MediaSection
      title={t("media.drawingsTitle")}
      description={t("media.drawingsDescription")}
      hint={t("media.drawingsHint")}
      actions={
        canManage ? (
          <Button
            onClick={() => inputRef.current?.click()}
            loading={uploading}
          >
            {uploading ? t("media.uploading") : t("media.uploadDrawings")}
          </Button>
        ) : null
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept={DRAWING_ACCEPT}
        multiple
        className="hidden"
        onChange={handleFiles}
      />

      {rejected.length > 0 && (
        <Banner tone="danger" icon={null} action={null}>
          <ul className="space-y-1">
            {rejected.map((item) => (
              <li key={item.name}>
                {item.name}:{" "}
                {item.reason === "size"
                  ? t("media.errorSize", { size: "50 MB" })
                  : t("media.errorDrawingType")}
              </li>
            ))}
          </ul>
        </Banner>
      )}

      {editing && (
        <div className="grid gap-3 rounded-card border border-line bg-surface-2 p-4 sm:grid-cols-3">
          <Input
            value={editing.name}
            onChange={(event) => setEditing({ ...editing, name: event.target.value })}
            placeholder={t("media.name")}
          />
          <Input
            value={editing.version}
            onChange={(event) => setEditing({ ...editing, version: event.target.value })}
            placeholder={t("media.version")}
          />
          <Input
            value={editing.note}
            onChange={(event) => setEditing({ ...editing, note: event.target.value })}
            placeholder={t("media.note")}
          />
          <div className="flex gap-2 sm:col-span-3">
            <Button onClick={handleSaveEdit}>
              {t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}

      {loading && <p className="text-body font-semibold text-ink-3">{t("common.loading")}</p>}
      {error && !loading && (
        <Banner
          tone="danger"
          icon={null}
          action={
            <Button variant="ghost" size="sm" onClick={() => void refresh()}>
              {t("common.retry")}
            </Button>
          }
        >
          {error}
        </Banner>
      )}
      {!loading && !error && (
        <DrawingList
          drawings={drawings}
          canManage={canManage}
          onEdit={(drawing) =>
            setEditing({
              id: drawing.id,
              name: drawing.name || "",
              version: drawing.version || "",
              note: drawing.note || "",
            })
          }
          onDelete={handleDelete}
        />
      )}
    </MediaSection>
  );
}

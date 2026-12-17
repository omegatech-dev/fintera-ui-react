import { useCallback, useMemo } from "react";
import useSWR from "swr";
import { type GetProjectId, projectsApi, type UpdateLotPhotoData } from "../../api";
import { useLocale } from "../../../../contexts/LocaleContext";
import { apiQueryKey } from "@/shared/query/queryKeys";
import PhotoGalleryManager from "./PhotoGalleryManager";

type Photo = { id: number; position?: number | null; url: string; thumb_url?: string; alt?: string | null };
type LotPhotosPanelProps = { projectId: GetProjectId; lotId: GetProjectId; canManage: boolean };
type PhotosResponse = { photos?: Photo[]; data?: Photo[] };

export default function LotPhotosPanel({ projectId, lotId, canManage }: LotPhotosPanelProps) {
  const { t } = useLocale();
  const {
    data,
    error: queryError,
    isLoading: loading,
    mutate,
  } = useSWR<PhotosResponse>(
    projectId && lotId
      ? apiQueryKey(`/api/v1/projects/${projectId}/lots/${lotId}/photos`)
      : null,
    () =>
      projectsApi.listLotPhotos(projectId, lotId) as Promise<PhotosResponse>
  );
  const photos = useMemo<Photo[]>(
    () => data?.photos || data?.data || [],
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

  const handleUpload = async (formData: FormData) => {
    await projectsApi.uploadLotPhotos(projectId, lotId, formData);
    await refresh();
  };

  const handleUpdate = async (photoId: number, data: UpdateLotPhotoData) => {
    await projectsApi.updateLotPhoto(photoId, data);
    await refresh();
  };

  const handleDelete = async (photoId: number) => {
    await projectsApi.deleteLotPhoto(photoId);
    await refresh();
  };

  return (
    <PhotoGalleryManager
      title={t("media.lotPhotosTitle")}
      description={t("media.lotPhotosDescription")}
      photos={photos}
      canManage={canManage}
      loading={loading}
      error={error}
      onRetry={() => void refresh()}
      onUpload={handleUpload}
      onUpdate={handleUpdate}
      onDelete={handleDelete}
    />
  );
}

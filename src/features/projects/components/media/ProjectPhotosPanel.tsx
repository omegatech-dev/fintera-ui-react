import { useCallback, useEffect, useMemo } from "react";
import useSWR from "swr";
import { type GetProjectId, projectsApi, type UpdateProjectPhotoData } from "../../api";
import { useLocale } from "../../../../contexts/LocaleContext";
import { apiQueryKey } from "@/shared/query/queryKeys";
import PhotoGalleryManager from "./PhotoGalleryManager";

type ProjectPhoto = { id: number; position?: number; url: string; thumb_url?: string; alt?: string | null };
type ProjectPhotosPanelProps = {
  projectId: GetProjectId;
  canManage: boolean;
  onPhotosChanged?: (photos: ProjectPhoto[]) => void;
};
type PhotosResponse = { photos?: ProjectPhoto[]; data?: ProjectPhoto[] };

export default function ProjectPhotosPanel({
  projectId,
  canManage,
  onPhotosChanged,
}: ProjectPhotosPanelProps) {
  const { t } = useLocale();
  const {
    data,
    error: queryError,
    isLoading: loading,
    mutate,
  } = useSWR<PhotosResponse>(
    projectId ? apiQueryKey(`/api/v1/projects/${projectId}/photos`) : null,
    () => projectsApi.listProjectPhotos(projectId) as Promise<PhotosResponse>
  );
  const photos = useMemo<ProjectPhoto[]>(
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

  useEffect(() => {
    if (data !== undefined) onPhotosChanged?.(photos);
  }, [data, photos, onPhotosChanged]);

  const handleUpload = async (formData: FormData) => {
    await projectsApi.uploadProjectPhotos(projectId, formData);
    await refresh();
  };

  const handleUpdate = async (photoId: number, data: UpdateProjectPhotoData) => {
    await projectsApi.updateProjectPhoto(photoId, data);
    await refresh();
  };

  const handleDelete = async (photoId: number) => {
    await projectsApi.deleteProjectPhoto(photoId);
    await refresh();
  };

  return (
    <PhotoGalleryManager
      title={t("media.projectPhotosTitle")}
      description={t("media.projectPhotosDescription")}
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

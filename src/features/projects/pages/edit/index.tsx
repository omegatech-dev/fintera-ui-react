import { useState, useEffect, useContext, useRef, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import useSWR from "swr";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faImage } from "@fortawesome/free-solid-svg-icons";
import { confirmDialog } from "@/shared/ui/ConfirmProvider";
import { projectsApi } from "../../api";
import ProjectForm, { type ProjectFormField, type ProjectFormValues } from "../../components/ProjectForm";
import AuthContext from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import { useToast } from "@/contexts/ToastContext";
import { useGeneralSettings } from "@/contexts/generalSettings";
import { getDefaultCurrency } from "@/shared/utils/formatSettings";
import ProjectDrawingsPanel from "../../components/media/ProjectDrawingsPanel";
import ProjectPhotosPanel from "../../components/media/ProjectPhotosPanel";
import { getFullImageUrl } from "@/shared/utils/avatarUtils";
import Banner from "@/shared/ui/Banner";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import SaveBar from "@/shared/ui/SaveBar";
import Toggle from "@/shared/ui/Toggle";
import { isAdminLike } from "@/shared/auth/roles";
import { apiQueryKey } from "@/shared/query/queryKeys";

const INITIAL_VALUES = {
  name: "",
  guid: "",
  code: "",
  description: "",
  address: "",
  city: "",
  lot_count: 0,
  price_per_square_unit: 0,
  measurement_unit: "m2",
  interest_rate: 0,
  commission_rate_direct: 0,
  commission_rate_bank: 0,
  commission_rate_cash: 0,
  direct_financing_markup_percent: 0,
  delivery_date: "",
  project_type: "residential",
};

const hasText = (value: string | number) => String(value ?? "").trim().length > 0;
const hasNumber = (value: string | number) =>
  String(value ?? "").trim() !== "" && Number.isFinite(Number(value));
const isValidPercent = (value: string | number) =>
  hasNumber(value) && Number(value) >= 0 && Number(value) <= 100;

function EditProject() {
  const { t } = useLocale();
  const { showToast } = useToast();
  const { user } = useContext(AuthContext);
  const { settings } = useGeneralSettings();
  const { id } = useParams();
  const navigate = useNavigate();
  const canManageMedia = isAdminLike(user?.role);
  const currency = settings.default_currency || getDefaultCurrency();

  const [values, setValues] = useState<ProjectFormValues>(INITIAL_VALUES);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [reservedLots, setReservedLots] = useState(0);
  const [soldLots, setSoldLots] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(false);
  const [changingVisibility, setChangingVisibility] = useState(false);
  const [coverPhotoURL, setCoverPhotoURL] = useState("");
  const seededProjectId = useRef<string | null>(null);

  const projectQuery = useSWR(
    id ? apiQueryKey(`/api/v1/projects/${id}`) : null,
    () => projectsApi.get(id as string)
  );
  const loadingProject = Boolean(id) && projectQuery.isLoading;
  const error = projectQuery.error
    ? projectQuery.error.message || String(projectQuery.error)
    : saveError;

  useEffect(() => {
    if (!id || projectQuery.data === undefined) return;
    if (seededProjectId.current === id) return;
    seededProjectId.current = id;
    const data = projectQuery.data;
    const pdata = data.project || data.data || data;
    const rawDate = pdata.delivery_date || "";
    const nextValues: ProjectFormValues = {
      ...INITIAL_VALUES,
      name: pdata.name || "",
      guid: pdata.guid || "",
      description: pdata.description || "",
      address: pdata.address || "",
      city: pdata.city || "",
      code: pdata.code || "",
      lot_count: pdata.lot_count || 0,
      price_per_square_unit: pdata.price_per_square_unit || 0,
      measurement_unit: pdata.measurement_unit || "m2",
      interest_rate: pdata.interest_rate || 0,
      commission_rate_direct: pdata.commission_rate_direct || 0,
      commission_rate_bank: pdata.commission_rate_bank || 0,
      commission_rate_cash: pdata.commission_rate_cash || 0,
      direct_financing_markup_percent:
        pdata.direct_financing_markup_percent || 0,
      delivery_date: rawDate ? rawDate.slice(0, 10) : "",
      project_type: pdata.project_type || "residential",
    };

    setValues(nextValues);
    setBaseline(JSON.stringify(nextValues));
    setIsPublished(Boolean(pdata.is_published));
    setReservedLots(pdata.reserved_lots || 0);
    setSoldLots(pdata.sold_lots || 0);
    setCoverPhotoURL(
      pdata.cover_photo_url || pdata.photos?.[0]?.url || ""
    );
  }, [id, projectQuery.data]);

  const dirty =
    baseline !== null && JSON.stringify(values) !== baseline;
  const lotCountLocked =
    Number(reservedLots) > 0 || Number(soldLots) > 0;
  const markupIsValid = isValidPercent(
    values.direct_financing_markup_percent
  );
  const formErrors = {
    direct_financing_markup_percent: markupIsValid
      ? undefined
      : t("projects.directFinancingMarkupInvalid"),
  };
  const isValid =
    hasText(values.name) &&
    [
      values.lot_count,
      values.price_per_square_unit,
      values.interest_rate,
      values.commission_rate_direct,
      values.commission_rate_bank,
      values.commission_rate_cash,
    ].every(hasNumber) &&
    markupIsValid;

  const handleChange = (field: ProjectFormField, value: string | number) => {
    setValues((previous) => ({ ...previous, [field]: value }));
  };

  const handleMeasurementUnitChange = async (next: string) => {
    if (next === values.measurement_unit) return;
    const confirmed = await confirmDialog({
      title: t("projects.measurementUnitChangeWarning"),
      confirmLabel: t("common.continue"),
      tone: "primary",
    });
    if (confirmed) {
      handleChange("measurement_unit", next);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!markupIsValid || !id) return;
    setLoading(true);
    setSaveError(null);
    try {
      await projectsApi.update(id, {
        project: {
          name: values.name,
          guid: values.guid,
          description: values.description,
          address: values.address,
          city: values.city.trim() || null,
          code: values.code.trim() || null,
          lot_count: Number(values.lot_count),
          price_per_square_unit: Number(values.price_per_square_unit),
          measurement_unit: values.measurement_unit,
          interest_rate: Number(values.interest_rate),
          commission_rate_direct: Number(values.commission_rate_direct),
          commission_rate_bank: Number(values.commission_rate_bank),
          commission_rate_cash: Number(values.commission_rate_cash),
          direct_financing_markup_percent: Number(
            values.direct_financing_markup_percent
          ),
          delivery_date: values.delivery_date || null,
          project_type: values.project_type,
        },
      });

      navigate("/projects");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVisibilityToggle = async () => {
    if (!id) return;
    setChangingVisibility(true);
    try {
      const response = isPublished
        ? await projectsApi.unpublish(id)
        : await projectsApi.publish(id);
      const updated = response?.project || response?.data || response;
      setIsPublished(Boolean(updated?.is_published));
      showToast(
        isPublished
          ? t("projects.unpublishSuccess")
          : t("projects.publishSuccess"),
        "success"
      );
    } catch (err) {
      showToast((err instanceof Error ? err.message : "") || t("projects.visibilityError"), "error");
    } finally {
      setChangingVisibility(false);
    }
  };

  const handleCopyGuid = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(values.guid);
      showToast(
        t("common.copiedToClipboard"),
        "success"
      );
    } catch {
      // Clipboard access can be denied by the browser.
    }
  };

  if (loadingProject) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-t-2 border-b-2 border-brand" />
          <p className="font-medium text-ink-3">
            {t("projects.loadingProject")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="page-shell min-h-screen w-full bg-canvas px-6 pb-6 xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
        <div className="flex flex-col gap-1">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1 text-label font-medium text-ink-3"
          >
            <button
              type="button"
              onClick={() => navigate("/projects")}
              className="transition-colors hover:text-ink"
            >
              {t("projectsPage.title")}
            </button>
            <span aria-hidden="true">/</span>
            <span className="truncate text-ink-2">
              {values.name || t("projects.editProject")}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-page font-bold tracking-tight text-ink">
              {t("projects.editProject")}
            </h1>
            <Chip tone={isPublished ? "success" : "neutral"}>
              {isPublished
                ? t("projects.published")
                : t("projects.unpublished")}
            </Chip>
          </div>
          <p className="text-body font-medium text-ink-3">
            {t("projects.updateProjectInfo")}
          </p>
        </div>

        {error && <Banner tone="danger">{error}</Banner>}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0">
            <ProjectForm
              formId="project-edit-form"
              mode="edit"
              values={values}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onMeasurementUnitChange={handleMeasurementUnitChange}
              onCopyGuid={handleCopyGuid}
              currency={currency}
              lotCountLocked={lotCountLocked}
              errors={formErrors}
            />
          </div>

          <aside className="flex flex-col gap-4">
            <Card title={t("projects.publishPanel")}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-body font-semibold text-ink">
                    {t("projects.visiblePortal")}
                  </p>
                  <p className="mt-2 text-micro text-ink-3">
                    {t("projects.draftHint")}
                  </p>
                </div>
                <Toggle
                  checked={isPublished}
                  onChange={handleVisibilityToggle}
                  label={t("projects.visiblePortal")}
                  disabled={changingVisibility}
                />
              </div>
            </Card>

            <Card title={t("projects.coverPhoto")}>
              <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-control border border-line-strong bg-surface-2 text-ink-3">
                {coverPhotoURL ? (
                  <img
                    src={getFullImageUrl(coverPhotoURL)}
                    alt={t("projects.coverPhoto")}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <FontAwesomeIcon icon={faImage} size="2x" aria-hidden="true" />
                )}
              </div>
              <p className="mt-3 text-micro text-ink-3">
                {coverPhotoURL
                  ? t("projects.coverCurrentHint")
                  : t("projects.coverHint")}
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3 w-full"
                onClick={() => navigate(`/projects/${id}?tab=media`)}
              >
                {t("projects.manageMedia")}
              </Button>
            </Card>
          </aside>
        </div>

        {id && (
          <section className="flex flex-col gap-4">
            <div>
              <h2 className="text-section font-bold text-ink">
                {t("projects.tabMedia")}
              </h2>
              <p className="text-micro text-ink-3">
                {t("projects.manageMedia")}
              </p>
            </div>
            <ProjectDrawingsPanel
              projectId={id}
              canManage={canManageMedia}
            />
            <ProjectPhotosPanel
              projectId={id}
              canManage={canManageMedia}
              onPhotosChanged={(photos) =>
                setCoverPhotoURL(photos?.[0]?.url || "")
              }
            />
          </section>
        )}

        <SaveBar
          visible
          dirty={dirty}
          saving={loading}
          message={dirty ? t("projects.unsavedChanges") : ""}
          onDiscard={() => navigate(-1)}
          saveLabel={t("projects.saveChanges")}
          discardLabel={t("common.cancel")}
          saveType="submit"
          saveForm="project-edit-form"
          saveDisabled={!dirty || !isValid}
          className="mt-2"
        />
      </div>
    </main>
  );
}

export default EditProject;

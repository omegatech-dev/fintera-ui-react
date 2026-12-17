import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faImage } from "@fortawesome/free-solid-svg-icons";
import { projectsApi } from "../../api";
import ProjectForm, { type ProjectFormField, type ProjectFormValues } from "../../components/ProjectForm";
import { useLocale } from "@/contexts/LocaleContext";
import {
  DEFAULT_GENERAL_SETTINGS,
  resolveSettingsNumber,
  useGeneralSettings,
} from "@/contexts/generalSettings";
import { getDefaultCurrency } from "@/shared/utils/formatSettings";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import SaveBar from "@/shared/ui/SaveBar";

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
  commission_rate_direct: 4,
  commission_rate_bank: 6,
  commission_rate_cash: 7,
  direct_financing_markup_percent: 0,
  delivery_date: "",
  project_type: "residential",
};

const isValidPercent = (value: string | number) =>
  String(value ?? "").trim() !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0 &&
  Number(value) <= 100;

const hasText = (value: string | number) => String(value ?? "").trim().length > 0;
const hasNumber = (value: string | number) =>
  String(value ?? "").trim() !== "" && Number.isFinite(Number(value));

function CreateProject() {
  const navigate = useNavigate();
  const { t } = useLocale();
  const { settings } = useGeneralSettings();
  const currency = settings.default_currency || getDefaultCurrency();
  const deploymentMarkup = resolveSettingsNumber(
    settings.direct_financing_markup_percent,
    DEFAULT_GENERAL_SETTINGS.direct_financing_markup_percent
  );
  const [values, setValues] = useState<ProjectFormValues>(() => ({
    ...INITIAL_VALUES,
    direct_financing_markup_percent: deploymentMarkup,
  }));
  const [baseline] = useState(() =>
    JSON.stringify({
      ...INITIAL_VALUES,
      direct_financing_markup_percent: deploymentMarkup,
    })
  );
  const [loading, setLoading] = useState(false);

  const dirty = JSON.stringify(values) !== baseline;
  const markupIsValid = isValidPercent(
    values.direct_financing_markup_percent
  );
  const errors = {
    direct_financing_markup_percent: markupIsValid
      ? undefined
      : t("projects.directFinancingMarkupInvalid"),
  };
  const isValid =
    hasText(values.name) &&
    hasText(values.description) &&
    hasText(values.address) &&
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!markupIsValid) return;
    setLoading(true);

    try {
      await projectsApi.create({
        project: {
          name: values.name,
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
    } catch (error) {
      console.error("Error al conectar con el servidor", error);
    } finally {
      setLoading(false);
    }
  };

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
              onClick={() => navigate(-1)}
              className="transition-colors hover:text-ink"
            >
              {t("projectsPage.title")}
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-ink-2">{t("projects.createNewProject")}</span>
          </nav>
          <div>
            <h1 className="text-page font-bold tracking-tight text-ink">
              {t("projects.createNewProject")}
            </h1>
            <p className="mt-1 text-body font-medium text-ink-3">
              {t("projects.fillProjectInfo")}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0">
            <ProjectForm
              formId="project-create-form"
              mode="create"
              values={values}
              onChange={handleChange}
              onSubmit={handleSubmit}
              currency={currency}
              errors={errors}
            />
          </div>

          <aside className="flex flex-col gap-4">
            <Card title={t("projects.publishPanel")}>
              <div className="flex items-center justify-between gap-3">
                <p className="text-body font-semibold text-ink">
                  {t("projects.visiblePortal")}
                </p>
                <Chip tone="neutral">{t("projects.draft")}</Chip>
              </div>
              <p className="mt-2 text-micro text-ink-3">
                {t("projects.newProjectDraftHint")}
              </p>
            </Card>

            <Card title={t("projects.coverPhoto")}>
              <div className="flex aspect-[4/3] items-center justify-center rounded-control border border-dashed border-line-strong bg-surface-2 text-ink-3">
                <FontAwesomeIcon icon={faImage} size="2x" aria-hidden="true" />
              </div>
              <p className="mt-3 text-micro text-ink-3">
                {t("projects.coverHint")}
              </p>
            </Card>
          </aside>
        </div>

        <SaveBar
          visible
          dirty={dirty}
          saving={loading}
          message={dirty ? t("projects.unsavedChanges") : ""}
          onDiscard={() => navigate(-1)}
          saveLabel={t("projects.createProject")}
          discardLabel={t("common.cancel")}
          saveType="submit"
          saveForm="project-create-form"
          saveDisabled={!dirty || !isValid}
          className="mt-2"
        />
      </div>
    </main>
  );
}

export default CreateProject;

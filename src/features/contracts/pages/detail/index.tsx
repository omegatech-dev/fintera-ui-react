import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faArrowUpRightFromSquare,
  faArrowsRotate,
  faBan,
  faBell,
  faCheckCircle,
  faDownload,
  faEllipsisVertical,
  faExclamationTriangle,
  faLocationDot,
  faPen,
  faReceipt,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import AuthContext from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import {
  DEFAULT_GENERAL_SETTINGS,
  resolveSettingsNumber,
  useGeneralSettings,
} from "@/contexts/generalSettings";
import { useToast } from "@/contexts/ToastContext";
import { sanitizeHtml } from "@/shared/utils/sanitizeHtml";
import { stripHtmlTags } from "@/shared/utils/text";
import { formatStatus } from "@/shared/utils/formatStatus";
import { formatDate } from "@/shared/utils/formatters";
import { areaUnitLabel, linearUnitLabel } from "@/shared/utils/units";
import { contractsApi } from "../../api";
import {
  contractAssignmentsSchema,
  contractResponseSchema,
} from "../../schemas";
import { lotGetResponseSchema } from "@/features/projects/schemas";
import { useApiQuery } from "@/shared/query/useApiQuery";
import type { ApiFailure, Contract, ContractAssignment, LedgerEntry } from "../../types";
import { isAdminLike } from "@/shared/auth/roles";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import EmptyState from "@/shared/ui/EmptyState";
import ErrorState from "@/shared/ui/ErrorState";
import Menu from "@/shared/ui/Menu";
import Skeleton from "@/shared/ui/Skeleton";
import Table from "@/shared/ui/Table";
import Tabs from "@/shared/ui/Tabs";
import type { TableColumn } from "@/shared/ui/Table";
import { confirmDialog } from "@/shared/ui/ConfirmProvider";
import CreditScoreCard from "../../components/CreditScoreCard";
import ConditionsCard from "../../components/ConditionsCard";
import ClientCard from "../../components/ClientCard";
import LotOverviewCard from "../../components/LotOverviewCard";
import AdjustConditionsSheet from "../../components/AdjustConditionsSheet";
import DocumentsTab from "../../components/ContractDetails/tabs/DocumentsTab";
import PaymentSchedulePanel from "../../components/PaymentSchedulePanel";
import RejectionModal from "../../components/RejectionModal";
import AssignmentCard from "../../components/AssignmentCard";
import ReassignDialog, {
  type ReassignPayloadForm as ReassignDialogForm,
} from "../../components/ReassignDialog";
import LotDetailsModal from "@/features/projects/components/lots/LotDetailsModal";

type LotDetails = NonNullable<
  ComponentProps<typeof LotDetailsModal>["lot"]
>;

const money = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  return `L ${Number(value || 0).toLocaleString("es-HN", {
    maximumFractionDigits: 2,
  })}`;
};

const STATUS_TONES: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  approved: "success",
  pending: "warning",
  submitted: "warning",
  rejected: "danger",
  cancelled: "danger",
  canceled: "danger",
  closed: "neutral",
  paid: "success",
  overdue: "danger",
};

const LOT_TONES: Record<string, "success" | "warning" | "info" | "neutral"> = {
  available: "success",
  reserved: "warning",
  pending: "warning",
  financed: "info",
  fully_paid: "info",
  sold: "neutral",
};

const BANNER_TONES: Record<string, { wrap: string; title: string; icon: string }> = {
  approved: {
    wrap: "border-brand/25 bg-brand-soft",
    title: "text-brand-strong",
    icon: "text-brand",
  },
  pending: {
    wrap: "border-warning/25 bg-warning-soft",
    title: "text-warning",
    icon: "text-warning",
  },
  submitted: {
    wrap: "border-warning/25 bg-warning-soft",
    title: "text-warning",
    icon: "text-warning",
  },
  rejected: {
    wrap: "border-danger/25 bg-danger-soft",
    title: "text-danger",
    icon: "text-danger",
  },
  cancelled: {
    wrap: "border-danger/25 bg-danger-soft",
    title: "text-danger",
    icon: "text-danger",
  },
  canceled: {
    wrap: "border-danger/25 bg-danger-soft",
    title: "text-danger",
    icon: "text-danger",
  },
  closed: {
    wrap: "border-line bg-surface-2",
    title: "text-ink-2",
    icon: "text-ink-3",
  },
};

const isHtml = (value: unknown): boolean =>
  /<\/?[a-z][\s\S]*>/i.test(String(value ?? ""));


interface StatusChipProps {
  status?: string | null;
  t: (key: string) => string;
}

function StatusChip({ status, t }: StatusChipProps) {
  return (
    <Chip tone={STATUS_TONES[String(status)] || "neutral"}>
      {formatStatus(status, t)}
    </Chip>
  );
}

interface KpiCardProps {
  label: ReactNode;
  value: ReactNode;
  caption?: ReactNode;
  valueClassName?: string;
  index?: number;
}

function KpiCard({ label, value, caption, valueClassName = "text-ink", index = 0 }: KpiCardProps) {
  return (
    <div
      className="motion-fade-up flex min-h-[96px] flex-col justify-center gap-1 rounded-card border border-line bg-surface px-4 py-3.5"
      style={{ animationDelay: `${45 + index * 45}ms` }}
    >
      <p className="text-micro font-bold uppercase tracking-wide text-ink-3">{label}</p>
      <p className={`text-[21px] font-bold leading-tight tabular-nums ${valueClassName}`}>
        {value}
      </p>
      <p className="text-micro font-medium text-ink-3">{caption}</p>
    </div>
  );
}

function ContractDetail() {
  const { guid } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { t } = useLocale();
  const { showToast } = useToast();
  const { settings: generalSettings } = useGeneralSettings();
  const downPaymentMinPercent = resolveSettingsNumber(
    generalSettings.down_payment_min_percent,
    DEFAULT_GENERAL_SETTINGS.down_payment_min_percent
  );
  const downPaymentDefaultPercent = resolveSettingsNumber(
    generalSettings.down_payment_default_percent,
    DEFAULT_GENERAL_SETTINGS.down_payment_default_percent
  );
  const downPaymentMaxPercent = resolveSettingsNumber(
    generalSettings.down_payment_max_percent,
    DEFAULT_GENERAL_SETTINGS.down_payment_max_percent
  );
  const reservationMinPercent = resolveSettingsNumber(
    generalSettings.reservation_min_percent,
    DEFAULT_GENERAL_SETTINGS.reservation_min_percent
  );
  const paymentTermMin = resolveSettingsNumber(
    generalSettings.payment_term_min,
    DEFAULT_GENERAL_SETTINGS.payment_term_min
  );
  const paymentTermMax = resolveSettingsNumber(
    generalSettings.payment_term_max,
    DEFAULT_GENERAL_SETTINGS.payment_term_max
  );
  const {
    data: contractResponse,
    error: contractQueryError,
    isLoading: contractLoading,
    mutate: mutateContract,
  } = useApiQuery(guid ? `/api/v1/contracts/${guid}` : null, {
    schema: contractResponseSchema,
  });
  const contract = useMemo<Contract | null>(() => {
    if (!contractResponse) return null;
    return ((contractResponse.contract || contractResponse) as Contract) || null;
  }, [contractResponse]);
  const loading = contractLoading;
  const error: "error" | "not-found" | null = contractQueryError
    ? (contractQueryError as ApiFailure).status === 404
      ? "not-found"
      : "error"
    : null;
  const {
    data: assignmentsData,
    error: assignmentsError,
    isLoading: assignmentsLoading,
    mutate: mutateAssignments,
  } = useApiQuery(
    guid && user?.role === "admin"
      ? `/api/v1/contracts/${guid}/assignments`
      : null,
    { schema: contractAssignmentsSchema }
  );
  const assignments = useMemo<ContractAssignment[]>(() => {
    if (assignmentsError) return [];
    return Array.isArray(assignmentsData?.assignments)
      ? (assignmentsData.assignments as ContractAssignment[])
      : [];
  }, [assignmentsData, assignmentsError]);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const validTabs = ["resumen", "cronograma", "pagos", "documentos", "notas"];
  const tab = validTabs.includes(String(requestedTab))
    ? String(requestedTab)
    : "resumen";
  const setTab = (next: string) =>
    setSearchParams(
      (previous) => {
        previous.set("tab", next);
        return previous;
      },
      { replace: true }
    );
  const [noteDraft, setNoteDraft] = useState("");
  const [editingNote, setEditingNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionOpen, setRejectionOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"adjust" | "approve" | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState("");
  const [adjustUnavailable, setAdjustUnavailable] = useState(false);
  const [lotRequested, setLotRequested] = useState(false);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [reassigning, setReassigning] = useState(false);
  const [repairing, setRepairing] = useState(false);

  const tabs = useMemo(
    () => [
      { value: "resumen", label: t("common.overview") },
      { value: "cronograma", label: t("contracts.scheduleTab") },
      { value: "pagos", label: t("contracts.paymentsTab") },
      { value: "documentos", label: t("contracts.documents") },
      { value: "notas", label: t("contracts.tabNotes") },
    ],
    [t]
  );

  const loadContract = useCallback(async (): Promise<Contract | null> => {
    try {
      const response = await mutateContract();
      if (!response) return null;
      return (response?.contract || response) as Contract;
    } catch {
      return null;
    }
  }, [mutateContract]);

  const refreshContract = useCallback(() => loadContract(), [loadContract]);

  const refreshAssignments = useCallback(async () => {
    try {
      await mutateAssignments();
    } catch {
      // The assignments query error state falls back to an empty history.
    }
  }, [mutateAssignments]);

  const lotEndpoint =
    lotRequested && contract?.project_id && contract?.lot_id
      ? `/api/v1/projects/${contract.project_id}/lots/${contract.lot_id}`
      : null;
  const {
    data: lotResponse,
    error: lotError,
    isLoading: lotQueryLoading,
    isValidating: lotValidating,
    mutate: mutateLot,
  } = useApiQuery(lotEndpoint, { schema: lotGetResponseSchema });
  const lotLoading = Boolean(lotEndpoint && (lotQueryLoading || lotValidating));
  const lotDetails = useMemo<LotDetails | null>(() => {
    if (!lotResponse) return null;
    if (lotResponse.lot) return lotResponse.lot;
    if (lotResponse.data) return lotResponse.data;
    if (typeof lotResponse.id === "number" && typeof lotResponse.name === "string") {
      return { ...lotResponse, id: lotResponse.id, name: lotResponse.name };
    }
    return null;
  }, [lotResponse]);

  useEffect(() => {
    if (!lotError) return;
    const err = lotError as ApiFailure;
    showToast(err?.message || t("contracts.lotLoadError"), "error");
  }, [lotError, showToast, t]);

  const schedule = useMemo(
    () =>
      [...(contract?.payment_schedule || [])].sort(
        (a, b) => new Date(a.due_date || 0).getTime() - new Date(b.due_date || 0).getTime()
      ),
    [contract]
  );

  const nextPayment = useMemo(
    () => schedule.find((item) => item.status !== "paid"),
    [schedule]
  );

  const pendingInstallments = useMemo(
    () =>
      schedule.filter(
        (item) =>
          item.status !== "paid" &&
          (item.number ||
            item.type === "installment" ||
            item.payment_type === "installment" ||
            /cuota/i.test(item.description || ""))
      ).length,
    [schedule]
  );

  type LedgerRow = Record<string, unknown> & LedgerEntry;

  const ledgerRows = useMemo(() => {
    let running = 0;
    return (contract?.ledger_entries || []).map((entry) => {
      running += Number(entry.amount || 0);
      return { ...entry, running_balance: running } as LedgerEntry & { running_balance: number };
    });
  }, [contract]);

  const ledgerTotals = useMemo(
    () =>
      ledgerRows.reduce(
        (acc, entry) => {
          const amount = Number(entry.amount || 0);
          if (amount < 0) acc.charges += Math.abs(amount);
          if (amount > 0) acc.payments += amount;
          acc.balance += amount;
          return acc;
        },
        { charges: 0, payments: 0, balance: 0 }
      ),
    [ledgerRows]
  );

  const ledgerColumns = useMemo<TableColumn<LedgerRow>[]>(
    () => [
      {
        key: "entry_date",
        header: t("paymentSchedule.date"),
        render: (row) => formatDate(row.entry_date),
      },
      {
        key: "description",
        header: t("contracts.description"),
        render: (row) => row.description || "—",
      },
      {
        key: "amount",
        header: t("paymentSchedule.amount"),
        align: "right",
        render: (row) => (
          <span className={Number(row.amount ?? 0) < 0 ? "text-danger" : "text-brand-strong"}>
            {money(row.amount)}
          </span>
        ),
      },
      {
        key: "running_balance",
        header: t("contracts.balance"),
        align: "right",
        render: (row) => (
          <span className="text-body text-ink-2">
            {money(Math.abs(Number(row.running_balance ?? 0)))}
          </span>
        ),
      },
    ],
    [t]
  );

  const handleSaveNote = async () => {
    if (!contract?.id || !contract?.project_id || !contract?.lot_id) return;
    setSavingNote(true);
    try {
      await contractsApi.updateNotes(
        contract.project_id,
        contract.lot_id,
        contract.id,
        noteDraft.trim()
      );
      await mutateContract(
        (current) => {
          if (!current) return current;
          const base = (current.contract || current) as Contract;
          return { ...current, contract: { ...base, note: noteDraft.trim() } };
        },
        { revalidate: false }
      );
      setEditingNote(false);
      showToast(t("contractNotes.notesUpdated"), "success");
    } catch (rawError) {
      const err = rawError as ApiFailure;
      showToast(`${t("contractNotes.updateError")}: ${err.message}`, "error");
    } finally {
      setSavingNote(false);
    }
  };

  const handleApprove = async (conditions?: Record<string, unknown>) => {
    if (actionLoading) return;
    if (!contract?.id) {
      showToast(t("contracts.approveError"), "error");
      return;
    }
    setActionLoading(true);
    try {
      await contractsApi.approve(
        contract.project_id!,
        contract.lot_id!,
        contract.id!,
        conditions
      );
      setSheetMode(null);
      showToast(t("contracts.approvedSuccess"), "success");
      await refreshContract();
    } catch (rawError) {
      const err = rawError as ApiFailure;
      const refreshed = await loadContract();
      if (String(refreshed?.status || "").toLowerCase() === "approved") {
        showToast(t("contracts.approvedSuccess"), "success");
        return;
      }
      const detail =
        err?.message && err.message !== "Something went wrong"
          ? ` ${err.message}`
          : "";
      setAdjustError(err?.message || t("contracts.approveError"));
      showToast(`${t("contracts.approveError")}${detail}`, "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (reason: string) => {
    if (actionLoading) return;
    if (!contract?.id) return;
    setActionLoading(true);
    try {
      await contractsApi.reject(
        contract.project_id!,
        contract.lot_id!,
        contract.id!,
        reason
      );
      showToast(t("contracts.rejectedSuccess"), "success");
      setRejectionOpen(false);
      await refreshContract();
    } catch (rawError) {
      const err = rawError as ApiFailure;
      showToast(err?.message || t("contracts.rejectError"), "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!contract?.id) return;
    try {
      const blob = await contractsApi.downloadPdf(contract.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `contrato-${contract.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (rawError) {
      const err = rawError as ApiFailure;
      showToast(err?.message || t("contracts.pdfError"), "error");
    }
  };

  const openLotDetails = useCallback(() => {
    if (!contract?.project_id || !contract?.lot_id) return;
    if (lotRequested) {
      void mutateLot();
    } else {
      setLotRequested(true);
    }
  }, [contract?.lot_id, contract?.project_id, lotRequested, mutateLot]);

  const handleSendReminder = async () => {
    if (!contract?.guid) return;
    try {
      await contractsApi.sendReminder(contract.guid);
      showToast(t("contracts.reminderSent"), "success");
    } catch (rawError) {
      const err = rawError as ApiFailure;
      showToast(err?.message || t("contracts.reminderError"), "error");
    }
  };

  const handleReassign = async (payload: ReassignDialogForm) => {
    if (!contract?.guid || reassigning) return;
    setReassigning(true);
    try {
      await contractsApi.reassign(contract.guid, payload);
      setReassignOpen(false);
      showToast(t("contracts.assignment.success"), "success");
      await refreshContract();
      await refreshAssignments();
    } catch (rawError) {
      const err = rawError as ApiFailure;
      showToast(err?.message || t("contracts.assignment.error"), "error");
    } finally {
      setReassigning(false);
    }
  };

  const handleCancelContract = async () => {
    if (actionLoading) return;
    if (!contract?.id || !contract?.project_id || !contract?.lot_id) return;
    const confirmed = await confirmDialog({
      title: t("contracts.cancelTitle", { id: contract.id }),
      description: t("contracts.cancelDescription"),
      confirmLabel: t("contracts.cancelContract"),
      cancelLabel: t("common.cancel"),
    });
    if (!confirmed) return;
    setActionLoading(true);
    try {
      await contractsApi.cancel(
        contract.project_id,
        contract.lot_id,
        contract.id,
        t("contracts.cancelNote")
      );
      showToast(t("contracts.cancelSuccess"), "success");
      await loadContract();
    } catch (rawError) {
      const err = rawError as ApiFailure;
      showToast(`${t("contracts.cancelError")} ${err.message}`, "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRepairSchedule = async () => {
    if (!contract?.id || !contract?.project_id || !contract?.lot_id) return;
    if (repairing) return;
    setRepairing(true);
    try {
      await contractsApi.repairSchedule(
        contract.project_id,
        contract.lot_id,
        contract.id
      );
      showToast(t("contracts.scheduleRepaired"), "success");
      await refreshContract();
    } catch (rawError) {
      const err = rawError as ApiFailure;
      showToast(err?.message || t("contracts.scheduleRepairError"), "error");
    } finally {
      setRepairing(false);
    }
  };

  if (loading) {
    return (
      <main className="page-shell min-h-screen w-full bg-canvas px-4 pb-8 sm:px-6 xl:px-[48px] xl:pb-[48px]">
        <div className="mx-auto w-full max-w-[1600px] space-y-4">
          <Skeleton rows={2} />
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
            <Skeleton rows={3} />
            <Skeleton rows={3} />
            <Skeleton rows={3} />
            <Skeleton rows={3} />
          </div>
        </div>
      </main>
    );
  }

  if (error === "not-found") {
    return (
      <main className="page-shell min-h-screen w-full bg-canvas px-4 pb-8 sm:px-6 xl:px-[48px] xl:pb-[48px]">
        <div className="mx-auto max-w-2xl">
          <EmptyState
            title={t("contracts.notFoundTitle")}
            description={t("contracts.notFoundDescription")}
            action={
              <Button onClick={() => navigate("/contracts")}>
                {t("contracts.backToContracts")}
              </Button>
            }
          />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="page-shell min-h-screen w-full bg-canvas px-4 pb-8 sm:px-6 xl:px-[48px] xl:pb-[48px]">
        <div className="mx-auto max-w-2xl">
          <ErrorState
            title={t("contracts.loadErrorTitle")}
            description={t("contracts.loadErrorDescription")}
            onRetry={() => loadContract()}
          />
        </div>
      </main>
    );
  }

  if (!contract) {
    return (
      <main className="page-shell min-h-screen w-full bg-canvas px-4 pb-8 sm:px-6 xl:px-[48px] xl:pb-[48px]">
        <div className="mx-auto max-w-2xl">
          <EmptyState
            title={t("contracts.notFoundTitle")}
            description={t("contracts.notFoundDescription")}
            action={
              <Button onClick={() => navigate("/contracts")}>
                {t("contracts.backToContracts")}
              </Button>
            }
          />
        </div>
      </main>
    );
  }

  const total = Number(contract.total_amount ?? contract.amount ?? 0);
  const paid = Number(contract.total_paid ?? 0);
  // The API exposes balance as paid - total: negative means an outstanding
  // debt, positive means the client overpaid (credit in their favor).
  const balance = Number(contract.balance ?? paid - total);
  const hasCredit = balance > 0;
  const rawNote = contract.note ?? contract.notes ?? "";
  const noteContent = typeof rawNote === "string" ? rawNote : "";
  const status = String(contract.status ?? "").toLowerCase();
  const isActiveContract = status === "approved" || status === "signed";
  const paidPercent =
    total > 0 ? Math.min(Math.max((paid / total) * 100, 0), 100) : 0;
  const isCancelled = status === "cancelled" || status === "canceled";
  const isClosed = status === "closed";
  const isAdmin = user?.role === "admin";
  const canManageContract = isAdminLike(user?.role);
  const canApprove =
    canManageContract && ["pending", "submitted", "rejected"].includes(status);
  const canReject =
    canManageContract && ["pending", "submitted"].includes(status);
  const canCancel =
    canManageContract &&
    ["pending", "submitted", "rejected", "approved", "signed"].includes(status);
  const canEditNote =
    canManageContract && Boolean(contract.project_id && contract.lot_id);
  const canAdjustConditions =
    isAdmin &&
    !adjustUnavailable &&
    ["approved", "signed"].includes(status);
  const hasLot = Boolean(contract.project_id && contract.lot_id);
  // The repair action only makes sense for approved contracts whose schedule
  // never got generated beyond the reservation payment.
  const hasPaymentsBeyondReservation = schedule.some((row) => {
    const type = String(row.payment_type || row.type || "").toLowerCase();
    return (
      (type && type !== "reservation") ||
      Boolean(row.installment_number) ||
      /cuota|installment/i.test(String(row.description || ""))
    );
  });
  const canRepairSchedule =
    canManageContract && status === "approved" && !hasPaymentsBeyondReservation;
  const lotStatus = String(contract.lot_status || "").toLowerCase();
  const lotArea = contract.lot_area ?? contract.lot_effective_area;
  const lotPrice = contract.lot_price ?? contract.lot_effective_price;
  const lotUnit = areaUnitLabel(contract.lot_measurement_unit);
  const lotDimensions =
    contract.lot_width && contract.lot_length
      ? `${contract.lot_width} × ${contract.lot_length} ${linearUnitLabel(
          contract.lot_measurement_unit
        )}`
      : "—";
  const lotStatusKey = lotStatus ? `status.${lotStatus}` : "";
  const lotStatusLabel = lotStatusKey
    ? t(lotStatusKey) === lotStatusKey
      ? lotStatus
      : t(lotStatusKey)
    : "—";
  const banner = BANNER_TONES[String(status)] ?? BANNER_TONES.closed!;
  const bannerTitle = isCancelled
    ? t("contracts.status.cancelled")
    : isClosed
      ? t("contracts.status.closed")
      : status === "approved"
        ? t("contracts.approvedWelcome")
        : status === "rejected"
          ? t("contracts.rejectedNotice")
          : t("contracts.pendingReview");

  const handleAdjustConditions = async (rawPayload: Record<string, unknown>) => {
    if (!contract?.guid || adjusting) return;
    setAdjusting(true);
    setAdjustError("");
    try {
      await contractsApi.updateContractConditions(contract.guid, rawPayload);
      showToast(t("contracts.adjustConditions.saved"), "success");
      setSheetMode(null);
      await refreshContract();
    } catch (rawError) {
      const err = rawError as ApiFailure;
      if (err?.status === 404 || err?.status === 405) {
        setAdjustUnavailable(true);
        setSheetMode(null);
        showToast(t("contracts.adjustConditions.unavailable"), "error");
      } else if (err?.code === "PAYMENTS_IN_REVIEW") {
        setAdjustError(t("contracts.adjustConditions.paymentsInReview"));
      } else {
        setAdjustError(
          err?.message || t("contracts.adjustConditions.error")
        );
      }
    } finally {
      setAdjusting(false);
    }
  };

  const openAdjustConditions = () => {
    setAdjustError("");
    setSheetMode("adjust");
  };

  const openApproval = () => {
    setAdjustError("");
    setSheetMode("approve");
  };

  const handleEditClient = () => {
    if (contract.applicant_user_id) {
      navigate(`/users/${contract.applicant_user_id}/edit`);
      return;
    }
    navigate("/users", {
      state: {
        selectedUserId: contract.applicant_identity,
        selectedUserName: contract.applicant_name,
        selectedUserPhone: contract.applicant_phone,
      },
    });
  };

  const handleViewPlan = () => {
    if (!contract.project_id) return;
    navigate(`/projects/${contract.project_id}?tab=media`);
  };

  type ActionItem =
    | { label: string; icon?: ReactNode; tone?: "danger"; onSelect?: () => unknown; separator?: undefined }
    | { separator: true };

  const actionItems: ActionItem[] = [];

  if (isAdmin) {
    actionItems.push({
      label: t("contracts.viewApplicant"),
      icon: <FontAwesomeIcon icon={faUser} className="w-3.5" />,
      onSelect: () =>
        navigate("/users", {
          state: {
            selectedUserId: contract.applicant_identity,
            selectedUserName: contract.applicant_name,
            selectedUserPhone: contract.applicant_phone,
          },
        }),
    });
  }

  if (contract.project_id && contract.lot_id) {
    actionItems.push({
      label: t("contracts.viewLot"),
      icon: <FontAwesomeIcon icon={faLocationDot} className="w-3.5" />,
      onSelect: openLotDetails,
    });
  }

  if (canAdjustConditions) {
    actionItems.push({
      label: t("contracts.adjustConditions.open"),
      icon: <FontAwesomeIcon icon={faPen} className="w-3.5" />,
      onSelect: openAdjustConditions,
    });
  }

  actionItems.push({
    label: t("contracts.downloadPdf"),
    icon: <FontAwesomeIcon icon={faDownload} className="w-3.5" />,
    onSelect: handleDownloadPdf,
  });

  if (isAdmin && !isCancelled && !isClosed) {
    actionItems.push({
      label: t("contracts.sendReminder"),
      icon: <FontAwesomeIcon icon={faBell} className="w-3.5" />,
      onSelect: handleSendReminder,
    });
  }

  if (canReject) {
    actionItems.push({ separator: true });
    actionItems.push({
      label: t("contracts.reject"),
      icon: <FontAwesomeIcon icon={faBan} className="w-3.5" />,
      tone: "danger",
      onSelect: () => setRejectionOpen(true),
    });
  }

  if (canCancel) {
    if (actionItems[actionItems.length - 1]?.separator !== true) {
      actionItems.push({ separator: true });
    }
    actionItems.push({
      label: t("contracts.cancelContract"),
      icon: <FontAwesomeIcon icon={faBan} className="w-3.5" />,
      tone: "danger",
      onSelect: handleCancelContract,
    });
  }

  const recentEntries = (contract.ledger_entries || []).slice(0, 4);
  const upcoming = schedule.filter((item) => item.status !== "paid").slice(0, 4);


  return (
    <main className="page-shell min-h-screen w-full bg-canvas px-4 pb-8 sm:px-6 xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto w-full max-w-[1600px] space-y-5">
        <div className="motion-fade-up flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              to="/contracts"
              className="inline-flex items-center gap-2 text-label font-semibold text-ink-3 hover:text-ink-2"
            >
              <FontAwesomeIcon icon={faArrowLeft} />
              {t("contracts.backToContracts")}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="text-page font-bold text-ink">
                {t("contracts.contractNumber", { id: contract.id })}
              </h1>
              <StatusChip status={status} t={t} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-ink-3">
              <span className="truncate">{contract.applicant_name || "—"}</span>
              {hasLot && (
                <>
                  <span aria-hidden="true">·</span>
                  <Link
                    to={`/projects/${contract.project_id}/lots`}
                    state={{
                      selectedLotId: contract.lot_id,
                      selectedLotName: contract.lot_name,
                      selectedLotAddress: contract.lot_address,
                    }}
                    onClick={(event) => {
                      event.preventDefault();
                      openLotDetails();
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-brand-strong hover:underline"
                  >
                    {t("contracts.viewLotShort")}
                    <FontAwesomeIcon
                      icon={faArrowUpRightFromSquare}
                      className="text-[10px]"
                    />
                  </Link>
                </>
              )}
            </div>
          </div>
          <div className="flex w-full max-w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            {canApprove && (
              <Button
                className="grow sm:grow-0"
                loading={actionLoading}
                disabled={actionLoading}
                onClick={openApproval}
              >
                <FontAwesomeIcon icon={faCheckCircle} />
                {t("contracts.approve")}
              </Button>
            )}
            {actionItems.length > 0 && (
              <Menu
                label={t("common.actions")}
                icon={<FontAwesomeIcon icon={faEllipsisVertical} />}
                items={actionItems}
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
          <KpiCard
            label={t("contracts.totalValue")}
            value={money(total)}
            caption={`${contract.payment_term || 0} ${t("contracts.months").toLowerCase()}`}
            index={0}
          />
          <KpiCard
            label={t("contracts.paid")}
            value={money(paid)}
            valueClassName="text-brand-strong"
            caption={`${total ? Math.round((paid / total) * 100) : 0}% ${t("contracts.ofTotal")}`}
            index={1}
          />
          <KpiCard
            label={hasCredit ? t("contracts.balanceInFavor") : t("contracts.balance")}
            value={money(Math.abs(balance))}
            caption={
              hasCredit
                ? t("contracts.balanceInFavor")
                : t("contracts.installmentsRemaining", { count: pendingInstallments })
            }
            index={2}
          />
          <KpiCard
            label={t("contracts.nextPayment")}
            value={nextPayment ? formatDate(nextPayment.due_date) : "—"}
            valueClassName={nextPayment ? "text-warning" : "text-ink"}
            caption={
              nextPayment
                ? `${money(nextPayment.amount)}${nextPayment.installment_number ? ` · ${t("contracts.installmentOf", { current: nextPayment.installment_number, total: contract.payment_term || schedule.length })}` : ""}`
                : t("contracts.noNextPayment")
            }
            index={3}
          />
        </div>

        <Tabs
          items={tabs}
          value={tab}
          onChange={setTab}
          className="motion-fade-up [animation-delay:225ms]"
        />

        {tab === "resumen" && (
          <div className="motion-fade-up grid gap-4 [animation-delay:60ms] xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-3.5">
              <div className={`rounded-card border p-4 ${banner.wrap}`}>
                <div className="flex items-start gap-3">
                  <FontAwesomeIcon
                    icon={
                      status === "approved"
                        ? faCheckCircle
                        : status === "rejected" || isCancelled
                          ? faExclamationTriangle
                          : faReceipt
                    }
                    className={`mt-0.5 ${banner.icon}`}
                  />
                  <div>
                    <p className={`text-body-lg font-bold ${banner.title}`}>
                      {bannerTitle}
                    </p>
                    <p className="mt-1 text-label text-ink-2">
                      {nextPayment
                        ? `${t("contracts.nextPayment")}: ${formatDate(nextPayment.due_date)} · ${money(nextPayment.amount)}`
                        : t("contracts.noNextPayment")}
                    </p>
                  </div>
                </div>
                {isActiveContract && (
                  <div className="mt-3">
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-line"
                      role="img"
                      aria-label={t("contracts.paidProgress", {
                        percent: Math.round(paidPercent),
                        paid: money(paid),
                        total: money(total),
                      })}
                    >
                      <div
                        className="h-full rounded-full bg-brand transition-[width] duration-300 motion-reduce:transition-none"
                        style={{ width: `${paidPercent}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-micro font-medium text-ink-3">
                      {t("contracts.paidProgress", {
                        percent: Math.round(paidPercent),
                        paid: money(paid),
                        total: money(total),
                      })}
                    </p>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/60 pt-3 text-micro text-ink-3">
                  {!isActiveContract && (
                    <span>
                      {t("contracts.paid")}: {money(paid)}
                    </span>
                  )}
                  <span>
                    {contract.payment_term || 0} {t("contracts.months").toLowerCase()}
                  </span>
                  {contract.created_at && (
                    <span>
                      {t("contracts.created")}: {formatDate(contract.created_at)}
                    </span>
                  )}
                </div>
              </div>

              <Card
                title={t("contracts.upcomingPayments")}
                action={
                  <button
                    type="button"
                    onClick={() => setTab("cronograma")}
                    className="text-label font-semibold text-brand-strong hover:underline"
                  >
                    {t("contracts.viewSchedule")}
                  </button>
                }
                bodyClassName="px-5 pb-2 pt-3"
              >
                {upcoming.length === 0 ? (
                  <p className="py-4 text-body text-ink-3">{t("contracts.noScheduleDescription")}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {upcoming.map((row) => (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-body font-semibold text-ink">
                            {row.description || t("contracts.installment")}
                          </p>
                          <p className="text-label text-ink-3">{formatDate(row.due_date)}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-body font-semibold text-ink">
                            {money(row.amount)}
                          </span>
                          <StatusChip status={row.status} t={t} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <div className="grid gap-3.5 lg:grid-cols-2">
                <LotOverviewCard
                  contract={contract}
                  lotStatusLabel={lotStatusLabel}
                  lotStatusTone={LOT_TONES[lotStatus] || "neutral"}
                  lotArea={lotArea as number | string | null | undefined}
                  lotUnit={lotUnit}
                  lotDimensions={lotDimensions}
                  lotPrice={lotPrice as number | string | null | undefined}
                  actionLoading={lotLoading}
                  onViewLot={openLotDetails}
                  onViewPlan={handleViewPlan}
                />

                <AssignmentCard
                  contract={contract}
                  history={assignments}
                  loading={assignmentsLoading}
                  isAdmin={isAdmin}
                  onReassign={() => setReassignOpen(true)}
                />
              </div>
            </div>

            <div className="space-y-3.5">
              <ClientCard
                contract={contract}
                canEdit={isAdmin}
                onEdit={handleEditClient}
              />

              <CreditScoreCard creditScore={contract.applicant_credit_score} />

              <ConditionsCard
                contract={contract}
                canEdit={canAdjustConditions}
                onAdjust={openAdjustConditions}
              />

              <Card
                title={t("contracts.recentActivity")}
                action={
                  <button
                    type="button"
                    onClick={() => setTab("pagos")}
                    className="text-label font-semibold text-brand-strong hover:underline"
                  >
                    {t("common.viewAll")}
                  </button>
                }
                bodyClassName="px-5 pb-2 pt-3"
              >
                {recentEntries.length === 0 ? (
                  <p className="py-4 text-body text-ink-3">{t("contracts.activityEmpty")}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {recentEntries.map((row) => (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-label font-semibold text-ink-2">
                            {row.description || "—"}
                          </p>
                          <p className="text-micro text-ink-3">{formatDate(row.entry_date)}</p>
                        </div>
                        <span
                          className={`text-label font-semibold ${
                            Number(row.amount ?? 0) < 0 ? "text-danger" : "text-brand-strong"
                          }`}
                        >
                          {money(Math.abs(Number(row.amount || 0)))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )}

        {tab === "cronograma" && (
          <section
            id="contract-payment-schedule"
            className="motion-fade-up [animation-delay:60ms]"
          >
            {canRepairSchedule && (
              <Card bodyClassName="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-body font-bold text-ink">
                    {t("contracts.scheduleRepairTitle")}
                  </p>
                  <p className="mt-0.5 text-label text-ink-3">
                    {t("contracts.scheduleRepairDescription")}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  onClick={handleRepairSchedule}
                  loading={repairing}
                  disabled={repairing}
                >
                  <FontAwesomeIcon icon={faArrowsRotate} />
                  {t("contracts.repairSchedule")}
                </Button>
              </Card>
            )}
            <PaymentSchedulePanel
              contract={contract}
              onChanged={refreshContract}
              title={t("contracts.paymentSchedule")}
              subtitle={t("contracts.installmentsRemaining", {
                count: pendingInstallments,
              })}
            />
          </section>
        )}

        {tab === "pagos" && (
          <div className="motion-fade-up grid gap-3.5 [animation-delay:60ms] xl:grid-cols-[minmax(0,1fr)_340px]">
          <Card title={t("contracts.ledgerEntries")} bodyClassName="p-4 pt-3">
            <Table
              columns={ledgerColumns}
              rows={ledgerRows}
              sort={{ field: "", direction: "asc" }}
              onSortChange={() => {}}
              getRowKey={(row) => row.id ?? ""}
              empty={
                <EmptyState
                  title={t("contracts.noLedgerTitle")}
                  description={t("contracts.noLedgerDescription")}
                />
              }
              mobileCard={(row) => (
                <div className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-3">
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-ink">
                      {row.description}
                    </p>
                    <p className="text-micro text-ink-3">{formatDate(row.entry_date)}</p>
                  </div>
                  <p className="text-body font-semibold text-ink">{money(row.amount)}</p>
                </div>
              )}
            />
          </Card>
          <div className="space-y-3.5">
            <Card title={t("contracts.accountSummary")} bodyClassName="px-5 pb-5 pt-3">
              <dl className="space-y-2 text-body">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">{t("contracts.totalCharges")}</dt>
                  <dd className="font-semibold text-danger">{money(ledgerTotals.charges)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">{t("contracts.totalPayments")}</dt>
                  <dd className="font-semibold text-brand-strong">{money(ledgerTotals.payments)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-line pt-2">
                  <dt className="font-semibold text-ink">{t("contracts.balance")}</dt>
                  <dd className="font-bold text-ink">{money(Math.abs(ledgerTotals.balance))}</dd>
                </div>
              </dl>
            </Card>
            <Card title={t("contracts.notes")} bodyClassName="px-5 pb-5 pt-3">
              <p className="line-clamp-6 text-body text-ink-2">
                {noteContent ? stripHtmlTags(noteContent) : t("contracts.noNotes")}
              </p>
            </Card>
          </div>
          </div>
        )}

        {tab === "documentos" && (
          <div className="motion-fade-up space-y-3.5 [animation-delay:60ms]">
            <DocumentsTab contract={contract} />
            <Card title={t("contracts.receipts")} bodyClassName="px-5 pb-5 pt-3">
              <ul className="space-y-2">
                {(contract.payment_schedule || [])
                  .filter((row) => row.has_receipt)
                  .map((row) => (
                    <li
                      key={row.id}
                      className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-3 py-2 text-body"
                    >
                      <span className="text-ink-2">
                        {t("paymentSchedule.paid")} · {row.description}
                      </span>
                      <span className="text-micro text-ink-3">
                        {formatDate(row.paid_at || row.due_date)}
                      </span>
                    </li>
                  ))}
                {!(contract.payment_schedule || []).some((row) => row.has_receipt) && (
                  <li className="text-body text-ink-3">{t("contracts.noReceipts")}</li>
                )}
              </ul>
            </Card>
          </div>
        )}

        {tab === "notas" && (
          <Card
            title={t("contracts.notes")}
            bodyClassName="px-5 pb-5 pt-3"
            className="motion-fade-up [animation-delay:60ms]"
          >
            {editingNote ? (
              <div className="space-y-3">
                <textarea
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  rows={8}
                  placeholder={t("contracts.notesPlaceholder")}
                  className="w-full rounded-control border border-line bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand-strong"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditingNote(false);
                      setNoteDraft("");
                    }}
                    disabled={savingNote}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    onClick={handleSaveNote}
                    loading={savingNote}
                    disabled={noteDraft.trim() === noteContent}
                  >
                    {t("contractNotes.save")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {noteContent ? (
                  isHtml(noteContent) ? (
                    <div
                      className="space-y-2 text-body text-ink-2"
                      dangerouslySetInnerHTML={{
                        __html: sanitizeHtml(noteContent),
                      }}
                    />
                  ) : (
                    <p className="whitespace-pre-wrap text-body text-ink-2">
                      {noteContent}
                    </p>
                  )
                ) : (
                  <p className="text-body text-ink-3">{t("contracts.noNotes")}</p>
                )}
                {canEditNote && (
                  <div className="flex justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setNoteDraft(noteContent);
                        setEditingNote(true);
                      }}
                    >
                      {t("contractNotes.edit")}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}
      </div>

      <RejectionModal
        isOpen={rejectionOpen}
        onClose={() => setRejectionOpen(false)}
        onSubmit={handleReject}
        loading={actionLoading}
      />

      <ReassignDialog
        open={reassignOpen}
        contract={contract}
        onClose={() => setReassignOpen(false)}
        onSubmit={handleReassign}
        loading={reassigning}
      />

      <AdjustConditionsSheet
        open={Boolean(sheetMode)}
        contract={contract}
        mode={sheetMode || "adjust"}
        loading={adjusting || actionLoading}
        submitError={adjustError}
        minPercent={downPaymentMinPercent}
        defaultPercent={downPaymentDefaultPercent}
        maxPercent={downPaymentMaxPercent}
        reservationMinPercent={reservationMinPercent}
        paymentTermMin={paymentTermMin}
        paymentTermMax={paymentTermMax}
        onClose={() => setSheetMode(null)}
        onSubmit={
          sheetMode === "approve" ? handleApprove : handleAdjustConditions
        }
      />

      {lotDetails && (
        <LotDetailsModal
          lot={lotDetails}
          projectId={contract?.project_id}
          onClose={() => setLotRequested(false)}
          isAdmin={isAdmin}
        />
      )}
    </main>
  );
}

export default ContractDetail;

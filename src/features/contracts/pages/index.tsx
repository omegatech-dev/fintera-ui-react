import { useState, useContext, useMemo, useCallback, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faEllipsisVertical,
  faMagnifyingGlass,
  faSync,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";

import { useLocale } from "../../../contexts/LocaleContext";
import AuthContext from "../../../contexts/AuthContext";
import { useToast } from "../../../contexts/ToastContext";
import {
  DEFAULT_GENERAL_SETTINGS,
  resolveSettingsNumber,
  useGeneralSettings,
} from "../../../contexts/generalSettings";
import useDebounce from "@/hooks/useDebounce";
import { confirmDialog } from "@/shared/ui/ConfirmProvider";
import { contractsApi } from "../api";
import {
  contractListSchema,
  contractStatsSchema,
} from "../schemas";
import type { ApiFailure, Contract, LocalizedText } from "../types";
type SellerRow = Record<string, unknown>;

/** Shape of the row action menu entries (`src/shared/ui/Menu`). */
type RowMenuEntry =
  | { label: string; tone?: "danger"; onSelect?: () => void; separator?: undefined }
  | { separator: true };
import { isAdminLike } from "@/shared/auth/roles";
import { useApiQuery } from "@/shared/query/useApiQuery";
import { sellersResponseSchema } from "@/features/seller/schemas";
import {
  normalizeSellerList,
  sellerName,
} from "@/features/seller/utils/assignment";
import { useFinancingBanks } from "@/features/banks/hooks/useFinancingBanks";
import { formatStatus } from "../../../shared/utils/formatStatus";
import { formatDate } from "../../../shared/utils/formatters";
import ContractStats from "../components/ContractStats";
import ContractMobileCard from "../components/ContractItem/ContractMobileCard";
import PaymentScheduleModal from "../components/PaymentScheduleModal";
import RejectionModal from "../components/RejectionModal";
import AdjustConditionsSheet from "../components/AdjustConditionsSheet";
import type { TableColumn } from "@/shared/ui/Table";
import type { FormEvent } from "react";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import EmptyState from "@/shared/ui/EmptyState";
import ErrorState from "@/shared/ui/ErrorState";
import Menu from "@/shared/ui/Menu";
import Pagination from "@/shared/ui/Pagination";
import Select from "@/shared/ui/Select";
import Skeleton from "@/shared/ui/Skeleton";
import Table from "@/shared/ui/Table";

const translateFinancingType = (type: unknown, t: LocalizedText): string => {
  switch (String(type ?? "").toLowerCase()) {
    case "direct":
      return t("contracts.financingTypes.direct") || "Directo";
    case "cash":
      return t("contracts.financingTypes.cash") || "Contado";
    case "bank":
      return t("contracts.financingTypes.bank") || "Bancario";
    default:
      return "—";
  }
};

const money = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  return `L ${Number(value || 0).toLocaleString("es-HN", {
    maximumFractionDigits: 0,
  })}`;
};

const formatPaymentDate = (value: unknown): string => {
  if (!value) return "—";
  const raw = String(value);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "—";
  const dateOnly =
    /^\d{4}-\d{2}-\d{2}$/.test(raw) ||
    (date.getUTCHours() === 0 &&
      date.getUTCMinutes() === 0 &&
      date.getUTCSeconds() === 0);
  if (!dateOnly) return formatDate(value as string | number | Date);
  return date.toLocaleDateString("es-HN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const STATUS_TONES: Record<string, "success" | "info" | "danger" | "warning"> = {
  approved: "success",
  closed: "info",
  rejected: "danger",
  pending: "warning",
  submitted: "info",
  cancelled: "danger",
  canceled: "danger",
};

const PER_PAGE = 12;

const FINANCING_TYPES = ["direct", "bank", "cash"];

const financingTypeFromUrl = (value: string): string =>
  FINANCING_TYPES.includes(value) ? value : "";

function ContractsPage() {
  const { user } = useContext(AuthContext);
  const { t } = useLocale();
  const { showToast } = useToast();
  const { settings: generalSettings } = useGeneralSettings();
  const navigate = useNavigate();
  const userRole = user?.role;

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

  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ field: string; direction: "asc" | "desc" }>({
    field: "contracts.created_at",
    direction: "desc",
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showDateFilters, setShowDateFilters] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  // The seller filter lives in the URL so it is shareable and so the client
  // portfolio page can deep link into one seller's contracts.
  const [sellerFilter, setSellerFilter] = useState(
    () => searchParams.get("seller_id") || ""
  );
  // Financing filters follow the same deep-link contract. The bank only makes
  // sense for bank financing, so it is cleared when another type is picked.
  const [financingTypeFilter, setFinancingTypeFilter] = useState(
    () => financingTypeFromUrl(searchParams.get("financing_type") || "")
  );
  const [bankId, setBankId] = useState(
    () => searchParams.get("bank_id") || ""
  );
  const { banks: financingBanks } = useFinancingBanks({ activeOnly: true });
  const selectedBank = financingBanks.find(
    (bank) => String(bank.id) === String(bankId)
  );

  const { data: sellersData } = useApiQuery("/api/v1/sellers", {
    schema: sellersResponseSchema,
    enabled: userRole === "admin",
  });
  const sellers = useMemo<SellerRow[]>(
    () =>
      userRole === "admin"
        ? (normalizeSellerList(sellersData) as SellerRow[])
        : [],
    [sellersData, userRole]
  );

  const activeSeller = sellers.find(
    (seller) => String(seller.id) === String(sellerFilter)
  );

  // Keep the filters aligned when the URL changes from outside (back/forward).
  useEffect(() => {
    const sellerFromUrl = searchParams.get("seller_id") || "";
    setSellerFilter((current) => (current === sellerFromUrl ? current : sellerFromUrl));
    const typeFromUrl = financingTypeFromUrl(searchParams.get("financing_type") || "");
    setFinancingTypeFilter((current) => (current === typeFromUrl ? current : typeFromUrl));
    const bankFromUrl =
      typeFromUrl === "bank" ? searchParams.get("bank_id") || "" : "";
    setBankId((current) => (current === bankFromUrl ? current : bankFromUrl));
  }, [searchParams]);

  // Deep links saved before the registry filter may carry `bank_name`; map it
  // to the matching registry id once the catalog is available.
  useEffect(() => {
    if (bankId || !financingBanks.length) return;
    const legacyName = searchParams.get("bank_name");
    if (!legacyName) return;
    const match = financingBanks.find((bank) =>
      bank.name.toLowerCase().includes(legacyName.trim().toLowerCase())
    );
    if (match) setBankId(String(match.id));
  }, [bankId, financingBanks, searchParams]);

  const handleSellerChange = useCallback(
    (value: string) => {
      setSellerFilter(value);
      setPage(1);
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set("seller_id", value);
          else next.delete("seller_id");
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleFinancingTypeChange = useCallback(
    (value: string) => {
      setFinancingTypeFilter(value);
      setPage(1);
      if (value !== "bank") setBankId("");
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set("financing_type", value);
          else next.delete("financing_type");
          if (value !== "bank") {
            next.delete("bank_id");
            next.delete("bank_name");
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleBankChange = useCallback(
    (value: string) => {
      setBankId(value);
      setPage(1);
      const bank = financingBanks.find(
        (item) => String(item.id) === String(value)
      );
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set("bank_id", value);
          else next.delete("bank_id");
          if (bank) next.set("bank_name", bank.name);
          else next.delete("bank_name");
          return next;
        },
        { replace: true }
      );
    },
    [financingBanks, setSearchParams]
  );

  interface StatsState {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    cancelled: number;
    active: number;
    pending_balance: number | null;
    overdue: number;
    overdue_count: number;
    [key: string]: unknown;
  }

  const [scheduleContract, setScheduleContract] = useState<Contract | null>(null);
  const [rejectionContract, setRejectionContract] = useState<Contract | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [approvingId, setApprovingId] = useState<Contract["id"] | null>(null);
  const [approvalContract, setApprovalContract] = useState<Contract | null>(null);
  const [approvalError, setApprovalError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const filters = useMemo<Record<string, string>>(() => {
    const obj: Record<string, string> = {};
    // The contract number renders as "#125"; the "#" is display formatting,
    // not part of the guid or the searchable id.
    const trimmedTerm = searchTerm.trim().replace(/^#/, "");
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (trimmedTerm) {
      if (uuidRegex.test(trimmedTerm)) {
        obj.guid = trimmedTerm;
      } else {
        obj.search_term = trimmedTerm;
      }
    }
    if (statusFilter) obj.status = statusFilter;
    if (startDate) obj.start_date = startDate;
    if (endDate) obj.end_date = endDate;
    if (financingTypeFilter) obj.financing_type = financingTypeFilter;
    // The registry bank narrows bank financing. `bank_id` is the source of
    // truth; `bank_name` keeps older API builds (which only matched the stored
    // label) working without changing the selected bank.
    if (financingTypeFilter === "bank" && bankId) {
      obj.bank_id = bankId;
      if (selectedBank) obj.bank_name = selectedBank.name;
    }
    // Admin only: the API ignores seller_id for sellers, who already see their
    // own scope, so sending it here never widens anyone's view.
    if (userRole === "admin" && sellerFilter) obj.seller_id = sellerFilter;
    return obj;
  }, [
    searchTerm,
    statusFilter,
    startDate,
    endDate,
    financingTypeFilter,
    bankId,
    selectedBank,
    sellerFilter,
    userRole,
  ]);

  const statsParams = useMemo<Record<string, string>>(() => {
    const params: Record<string, string> = {};
    if (userRole === "admin" && sellerFilter) params.seller_id = sellerFilter;
    // The KPI row follows the financing type; the bank name only narrows the
    // table.
    if (financingTypeFilter) params.financing_type = financingTypeFilter;
    return params;
  }, [financingTypeFilter, sellerFilter, userRole]);

  const { data: statsData, mutate: mutateStats } = useApiQuery(
    "/api/v1/contracts/stats",
    { params: statsParams, schema: contractStatsSchema }
  );

  const stats: StatsState = useMemo(() => {
    if (!statsData) {
      return {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        cancelled: 0,
        active: 0,
        pending_balance: null,
        overdue: 0,
        overdue_count: 0,
      };
    }
    const bag = (statsData.stats ?? statsData) as Record<string, unknown>;
    return {
      total: Number(bag.total),
      pending: Number(bag.pending),
      approved: Number(bag.approved),
      rejected: Number(bag.rejected),
      cancelled: Number(bag.cancelled),
      active: Number(bag.active),
      pending_balance:
        bag.pending_balance === null || bag.pending_balance === undefined
          ? null
          : Number(bag.pending_balance),
      overdue: Number(bag.overdue),
      overdue_count: Number(bag.overdue_count),
    };
  }, [statsData]);


  const listParams = useMemo(
    () => ({
      ...filters,
      page,
      per_page: PER_PAGE,
      sort: `${sort.field}-${sort.direction}`,
    }),
    [filters, page, sort]
  );

  const {
    data: contractsData,
    error: contractsError,
    isLoading: loading,
    mutate: mutateContracts,
  } = useApiQuery("/api/v1/contracts", {
    params: listParams,
    schema: contractListSchema,
  });

  const contracts: Contract[] = useMemo(
    () => contractsData?.contracts || [],
    [contractsData]
  );
  const pagination = (contractsData?.pagination ?? {}) as Record<string, unknown>;
  const totalPages = Math.max(
    1,
    Number.parseInt(
      String(pagination.total_pages || pagination.pages || 1),
      10
    )
  );
  const total = Number.parseInt(
    String(pagination.total ?? pagination.count ?? 0),
    10
  );
  const error = contractsError
    ? contractsError.message || String(contractsError)
    : null;

  const refreshContracts = useCallback(() => {
    void mutateContracts();
    void mutateStats();
  }, [mutateContracts, mutateStats]);

  const handleSearchSubmit = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearchTerm(searchDraft);
    setPage(1);
  }, [searchDraft]);

  const debouncedSearch = useDebounce(searchDraft, 400);

  useEffect(() => {
    setSearchTerm(debouncedSearch);
    setPage(1);
  }, [debouncedSearch]);

  const handleStatusChange = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handleSortChange = useCallback((field: string) => {
    setSort((prev) => ({
      field,
      direction:
        prev.field === field && prev.direction === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  }, []);

  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const openApproval = useCallback(
    async (contract: Contract) => {
      if (!contract?.id) {
        showToast(t("contracts.approveError"), "error");
        return;
      }
      setApprovalError("");
      if (!contract.guid) {
        setApprovalContract(contract);
        return;
      }
      try {
        // Freshness read before opening the approval sheet; a one-off action,
        // not cached screen state.
        const response = await contractsApi.getByGuid(contract.guid);
        setApprovalContract((response?.contract || response || contract) as Contract);
      } catch {
        setApprovalContract(contract);
      }
    },
    [showToast, t]
  );

  const submitApproval = useCallback(
    async (payload: Record<string, unknown>) => {
      if (!approvalContract?.id) return;
      setApprovingId(approvalContract.id);
      setApprovalError("");
      try {
        await contractsApi.approve(
          approvalContract.project_id!,
          approvalContract.lot_id!,
          approvalContract.id!,
          payload
        );
        showToast(t("contracts.approvedSuccess"), "success");
        setApprovalContract(null);
        refreshContracts();
      } catch (rawError) {
        setApprovalError((rawError as ApiFailure)?.message || t("contracts.approveError"));
      } finally {
        setApprovingId(null);
      }
    },
    [approvalContract, refreshContracts, showToast, t]
  );

  const handleReject = useCallback(
    async (reason: string) => {
      const contract = rejectionContract;
      if (!contract?.id) return;
      setActionLoading(true);
      try {
        await contractsApi.reject(contract.project_id!, contract.lot_id!, contract.id!, reason);
        showToast(t("contracts.rejectedSuccess"), "success");
        setRejectionContract(null);
        refreshContracts();
      } catch (rawError) {
        showToast(`Error: ${(rawError as ApiFailure)?.message}`, "error");
      } finally {
        setActionLoading(false);
      }
    },
    [rejectionContract, refreshContracts, showToast, t]
  );

  const handleDeleteContract = useCallback(
    async (contract: Contract) => {
      if (!contract?.id) return;
      const confirmed = await confirmDialog({
        title: t("contractDetailsModal.deleteConfirm"),
        confirmLabel: t("common.delete") || "Eliminar",
      });
      if (!confirmed) return;
      setDeleteLoading(true);
      try {
        const data = (await contractsApi.delete(
          contract.project_id!,
          contract.lot_id!,
          contract.id!
        )) as { message?: string };
        showToast(data.message || t("contractDetailsModal.deletedSuccess"), "success");
        refreshContracts();
      } catch (rawError) {
        showToast((rawError as ApiFailure)?.message ?? t("common.error"), "error");
      } finally {
        setDeleteLoading(false);
      }
    },
    [refreshContracts, showToast, t]
  );

  const statusChips = useMemo(
    () => [
      { value: "", label: t("common.all"), count: stats.total },
      { value: "approved", label: t("contracts.status.approved"), count: stats.approved },
      { value: "pending", label: t("contracts.status.pending"), count: stats.pending },
      { value: "cancelled", label: t("contracts.status.cancelled"), count: stats.cancelled },
      { value: "rejected", label: t("contracts.status.rejected"), count: stats.rejected },
    ],
    [stats, t]
  );

  const hasNextPaymentColumn = useMemo(
    () =>
      contracts.some(
        (contract) =>
          contract.next_payment ||
          contract.next_payment_amount ||
          contract.next_payment_date ||
          contract.next_due_date
      ),
    [contracts]
  );

  const columns = useMemo<TableColumn<Contract>[]>(() => {
    const base: TableColumn<Contract>[] = [
      {
        key: "id",
        header: t("contracts.contractId"),
        sortable: true,
        render: (contract) => (
          <span className="font-bold text-ink">#{contract.id}</span>
        ),
      },
      {
        key: "applicant_user_id",
        header: t("contracts.client"),
        sortable: true,
        render: (contract) => (
          <div className="min-w-0">
            <span className="block truncate text-body font-semibold text-ink">
              {contract.applicant_name || "—"}
            </span>
            <span className="block truncate text-micro text-ink-3">
              {contract.applicant_identity || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "lot_id",
        header: t("contracts.lotProject"),
        sortable: true,
        render: (contract) => (
          <div className="min-w-0">
            <span className="block truncate text-body text-ink-2">
              {contract.lot_name || "—"}
            </span>
            <span className="block truncate text-micro text-ink-3">
              {contract.project_name || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "financing_type",
        header: t("contracts.type"),
        sortable: true,
        render: (contract) => (
          <span className="text-body text-ink-2">
            {translateFinancingType(contract.financing_type, t)}
          </span>
        ),
      },
      {
        key: "bank_name",
        header: t("contracts.bank"),
        render: (contract) => (
          <span className="text-body text-ink-2">
            {contract.bank_name || "—"}
          </span>
        ),
      },
      {
        key: "balance",
        header: t("contracts.balance"),
        align: "right",
        render: (contract) => (
          <span className="text-body font-semibold text-ink">
            {money(Math.abs(Number(contract.balance || 0)))}
          </span>
        ),
      },
      {
        key: "status",
        header: t("common.status"),
        sortable: true,
        render: (contract) => (
          <Chip tone={STATUS_TONES[String(contract.status ?? "").toLowerCase()] || "neutral"}>
            {formatStatus(String(contract.status ?? "").toLowerCase(), t)}
          </Chip>
        ),
      },
    ];

    if (hasNextPaymentColumn) {
      base.push({
        key: "next_payment_date",
        header: t("contracts.nextPayment"),
        align: "right",
        render: (contract) => {
          const payment =
            contract.next_payment ||
            (contract.next_payment_amount
              ? {
                  amount: contract.next_payment_amount as number | string,
                  due_date: contract.next_payment_date,
                }
              : null);
          if (!payment) {
            return <span className="text-body text-ink-3">—</span>;
          }
          return (
            <div className="text-right">
              <p className="text-body font-semibold tabular-nums text-ink">
                {money(payment.amount)}
              </p>
              <p className="text-micro text-ink-3">
                {formatPaymentDate(payment.due_date)}
              </p>
            </div>
          );
        },
      });
    } else {
      base.push({
        key: "contracts.created_at",
        header: t("contracts.created"),
        sortable: true,
        render: (contract) => (
          <span className="text-body text-ink-2">{formatDate(contract.created_at)}</span>
        ),
      });
    }

    base.push({
      key: "actions",
      header: "",
      align: "right",
      render: (contract) => {
        const contractStatus = String(contract.status ?? "").toLowerCase();
        const items: RowMenuEntry[] = [
          {
            label: t("common.view"),
            onSelect: () => navigate(`/contracts/${contract.guid}`),
          },
        ];

        if (userRole !== "seller" && ["approved", "closed"].includes(contractStatus)) {
          items.push({
            label: t("contracts.paymentSchedule"),
            onSelect: () => setScheduleContract(contract),
          });
        }
        if (isAdminLike(userRole) && ["pending", "submitted"].includes(contractStatus)) {
          items.push({ separator: true });
          items.push({
            label: t("contracts.reject"),
            onSelect: () => setRejectionContract(contract),
          });
        }
        if (userRole === "admin" && contractStatus === "rejected") {
          items.push({ separator: true });
          items.push({
            label: t("common.delete") || "Eliminar",
            tone: "danger",
            onSelect: () => handleDeleteContract(contract),
          });
        }

        const canApprove =
          isAdminLike(userRole) &&
          ["pending", "submitted", "rejected"].includes(contractStatus);

        return (
          <div
            role="presentation"
            className="flex items-center justify-end gap-1.5"
            onClick={(event) => event.stopPropagation()}
          >
            {canApprove && (
              <Button
                size="sm"
                loading={approvingId === contract.id}
                disabled={approvingId === contract.id}
                onClick={() => openApproval(contract)}
              >
                {t("contracts.approve")}
              </Button>
            )}
            <Menu
              label={t("common.actions")}
              icon={<FontAwesomeIcon icon={faEllipsisVertical} />}
              items={items}
            />
          </div>
        );
      },
    });

    return base;
  }, [
    approvingId,
    openApproval,
    handleDeleteContract,
    hasNextPaymentColumn,
    navigate,
    t,
    userRole,
  ]);

  return (
    <main className="page-shell min-h-screen w-full bg-canvas px-4 pb-8 sm:px-6 xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto max-w-[1600px] space-y-5">
        <div className="motion-fade-up flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-page font-bold text-ink">
              {t("contracts.title") || "Contratos"}
            </h1>
            <p className="text-body text-ink-3">
              {t("contracts.summaryLine", {
                total: stats.total,
                approved: stats.approved,
                pending: stats.pending,
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={refreshContracts}>
              <FontAwesomeIcon icon={faSync} className="mr-2" />
              {t("common.refresh") || "Actualizar"}
            </Button>
          </div>
        </div>

        <div id="contract-stats" className="motion-fade-up [animation-delay:45ms]">
          <ContractStats stats={stats} />
        </div>

        <div className="motion-fade-up flex flex-col gap-3 [animation-delay:90ms] xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-10 w-full items-center gap-2 rounded-control border border-line bg-surface px-3 sm:w-[300px]"
            >
              <FontAwesomeIcon icon={faMagnifyingGlass} className="text-ink-3" />
              <input
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder={t("contracts.searchPlaceholder")}
                className="w-full bg-transparent text-label text-ink outline-none placeholder:text-ink-3"
                aria-label={t("contracts.searchPlaceholder")}
              />
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              {statusChips.map((chip) => {
                const selected = statusFilter === chip.value;
                return (
                  <button
                    key={chip.value || "all"}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleStatusChange(chip.value)}
                    className={`h-[30px] rounded-chip px-3 text-label font-semibold transition-colors ${
                      selected
                        ? "bg-brand-soft text-brand-strong"
                        : "border border-line bg-surface text-ink-2 hover:text-ink"
                    }`}
                  >
                    {chip.label} <span className="opacity-70">{chip.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {userRole === "admin" && sellerFilter && (
              <span className="inline-flex h-8 max-w-full items-center gap-1 rounded-chip bg-brand-soft pl-3 text-label font-semibold text-brand-strong">
                <span className="truncate">
                  {t("contracts.filters.sellerLabel")}:{" "}
                  {String(activeSeller ? sellerName(activeSeller) : `#${sellerFilter}`)}
                </span>
                <button
                  type="button"
                  onClick={() => handleSellerChange("")}
                  aria-label={t("contracts.filters.clearSeller")}
                  title={t("contracts.filters.clearSeller")}
                  className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-chip text-brand-strong transition-colors hover:bg-brand/15"
                >
                  <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {financingTypeFilter && (
              <span className="inline-flex h-8 max-w-full items-center gap-1 rounded-chip bg-brand-soft pl-3 text-label font-semibold text-brand-strong">
                <span className="truncate">
                  {t("contracts.filters.financingTypeLabel")}:{" "}
                  {translateFinancingType(financingTypeFilter, t)}
                </span>
                <button
                  type="button"
                  onClick={() => handleFinancingTypeChange("")}
                  aria-label={t("contracts.filters.clearFinancingType")}
                  title={t("contracts.filters.clearFinancingType")}
                  className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-chip text-brand-strong transition-colors hover:bg-brand/15"
                >
                  <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {financingTypeFilter === "bank" && selectedBank && (
              <span className="inline-flex h-8 max-w-full items-center gap-1 rounded-chip bg-brand-soft pl-3 text-label font-semibold text-brand-strong">
                <span className="truncate">
                  {t("contracts.filters.bankLabel")}: {selectedBank.name}
                </span>
                <button
                  type="button"
                  onClick={() => handleBankChange("")}
                  aria-label={t("contracts.filters.clearBank")}
                  title={t("contracts.filters.clearBank")}
                  className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-chip text-brand-strong transition-colors hover:bg-brand/15"
                >
                  <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            <button
              type="button"
              aria-expanded={showDateFilters}
              onClick={() => setShowDateFilters((value) => !value)}
              className={`h-10 rounded-control border px-3 text-label font-semibold transition-colors ${
                showDateFilters ||
                startDate ||
                endDate ||
                sellerFilter ||
                financingTypeFilter
                  ? "border-brand/30 bg-brand-soft text-brand-strong"
                  : "border-line bg-surface text-ink-2 hover:bg-surface-2"
              }`}
            >
              {t("common.filter")}
            </button>
            {showDateFilters && (
              <>
            <label className="flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label text-ink-3">
              <span className="whitespace-nowrap">
                {t("contracts.filters.financingTypeLabel")}
              </span>
              <Select
                value={financingTypeFilter}
                onChange={(event) => handleFinancingTypeChange(event.target.value)}
                className="h-9 border-0 bg-transparent px-0 text-label"
                aria-label={t("contracts.filters.financingTypeLabel")}
              >
                <option value="">{t("contracts.filters.allFinancingTypes")}</option>
                <option value="direct">{t("contracts.financingTypes.direct")}</option>
                <option value="bank">{t("contracts.financingTypes.bank")}</option>
                <option value="cash">{t("contracts.financingTypes.cash")}</option>
              </Select>
            </label>
            {financingTypeFilter === "bank" && (
              <label className="flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label text-ink-3">
                <span className="whitespace-nowrap">
                  {t("contracts.filters.bankLabel")}
                </span>
                <Select
                  value={bankId}
                  onChange={(event) => handleBankChange(event.target.value)}
                  className="h-9 border-0 bg-transparent px-0 text-label"
                  aria-label={t("contracts.filters.bankLabel")}
                >
                  <option value="">{t("contracts.filters.allBanks")}</option>
                  {financingBanks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.name}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {userRole === "admin" && (
              <label className="flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label text-ink-3">
                <span className="whitespace-nowrap">
                  {t("contracts.filters.sellerLabel")}
                </span>
                <Select
                  value={sellerFilter}
                  onChange={(event) => handleSellerChange(event.target.value)}
                  className="h-9 border-0 bg-transparent px-0 text-label"
                  aria-label={t("contracts.filters.sellerLabel")}
                >
                  <option value="">{t("contracts.filters.allSellers")}</option>
                  {sellers.map((seller) => (
                    <option key={String(seller.id)} value={String(seller.id)}>
                      {String(sellerName(seller))}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <label className="flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label text-ink-3">
              <span className="whitespace-nowrap">{t("common.startDate")}</span>
              <input
                type="date"
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-label text-ink outline-none"
              />
            </label>
            <label className="flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label text-ink-3">
              <span className="whitespace-nowrap">{t("common.endDate")}</span>
              <input
                type="date"
                value={endDate}
                onChange={(event) => {
                  setEndDate(event.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-label text-ink outline-none"
              />
            </label>
              </>
            )}
          </div>
        </div>

        {error && (
          <ErrorState
            title={t("common.error")}
            description={error}
            onRetry={refreshContracts}
          />
        )}

        <Card className="motion-fade-up [animation-delay:135ms]" bodyClassName="p-0">
          {loading ? (
            <div className="p-5">
              <Skeleton rows={6} />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto px-2 sm:px-[18px]">
                <Table
                  columns={columns}
                  rows={contracts}
                  getRowKey={(contract) => contract.id ?? ""}
                  sort={sort}
                  onSortChange={handleSortChange}
                  onRowClick={(contract) => navigate(`/contracts/${contract.guid}`)}
                  empty={
                    <div className="p-5">
                      <EmptyState
                        variant="no-results"
                        title={t("contracts.noContractsFound")}
                        description={t("common.tryAdjustingFilters")}
                      />
                    </div>
                  }
                  mobileCard={(contract) => (
                    <ContractMobileCard
                      contract={contract}
                      userRole={userRole}
                      t={t}
                      translateFinancingType={translateFinancingType}
                      formatDate={(value) => formatDate(value as string | number | Date)}
                      handleApprove={() => openApproval(contract)}
                      handleDeleteContract={() => handleDeleteContract(contract)}
                      actionLoading={approvingId === contract.id}
                      deleteLoading={deleteLoading}
                      setShowRejectionModal={(open) => {
                        if (open) setRejectionContract(contract);
                      }}
                    />
                  )}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-[18px] py-3">
                <p className="text-label text-ink-3">
                  {t("contracts.showingContracts", {
                    count: contracts.length,
                    total,
                  })}
                </p>
                {totalPages > 1 && (
                  <Pagination
                    page={page}
                    pageCount={totalPages}
                    total={total}
                    perPage={PER_PAGE}
                    onPageChange={handlePageChange}
                  />
                )}
              </div>
            </>
          )}
        </Card>

        {scheduleContract && (
          <PaymentScheduleModal
            contract={scheduleContract}
            open={!!scheduleContract}
            onClose={() => setScheduleContract(null)}
            onPaymentSuccess={refreshContracts}
          />
        )}

        <AdjustConditionsSheet
          open={!!approvalContract}
          contract={approvalContract}
          mode="approve"
          loading={approvingId === approvalContract?.id}
          submitError={approvalError}
          minPercent={downPaymentMinPercent}
          defaultPercent={downPaymentDefaultPercent}
          maxPercent={downPaymentMaxPercent}
          reservationMinPercent={reservationMinPercent}
          paymentTermMin={paymentTermMin}
          paymentTermMax={paymentTermMax}
          onClose={() => setApprovalContract(null)}
          onSubmit={submitApproval}
        />

        <RejectionModal
          isOpen={!!rejectionContract}
          onClose={() => setRejectionContract(null)}
          onSubmit={handleReject}
          loading={actionLoading}
        />
      </div>
    </main>
  );
}

export default ContractsPage;

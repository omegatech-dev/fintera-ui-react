import {
  useState,
  useContext,
  useMemo,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { motion, type Variants } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import useDebounce from "../../../hooks/useDebounce";
import PaymentItem, {
  PaymentDetailModal,
  ApproveModal,
  RejectPaymentModal,
  getPaymentMeta,
} from "../components/PaymentItem";
import OverdueAgeFilter from "../components/OverdueAgeFilter";
import { OVERDUE_AGE_BUCKETS } from "../utils/overdueAge";
import { paymentsApi } from "../api";
import { approvalDefaults } from "../utils/approval";
import useSWR from "swr";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { usePaymentStats } from "../hooks/usePaymentStats";
import { useFinancingBanks } from "@/features/banks/hooks/useFinancingBanks";
import {
  isReceiptBankValid,
  OTHER_BANK_VALUE,
} from "@/shared/forms/receiptBank";
import AuthContext from "../../../contexts/AuthContext";
import { useLocale } from "../../../contexts/LocaleContext";
import { useToast } from "../../../contexts/ToastContext";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import EmptyState from "@/shared/ui/EmptyState";
import ErrorState from "@/shared/ui/ErrorState";
import Input from "@/shared/ui/Input";
import Pagination from "@/shared/ui/Pagination";
import Select from "@/shared/ui/Select";
import Skeleton from "@/shared/ui/Skeleton";
import Table from "@/shared/ui/Table";
import Tabs from "@/shared/ui/Tabs";
import { formatCurrency, formatDate } from "@/shared/utils/formatters";
import type { TableColumn } from "@/shared/ui/Table";
import { isAdminLike } from "@/shared/auth/roles";
import { readPagination } from "@/shared/utils/pagination";
import {
  contractDetailPath,
  contractSchedulePath,
  paymentContractGuid,
} from "../utils/contractLinks";
import type {
  BankSelection,
  Payment,
  PaymentBank,
  PaymentListParams,
  PaymentListResponse,
  PaymentUpload,
} from "../types";

const messageOf = (error: unknown): string | undefined => {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return undefined;
};


const PER_PAGE = 20;
const PAYMENT_ID_QUERY = /^#?\d+$/;

const EMPTY_STATUS_COUNTS: Record<string, number> = {
  all: 0,
  submitted: 0,
  overdue: 0,
  paid: 0,
};

const usePaymentStatusCount = (status: string, enabled: boolean) => {
  const params = useMemo<PaymentListParams>(
    () => ({ page: 1, per_page: 1, ...(status ? { status } : {}) }),
    [status]
  );
  return useSWR<PaymentListResponse>(
    enabled ? apiQueryKey("/api/v1/payments", params) : null,
    () => paymentsApi.list(params)
  );
};

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 120 } },
};

const KPI_TONES = {
  default: "border-line bg-surface",
  danger: "border-danger-soft bg-danger-soft/40",
  warning: "border-warning-soft bg-warning-soft/50",
};

type KpiTone = keyof typeof KPI_TONES;

const KPI_VALUE_TONES = {
  default: "text-ink",
  danger: "text-danger",
  warning: "text-warning",
};

function StatCard({
  label,
  value,
  caption,
  tone = "default",
  loading,
}: {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  tone?: KpiTone;
  loading?: boolean;
}) {
  return (
    <div className={`rounded-card border p-5 ${KPI_TONES[tone]}`}>
      <p className="text-micro font-bold uppercase tracking-wide text-ink-3">
        {label}
      </p>
      <p
        className={`mt-2 text-page font-bold tabular-nums ${KPI_VALUE_TONES[tone]}`}
      >
        {loading ? "—" : value}
      </p>
      {caption && <p className="mt-1 text-micro text-ink-3">{caption}</p>}
    </div>
  );
}

function Payments() {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 400);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const overdueAgeParam = searchParams.get("mora") ?? "";
  const initialOverdueAge = OVERDUE_AGE_BUCKETS.includes(overdueAgeParam)
    ? overdueAgeParam
    : "";
  const [status, setStatus] = useState(
    initialOverdueAge ? "overdue" : searchParams.get("status") || ""
  );
  const [overdueAge, setOverdueAge] = useState(initialOverdueAge);
  const [bankFilter, setBankFilter] = useState("");
  const { banks: financingBanks } = useFinancingBanks({ activeOnly: true });
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [approvalPayment, setApprovalPayment] = useState<Payment | null>(null);
  const [rejectionPayment, setRejectionPayment] = useState<Payment | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{
    field: string;
    direction: "asc" | "desc";
  }>({ field: "updated_at", direction: "desc" });

  const { user } = useContext(AuthContext);
  const { t } = useLocale();
  const { showToast } = useToast();
  const paymentsStats = usePaymentStats();
  const userRole = user?.role;

  const statsData = paymentsStats.data;
  useEffect(() => {
    if (paymentsStats.error) {
      console.error("Error fetching payment stats:", paymentsStats.error);
    }
  }, [paymentsStats.error]);

  const stats = useMemo(
    () => ({
      pending: statsData?.pending_this_month || 0,
      paidThisMonth: statsData?.collected_this_month || 0,
      overdue: statsData?.total_overdue || 0,
    }),
    [statsData]
  );
  // Legacy stats payloads omit per-status totals; each count is its own
  // independent `per_page=1` read so they load in parallel and stay cached.
  const fallbackEnabled =
    Boolean(statsData) && statsData?.total_count == null;
  const fallbackAll = usePaymentStatusCount("", fallbackEnabled);
  const fallbackSubmitted = usePaymentStatusCount("submitted", fallbackEnabled);
  const fallbackOverdue = usePaymentStatusCount("overdue", fallbackEnabled);
  const fallbackPaid = usePaymentStatusCount("paid", fallbackEnabled);
  const statusCounts = useMemo<Record<string, number>>(() => {
    if (statsData?.total_count != null) {
      return {
        all: Number(statsData.total_count) || 0,
        submitted: Number(statsData.pending_count) || 0,
        overdue: Number(statsData.overdue_count) || 0,
        paid: Number(statsData.paid_count) || 0,
      };
    }
    if (!fallbackEnabled) return EMPTY_STATUS_COUNTS;
    const countOf = (data: PaymentListResponse | undefined) => {
      const pagination = data?.pagination || {};
      return Number(pagination.count || pagination.total || 0);
    };
    return {
      all: countOf(fallbackAll.data),
      submitted: countOf(fallbackSubmitted.data),
      overdue: countOf(fallbackOverdue.data),
      paid: countOf(fallbackPaid.data),
    };
  }, [
    fallbackAll.data,
    fallbackEnabled,
    fallbackOverdue.data,
    fallbackPaid.data,
    fallbackSubmitted.data,
    statsData,
  ]);
  const fallbackStatsLoading =
    fallbackEnabled &&
    (fallbackAll.isLoading ||
      fallbackSubmitted.isLoading ||
      fallbackOverdue.isLoading ||
      fallbackPaid.isLoading);
  const loadingStats = paymentsStats.isLoading || fallbackStatsLoading;

  useEffect(() => {
    const value = debouncedSearch.trim();
    const isPaymentIdQuery = PAYMENT_ID_QUERY.test(value);
    setSearchTerm(value.length >= 3 || isPaymentIdQuery ? value : "");
    setPage(1);
  }, [debouncedSearch]);

  const filters = useMemo<PaymentListParams>(() => {
    const obj: PaymentListParams = {};
    if (searchTerm) obj.search_term = searchTerm;
    if (status) obj.status = status;
    if (overdueAge) obj.overdue_bucket = overdueAge;
    if (startDate) obj.start_date = startDate;
    if (endDate) obj.end_date = endDate;
    if (bankFilter) obj.bank_id = bankFilter;
    return obj;
  }, [searchTerm, status, overdueAge, startDate, endDate, bankFilter]);

  const listParams = useMemo<PaymentListParams>(
    () => ({
      ...filters,
      page,
      per_page: PER_PAGE,
      sort: `${sort.field}-${sort.direction}`,
    }),
    [filters, page, sort]
  );
  const paymentsQuery = useSWR<PaymentListResponse>(
    apiQueryKey("/api/v1/payments", listParams),
    () => paymentsApi.list(listParams),
    { dedupingInterval: 30_000 }
  );
  const payments = paymentsQuery.data?.payments || [];
  const pagination = paymentsQuery.data?.pagination || {};
  const { totalPages, total } = readPagination(pagination, PER_PAGE);
  const loading = paymentsQuery.isLoading || refreshing;
  const error = paymentsQuery.error ? messageOf(paymentsQuery.error) ?? null : null;

  const handleFilterChange = useCallback(
    (value: string) => {
      setStatus(value);
      const nextOverdueAge = value === "overdue" ? overdueAge : "";
      setOverdueAge(nextOverdueAge);
      setPage(1);
      const next = new URLSearchParams(searchParams);
      if (value) next.set("status", value);
      else next.delete("status");
      if (nextOverdueAge) next.set("mora", nextOverdueAge);
      else next.delete("mora");
      setSearchParams(next, { replace: true });
    },
    [overdueAge, searchParams, setSearchParams]
  );

  const handleOverdueAgeChange = useCallback(
    (value: string) => {
      const nextOverdueAge = OVERDUE_AGE_BUCKETS.includes(value) ? value : "";
      setOverdueAge(nextOverdueAge);
      if (nextOverdueAge) setStatus("overdue");
      setPage(1);
      const next = new URLSearchParams(searchParams);
      if (nextOverdueAge) {
        next.set("mora", nextOverdueAge);
        next.set("status", "overdue");
      } else {
        next.delete("mora");
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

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

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.allSettled([
      paymentsQuery.mutate(),
      paymentsStats.mutate(),
    ]).finally(() => setRefreshing(false));
  }, [paymentsQuery, paymentsStats]);

  const columns = useMemo<TableColumn<Payment>[]>(
    () => [
      {
        key: "id",
        header: t("payments.paymentIdShort"),
        sortable: true,
        render: (payment: Payment) => (
          <span
            className="font-mono text-label font-semibold text-ink-2"
            title={t("payments.paymentNumber", { id: payment.id })}
          >
            #{payment.id}
          </span>
        ),
      },
      {
        key: "applicant",
        header: t("payments.client"),
        sortable: true,
        render: (payment: Payment) => (
          <p className="truncate text-body font-semibold text-ink">
            {payment.applicant_name ||
              payment.contract?.applicant_user?.full_name ||
              "—"}
          </p>
        ),
      },
      {
        key: "contract",
        header: t("payments.contract"),
        render: (payment: Payment) => {
          const guid = paymentContractGuid(payment);
          if (!guid) return <span className="text-ink-3">—</span>;
          return (
            <button
              type="button"
              title={guid}
              onClick={(event) => {
                event.stopPropagation();
                navigate(contractDetailPath(guid));
              }}
              className="max-w-[12ch] truncate rounded-chip bg-surface-2 px-2 py-0.5 font-mono text-micro font-semibold text-brand-strong transition-colors hover:bg-brand-soft"
            >
              {String(guid).slice(0, 8)}
            </button>
          );
        },
      },
      {
        key: "description",
        header: t("payments.concept"),
        sortable: true,
        render: (payment: Payment) => (
          <div className="min-w-0">
            <p className="truncate text-body font-semibold text-ink">
              {payment.description}
            </p>
            <p className="truncate text-micro text-ink-3">
              {payment.project_name || payment.contract?.lot?.project?.name
                ? `${payment.project_name || payment.contract?.lot?.project?.name} · `
                : ""}
              {payment.lot_name || payment.contract?.lot?.name || "—"}
            </p>
          </div>
        ),
      },
      {
        key: "due_date",
        header: t("payments.dueShort"),
        sortable: true,
        render: (payment: Payment) => {
          const meta = getPaymentMeta(payment, t);
          return (
            <div>
              <p
                className={`text-body ${
                  meta.isOverdue
                    ? "font-semibold text-danger"
                    : "text-ink-2"
                }`}
              >
                {formatDate(payment.due_date)}
              </p>
              {meta.isOverdue && (
                <p className="text-micro text-danger">{t("payments.pastDue")}</p>
              )}
            </div>
          );
        },
      },
      {
        key: "amount",
        header: t("payments.amountShort"),
        sortable: true,
        align: "right",
        render: (payment: Payment) => {
          const meta = getPaymentMeta(payment, t);
          return (
            <div className="text-right">
              <p
                className={`text-body-lg font-bold tabular-nums ${
                  meta.isOverdue ? "text-danger" : "text-ink"
                }`}
              >
                {formatCurrency(meta.totalAmount)}
              </p>
              {Number(payment.interest_amount) > 0 && (
                <p className="text-micro text-danger">
                  +{formatCurrency(payment.interest_amount)}{" "}
                  {t("payments.accrued")}
                </p>
              )}
              {meta.statusLower === "submitted" && meta.declaredAmount > 0 && (
                <p className="text-micro text-info">
                  {t("payments.declaredAmount")}:{" "}
                  {formatCurrency(meta.declaredAmount)}
                </p>
              )}
              {meta.isOverpayment && (
                <p className="text-micro text-info">
                  +{formatCurrency(meta.overpaymentAmount)}{" "}
                  {t("payments.overpayment")}
                </p>
              )}
            </div>
          );
        },
      },
      {
        key: "status",
        header: t("common.status"),
        sortable: true,
        render: (payment: Payment) => {
          const meta = getPaymentMeta(payment, t);
          return <Chip tone={meta.config.tone}>{meta.label}</Chip>;
        },
      },
      {
        key: "actions",
        header: "",
        align: "right",
        render: (payment: Payment) => {
          const meta = getPaymentMeta(payment, t);
          return (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {meta.statusLower === "submitted" && isAdminLike(userRole) && (
                <>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={meta.approvalBlocked}
                    title={
                      meta.approvalBlocked
                        ? t("payments.reservationRequiresContract")
                        : undefined
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      setApprovalPayment(payment);
                    }}
                  >
                    {t("payments.approve")}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={(event) => {
                      event.stopPropagation();
                      setRejectionPayment(payment);
                    }}
                  >
                    {t("payments.reject")}
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedPayment(payment);
                  setShowDetailModal(true);
                }}
              >
                {meta.statusLower === "paid" && meta.hasReceipt
                  ? t("payments.receipt")
                  : t("payments.viewPayment")}
              </Button>
            </div>
          );
        },
      },
    ],
    [t, userRole, navigate]
  );

  // Approval state is edited inside ApproveModal; keep it page-level so the
  // table cells stay stateless.
  const approvalMeta = approvalPayment
    ? getPaymentMeta(approvalPayment, t)
    : null;
  const approvalMode =
    approvalMeta?.statusLower === "submitted" ? "approve" : "apply";
  const [editAmount, setEditAmount] = useState<string | number | null>(null);
  const [editInterest, setEditInterest] = useState<string | number | null>(null);
  const [approvalLoading, setApprovalLoading] = useState(false);
  const [rejectionLoading, setRejectionLoading] = useState(false);

  useEffect(() => {
    if (approvalPayment) {
      const defaults = approvalDefaults(approvalPayment);
      setEditAmount(defaults.amount);
      setEditInterest(defaults.interest);
    }
  }, [approvalPayment]);

  const handleApprove = async (
    fileToUpload: PaymentUpload = null,
    bank: BankSelection = {}
  ) => {
    if (!approvalPayment) return;
    if (fileToUpload && !isReceiptBankValid(bank.bankId, bank.bankName)) {
      showToast(t("receiptBank.required"), "error");
      return;
    }
    const paidTotal = (Number(editAmount) || 0) + (Number(editInterest) || 0);
    setApprovalLoading(true);
    try {
      if (fileToUpload) {
        const formData = new FormData();
        formData.append("receipt", fileToUpload);
        if (bank.bankId && bank.bankId !== OTHER_BANK_VALUE) {
          formData.append("bank_id", bank.bankId);
        } else if (bank.bankName?.trim()) {
          formData.append("bank_name", bank.bankName.trim());
        }
        await paymentsApi.uploadReceipt(approvalPayment.id, formData);
      }
      await paymentsApi.approve(approvalPayment.id, { paid_amount: paidTotal });
      showToast(t("payments.approveSuccess"), "success");
      setApprovalPayment(null);
      handleRefresh();
    } catch (err) {
      showToast(
        messageOf(err) || t("payments.approveError"),
        "error"
      );
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleReject = async (reason?: string) => {
    if (!rejectionPayment) return;
    setRejectionLoading(true);
    try {
      await paymentsApi.reject(
        rejectionPayment.id,
        reason?.trim() ? { reason: reason.trim() } : {}
      );
      showToast(t("payments.rejectSuccess"), "success");
      setRejectionPayment(null);
      handleRefresh();
    } catch (err) {
      showToast(
        messageOf(err) || t("payments.rejectError"),
        "error"
      );
    } finally {
      setRejectionLoading(false);
    }
  };

  const handleDownloadReceipt = useCallback(
    async (payment: Payment) => {
      try {
        const blob = await paymentsApi.downloadReceipt(payment.id);
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `receipt-${payment.id}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } catch (err) {
        showToast(
          messageOf(err) || t("payments.downloadReceiptError"),
          "error"
        );
      }
    },
    [showToast, t]
  );

  const tabLabel = (label: ReactNode, count: number, active: boolean) => (
    <span className="inline-flex items-center gap-1.5">
      {label}
      <span
        className={`rounded-chip px-1.5 text-micro font-bold ${
          active ? "bg-brand-soft text-brand-strong" : "bg-surface-2 text-ink-3"
        }`}
      >
        {count}
      </span>
    </span>
  );

  const tabs = [
    { value: "", label: t("payments.tabs.all"), count: statusCounts.all },
    {
      value: "submitted",
      label: t("payments.tabs.pending"),
      count: statusCounts.submitted,
    },
    {
      value: "overdue",
      label: t("payments.tabs.overdue"),
      count: statusCounts.overdue,
    },
    {
      value: "paid",
      label: t("payments.tabs.approved"),
      count: statusCounts.paid,
    },
  ];

  return (
    <main className="min-h-screen w-full bg-canvas px-6 pb-6 page-shell xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto max-w-[1600px]">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-5"
        >
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-page font-bold tracking-tight text-ink">
                {t("payments.title")}
              </h1>
              <p className="mt-1 text-body text-ink-3">
                {t("payments.summary", {
                  pending: statusCounts.submitted,
                  overdue: formatCurrency(stats.overdue),
                })}
              </p>
            </div>
          </header>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <motion.div variants={itemVariants}>
              <StatCard
                label={t("payments.totalPaidThisMonth")}
                value={formatCurrency(stats.paidThisMonth)}
                caption={t("payments.kpiPaid", { count: statusCounts.paid })}
                loading={loadingStats}
              />
            </motion.div>
            <motion.div variants={itemVariants}>
              <StatCard
                label={t("payments.pendingPaidMonthly")}
                value={formatCurrency(stats.pending)}
                caption={t("payments.kpiPending", {
                  count: statusCounts.submitted,
                })}
                loading={loadingStats}
              />
            </motion.div>
            <motion.div variants={itemVariants}>
              <StatCard
                label={t("payments.overdueTotal")}
                value={formatCurrency(stats.overdue)}
                caption={t("payments.kpiOverdue", {
                  count: statusCounts.overdue,
                })}
                tone="danger"
                loading={loadingStats}
              />
            </motion.div>
          </div>

          <motion.div variants={itemVariants} className="space-y-4">
            <Tabs
              items={tabs.map((tab) => ({
                value: tab.value,
                label: tabLabel(
                  tab.label,
                  statusCounts[tab.value] ?? 0,
                  tab.value === status
                ),
              }))}
              value={status}
              onChange={handleFilterChange}
            />

            <div className="flex flex-wrap items-center gap-3">
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t("payments.searchPlaceholder")}
                aria-label={t("common.search")}
                className="w-full sm:w-72"
              />
              <Input
                type="date"
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  setPage(1);
                }}
                aria-label={t("filters.startDate")}
                className="w-full sm:w-44"
              />
              <Input
                type="date"
                value={endDate}
                onChange={(event) => {
                  setEndDate(event.target.value);
                  setPage(1);
                }}
                aria-label={t("filters.endDate")}
                className="w-full sm:w-44"
              />
              <OverdueAgeFilter
                value={overdueAge}
                onChange={handleOverdueAgeChange}
              />
              <label className="flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3 text-label text-ink-3">
                <span className="whitespace-nowrap">
                  {t("payments.bankFilter")}
                </span>
                <Select
                  value={bankFilter}
                  onChange={(event) => {
                    setBankFilter(event.target.value);
                    setPage(1);
                  }}
                  className="h-9 border-0 bg-transparent px-0 text-label"
                  aria-label={t("payments.bankFilter")}
                >
                  <option value="">{t("payments.allBanks")}</option>
                  {financingBanks.map((bank: PaymentBank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.name}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
          </motion.div>

          {error && (
            <ErrorState
              title={t("common.error")}
              description={error}
              onRetry={handleRefresh}
            />
          )}

          {/* List Section */}
          <motion.div variants={itemVariants} layout className="w-full">
            <Card bodyClassName="p-0">
              {loading ? (
                <div className="p-5">
                  <Skeleton rows={8} />
                </div>
              ) : (
                <>
                  <Table
                    columns={columns}
                    rows={payments}
                    getRowKey={(payment) => payment.id}
                    sort={sort}
                    onSortChange={handleSortChange}
                    onRowClick={(payment) => {
                      const guid = paymentContractGuid(payment);
                      if (guid) navigate(contractSchedulePath(guid));
                    }}
                    empty={
                      <div className="p-5">
                        <EmptyState
                          variant="no-results"
                          title={t("payments.noPaymentsFound", {
                            searchTerm,
                            status,
                          })}
                          description={t("common.tryAdjustingFilters")}
                        />
                      </div>
                    }
                    mobileCard={(payment) => (
                      <PaymentItem
                        paymentInfo={payment}
                        userRole={userRole}
                        refreshPayments={handleRefresh}
                        banks={financingBanks}
                        isMobileCard
                        onViewPayment={() => {
                          setSelectedPayment(payment);
                          setShowDetailModal(true);
                        }}
                        onOpenContract={(guid) =>
                          navigate(contractDetailPath(guid))
                        }
                      />
                    )}
                  />
                  {totalPages > 1 && (
                    <div className="border-t border-line px-5">
                      <Pagination
                        page={page}
                        pageCount={totalPages}
                        total={total}
                        perPage={PER_PAGE}
                        onPageChange={handlePageChange}
                      />
                    </div>
                  )}
                </>
              )}
            </Card>
          </motion.div>

          {/* Payment Detail Modal */}
          {showDetailModal && selectedPayment && (
            <PaymentDetailModal
              payment={selectedPayment}
              userRole={userRole}
              onApprove={() => {
                setApprovalPayment(selectedPayment);
                setShowDetailModal(false);
              }}
              onApply={() => {
                setApprovalPayment(selectedPayment);
                setShowDetailModal(false);
              }}
              onReject={() => {
                setRejectionPayment(selectedPayment);
                setShowDetailModal(false);
              }}
              onClose={() => {
                setShowDetailModal(false);
                setSelectedPayment(null);
              }}
            />
          )}

          {/* Admin approve / reject modals */}
          {approvalPayment && approvalMeta && (
            <ApproveModal
              paymentInfo={approvalPayment}
              onClose={() => setApprovalPayment(null)}
              handleApprove={handleApprove}
              approveLoading={approvalLoading}
              approvalResult={null}
              editAmount={editAmount ?? ""}
              setEditAmount={setEditAmount}
              editInterest={editInterest ?? ""}
              setEditInterest={setEditInterest}
              t={t}
              hasReceipt={approvalMeta.hasReceipt}
              banks={financingBanks}
              handleDownloadReceipt={() => handleDownloadReceipt(approvalPayment)}
              mode={approvalMode}
            />
          )}
          {rejectionPayment && (
            <RejectPaymentModal
              paymentInfo={rejectionPayment}
              onClose={() => setRejectionPayment(null)}
              handleReject={handleReject}
              rejectLoading={rejectionLoading}
              rejectResult={null}
              t={t}
            />
          )}
        </motion.div>
      </div>
    </main>
  );
}

export default Payments;

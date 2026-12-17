import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useSWR from "swr";
import { useLocale } from "@/contexts/LocaleContext";
import { useToast } from "@/contexts/ToastContext";
import useDebounce from "@/hooks/useDebounce";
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
import type { TableColumn } from "@/shared/ui/Table";
import { confirmDialog } from "@/shared/ui/ConfirmProvider";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { sellerApi } from "@/features/seller/api";
import HistoricalEvidenceViewer from "./HistoricalEvidenceViewer";
import { normalizeSellers } from "./rulesUtils";
import type {
  CommissionPagination,
  HistoricalSaleRow,
  HistoricalSalesResponse,
  SellerOption,
  Translator,
} from "../types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const PAGE_SIZE = 20;
type HistoricalValidationStatus = "pending" | "validated" | "rejected";

const countTotal = (data: unknown): number => {
  const pagination =
    isRecord(data) && isRecord(data.pagination) ? data.pagination : {};
  return Number(pagination.total ?? (Array.isArray(data) ? data.length : 0));
};

const useHistoricalCount = (
  queryParams: Record<string, unknown>,
  status: HistoricalValidationStatus
) => {
  const params = { ...queryParams, status, page: 1, per_page: 1 };
  return useSWR<HistoricalSalesResponse>(
    apiQueryKey("/api/v1/historical_sales", params),
    () =>
      sellerApi.listHistoricalSales(params) as Promise<HistoricalSalesResponse>
  );
};

const money = (value: unknown): string =>
  `L ${Number(value || 0).toLocaleString("es-HN", { maximumFractionDigits: 0 })}`;

const formatRate = (rate: unknown): string =>
  rate === null || rate === undefined || Number.isNaN(Number(rate))
    ? "—"
    : `${Number(rate).toFixed(1)}%`;

const formatDate = (
  value: string | number | Date | null | undefined
): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("es-HN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const rateOf = (row: HistoricalSaleRow | null | undefined): number | null => {
  if (row?.rate !== null && row?.rate !== undefined) return Number(row.rate);
  const price = Number(row?.sale_price || 0);
  if (!price) return null;
  return (Number(row?.commission_amount || 0) / price) * 100;
};

const QUEUE_TONES = {
  default: "border-line bg-surface",
  warning: "border-warning-soft bg-warning-soft/50",
  danger: "border-danger-soft bg-danger-soft/40",
};

const QUEUE_VALUE_TONES = {
  default: "text-ink",
  warning: "text-warning",
  danger: "text-danger",
};

function QueueStat({
  label,
  value,
  caption,
  tone = "default",
  loading,
}: {
  label: ReactNode;
  value: ReactNode;
  caption?: ReactNode;
  tone?: keyof typeof QUEUE_TONES;
  loading?: boolean;
}) {
  const tones = QUEUE_TONES;
  const values = QUEUE_VALUE_TONES;
  return (
    <div className={`rounded-card border p-4 ${tones[tone]}`}>
      <p className="text-micro font-bold uppercase tracking-wide text-ink-3">
        {label}
      </p>
      <p className={`mt-1.5 text-title font-bold tabular-nums ${values[tone]}`}>
        {loading ? "—" : value}
      </p>
      <p className="mt-0.5 text-micro text-ink-3">{caption}</p>
    </div>
  );
}

function statusChip(row: HistoricalSaleRow, t: Translator) {
  const status = row.validation_status || "pending";
  if (status === "validated") {
    return (
      <Chip tone="success">{t("historical.validationQueue.validatedStatus")}</Chip>
    );
  }
  if (status === "rejected") {
    return (
      <Chip tone="danger">{t("historical.validationQueue.rejectedStatus")}</Chip>
    );
  }
  return (
    <Chip tone="warning">
      {t("historical.validationQueue.pendingStatus")}
    </Chip>
  );
}

function HistoricalValidationTab({
  onPendingChange,
}: {
  onPendingChange?: (pending: number) => void;
}) {
  const { t } = useLocale();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState("pending");
  const [sellerId, setSellerId] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [status, sellerId, debouncedSearch]);

  const queryParams = useMemo(
    () => ({
      seller_id: sellerId || undefined,
      search_term: debouncedSearch || undefined,
    }),
    [debouncedSearch, sellerId]
  );

  const sellersQuery = useSWR(
    apiQueryKey("/api/v1/sellers"),
    () => sellerApi.listSellers({})
  );
  const sellers = useMemo<SellerOption[]>(
    () => normalizeSellers(sellersQuery.data),
    [sellersQuery.data]
  );

  const listParams = useMemo(
    () => ({
      ...queryParams,
      status,
      page,
      per_page: PAGE_SIZE,
      sort: "sale_date-desc",
    }),
    [page, queryParams, status]
  );
  const listQuery = useSWR<HistoricalSalesResponse>(
    apiQueryKey("/api/v1/historical_sales", listParams),
    () =>
      sellerApi.listHistoricalSales(listParams) as Promise<HistoricalSalesResponse>
  );
  const pendingCountQuery = useHistoricalCount(queryParams, "pending");
  const validatedCountQuery = useHistoricalCount(queryParams, "validated");
  const rejectedCountQuery = useHistoricalCount(queryParams, "rejected");

  const rows = useMemo<HistoricalSaleRow[]>(
    () =>
      Array.isArray(listQuery.data?.historical_sales)
        ? listQuery.data.historical_sales
        : [],
    [listQuery.data]
  );
  const pagination = useMemo<CommissionPagination>(() => {
    const responsePagination = listQuery.data?.pagination;
    return {
      page: Number(responsePagination?.page ?? page),
      per_page: Number(responsePagination?.per_page ?? PAGE_SIZE),
      total: Number(responsePagination?.total ?? 0),
      total_pages: Number(responsePagination?.total_pages ?? 0),
    };
  }, [listQuery.data, page]);
  const counts = useMemo(
    () => ({
      pending: countTotal(pendingCountQuery.data),
      validated: countTotal(validatedCountQuery.data),
      rejected: countTotal(rejectedCountQuery.data),
    }),
    [
      pendingCountQuery.data,
      rejectedCountQuery.data,
      validatedCountQuery.data,
    ]
  );
  const loading = listQuery.isLoading;
  const error = listQuery.error
    ? t("historical.validationQueue.loadError")
    : null;

  useEffect(() => {
    onPendingChange?.(counts.pending);
  }, [counts.pending, onPendingChange]);

  const { mutate: mutateList } = listQuery;
  const { mutate: mutatePendingCount } = pendingCountQuery;
  const { mutate: mutateValidatedCount } = validatedCountQuery;
  const { mutate: mutateRejectedCount } = rejectedCountQuery;
  const load = useCallback(() => {
    void mutateList();
  }, [mutateList]);
  const refresh = async () => {
    await Promise.all([
      mutateList(),
      mutatePendingCount(),
      mutateValidatedCount(),
      mutateRejectedCount(),
    ]);
  };

  const handleValidate = async (row: HistoricalSaleRow) => {
    setBusy(`validate-${row.id}`);
    try {
      await sellerApi.validateHistoricalSale(row.id);
      showToast(t("historical.validatedToast"), "success");
      await refresh();
    } catch {
      showToast(t("historical.validationQueue.actionError"), "error");
    } finally {
      setBusy(null);
    }
  };

  const handleReject = async (row: HistoricalSaleRow) => {
    const confirmed = await confirmDialog({
      title: t("historical.reject"),
      description: t("historical.validationQueue.rejectDescription", {
        name: row.full_name || row.client_name || "",
      }),
      confirmLabel: t("historical.reject"),
    });
    if (!confirmed) return;
    setBusy(`reject-${row.id}`);
    try {
      await sellerApi.rejectHistoricalSale(row.id);
      showToast(t("historical.rejectedToast"), "success");
      await refresh();
    } catch {
      showToast(t("historical.validationQueue.actionError"), "error");
    } finally {
      setBusy(null);
    }
  };

  const openEdit = (row: HistoricalSaleRow) => {
    navigate(`/vendedor/clientes/historicos/${row.id}`, {
      state: { from: `${location.pathname}${location.search}` },
    });
  };

  const columns: TableColumn<HistoricalSaleRow>[] = [
    {
      key: "client",
      header: t("historical.validationQueue.client"),
      render: (row: HistoricalSaleRow) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">
            {row.full_name || row.client_name || "—"}
          </p>
          <p className="truncate text-micro text-ink-3">
            {row.creator_name || row.client_identity || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "sale_date",
      header: t("historical.validationQueue.saleDate"),
      render: (row: HistoricalSaleRow) => (
        <span className="text-ink-2">{formatDate(row.sale_date)}</span>
      ),
    },
    {
      key: "sale_price",
      header: t("historical.validationQueue.salePrice"),
      align: "right",
      render: (row: HistoricalSaleRow) => (
        <span className="tabular-nums text-ink-2">{money(row.sale_price)}</span>
      ),
    },
    {
      key: "rate",
      header: t("historical.validationQueue.rate"),
      align: "right",
      render: (row: HistoricalSaleRow) => (
        <span className="tabular-nums text-ink-2">{formatRate(rateOf(row))}</span>
      ),
    },
    {
      key: "commission",
      header: t("historical.validationQueue.commission"),
      align: "right",
      render: (row: HistoricalSaleRow) => (
        <span className="tabular-nums font-semibold text-ink">
          {money(row.commission_amount)}
        </span>
      ),
    },
    {
      key: "evidence",
      header: t("historical.validationQueue.evidence"),
      render: (row) =>
        row.evidence_file ? (
          <HistoricalEvidenceViewer
            saleId={row.id}
            evidencePath={row.evidence_file}
          />
        ) : (
          <span className="text-ink-3">
            {t("historical.validationQueue.noEvidence")}
          </span>
        ),
    },
    {
      key: "status",
      header: t("common.status"),
      render: (row: HistoricalSaleRow) => statusChip(row, t),
    },
    {
      key: "actions",
      header: t("historical.validationQueue.actions"),
      align: "right",
      render: (row: HistoricalSaleRow) => {
        const disabled =
          busy === `validate-${row.id}` || busy === `reject-${row.id}`;
        return (
          <div className="flex flex-wrap justify-end gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openEdit(row)}
              disabled={disabled}
            >
              {t("common.edit")}
            </Button>
            <Button
              size="sm"
              onClick={() => handleValidate(row)}
              loading={busy === `validate-${row.id}`}
              disabled={disabled}
            >
              {t("historical.validate")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => handleReject(row)}
              loading={busy === `reject-${row.id}`}
              disabled={disabled}
            >
              {t("historical.reject")}
            </Button>
          </div>
        );
      },
    },
  ];

  const total =
    counts.pending + counts.validated + counts.rejected;

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <QueueStat
          label={t("historical.validationQueue.pending")}
          value={counts.pending}
          caption={t("historical.validationQueue.pendingCaption")}
          tone="warning"
          loading={loading}
        />
        <QueueStat
          label={t("historical.validationQueue.validated")}
          value={counts.validated}
          caption={t("historical.validationQueue.validatedCaption")}
          loading={loading}
        />
        <QueueStat
          label={t("historical.validationQueue.rejected")}
          value={counts.rejected}
          caption={t("historical.validationQueue.rejectedCaption")}
          tone="danger"
          loading={loading}
        />
        <QueueStat
          label={t("historical.validationQueue.total")}
          value={total}
          caption={t("historical.validationQueue.totalCaption")}
          loading={loading}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("historical.validationQueue.searchPlaceholder")}
          aria-label={t("historical.validationQueue.searchPlaceholder")}
          className="max-w-xs"
        />
        <Select
          value={sellerId}
          onChange={(event) => setSellerId(event.target.value)}
          aria-label={t("historical.validationQueue.seller")}
          className="max-w-xs"
        >
          <option value="">{t("historical.validationQueue.allSellers")}</option>
          {sellers.map((seller) => (
            <option key={seller.sellerId} value={String(seller.sellerId)}>
              {seller.sellerName}
            </option>
          ))}
        </Select>
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "all", label: t("historical.validationQueue.all") },
            {
              value: "pending",
              label: t("historical.validationQueue.pendingFilter"),
            },
            {
              value: "validated",
              label: t("historical.validationQueue.validatedFilter"),
            },
            {
              value: "rejected",
              label: t("historical.validationQueue.rejectedFilter"),
            },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              className={`rounded-full px-3 py-1.5 text-micro font-semibold transition-colors ${
                status === option.value
                  ? "bg-brand-soft text-brand-strong"
                  : "bg-surface text-ink-3 hover:text-ink-2"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <Card bodyClassName="p-0">
        {error ? (
          <div className="p-5">
            <ErrorState
              title={t("historical.validationQueue.loadError")}
              description={error}
              onRetry={load}
            />
          </div>
        ) : loading ? (
          <div className="p-5">
            <Skeleton rows={5} />
          </div>
        ) : (
          <>
            <div className="px-2">
              <Table
                columns={columns}
                rows={rows}
                getRowKey={(row: HistoricalSaleRow) => row.id}
                empty={
                  <div className="p-5">
                    <EmptyState
                      title={t("historical.validationQueue.emptyTitle")}
                      description={t(
                        "historical.validationQueue.emptyDescription"
                      )}
                    />
                  </div>
                }
                mobileCard={(row: HistoricalSaleRow) => (
                  <div className="mb-2 rounded-card border border-line bg-surface p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
                          {row.full_name || row.client_name || "—"}
                        </p>
                        <p className="truncate text-micro text-ink-3">
                          {[
                            row.creator_name,
                            formatDate(row.sale_date),
                            money(row.sale_price),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      {statusChip(row, t)}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-micro text-ink-3">
                      <span>
                        {t("historical.validationQueue.rate")}{" "}
                        {formatRate(rateOf(row))} ·{" "}
                        {money(row.commission_amount)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {row.evidence_file && (
                        <HistoricalEvidenceViewer
                          saleId={row.id}
                          evidencePath={row.evidence_file}
                        />
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openEdit(row)}
                      >
                        {t("common.edit")}
                      </Button>
                      <Button size="sm" onClick={() => handleValidate(row)}>
                        {t("historical.validate")}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleReject(row)}
                      >
                        {t("historical.reject")}
                      </Button>
                    </div>
                  </div>
                )}
              />
            </div>
            {pagination.total > 0 && (
              <div className="border-t border-line px-5">
                <Pagination
                  page={page}
                  pageCount={pagination.total_pages || 1}
                  total={pagination.total}
                  perPage={PAGE_SIZE}
                  onPageChange={setPage}
                />
              </div>
            )}
          </>
        )}
      </Card>
    </section>
  );
}

export default HistoricalValidationTab;

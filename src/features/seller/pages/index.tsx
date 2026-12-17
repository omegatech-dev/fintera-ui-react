import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { TableColumn } from "@/shared/ui/Table";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useSWR from "swr";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faEllipsisVertical,
  faMagnifyingGlass,
} from "@fortawesome/free-solid-svg-icons";
import AuthContext from "@/contexts/AuthContext";
import { sellerApi } from "../api";
import { commissionsApi } from "@/features/commissions/api";
import CommissionCreditsCard from "@/features/commissions/components/CommissionCreditsCard";
import { readCommissionCredits } from "@/features/commissions/utils/credits";
import type { CommissionCredit } from "@/features/commissions/types";
import { contractsApi } from "@/features/contracts/api";
import { paymentsApi } from "@/features/payments/api";
import { usePaymentStats } from "@/features/payments/hooks/usePaymentStats";
import { reportsApi } from "@/shared/api/reports";
import { formatStatus } from "@/shared/utils/formatStatus";
import useDebounce from "@/hooks/useDebounce";
import { useLocale } from "@/contexts/LocaleContext";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { useToast } from "@/contexts/ToastContext";
import Button from "@/shared/ui/Button";
import Chip from "@/shared/ui/Chip";
import EmptyState from "@/shared/ui/EmptyState";
import ErrorState from "@/shared/ui/ErrorState";
import Input from "@/shared/ui/Input";
import Menu from "@/shared/ui/Menu";
import Tabs from "@/shared/ui/Tabs";
import { projectsApi } from "@/features/projects/api";
import { openWhatsApp } from "@/shared/utils/whatsapp";
import type { PaymentScheduleRow } from "@/features/contracts/types";
import {
  ACTIVE_STATUSES,
  GET_ROW_KEY,
  PER_PAGE,
  SEARCH_KEYS,
  STATUS_TONES,
  TABS,
  tabFromPath,
} from "../config";
import {
  formatDate,
  formatRate,
  isPaymentOverdue,
  money,
  nextPaymentOf,
  paymentLateFee,
  paymentTypeLabel,
} from "../utils/format";
import type { ClientRow, Payment as FormatPayment } from "../utils/format";

/** Bridge a schedule row to the looser shape the format utils accept. */
const asFormatPayment = (value: unknown): FormatPayment | null | undefined =>
  value === null || value === undefined
    ? null
    : (value as Record<string, unknown> & FormatPayment);
import { composeReminderMessage } from "../utils/messages";
import type { PaymentAccount } from "../utils/messages";
import {
  readSellerScore,
  readSellerScoreMetrics,
} from "../utils/scoreMetrics";
import { buildCommissionKpis } from "./commissions/utils";
import type {
  ClientAggRow,
  CollectionSubmitPayload,
  CommissionEntryRow,
  CommissionPagination,
  CommissionTotals,
  CollectTarget,
  HistoricalSaleRow,
  KpiItem,
  MenuAction,
  RawCommission,
  CommissionsReportData,
  ScoreSource,
  SellerContractRow,
  SellerTab,
} from "./workspaceTypes";
import SellerKpis from "../components/SellerKpis";
import WorkspaceTableCard from "../components/WorkspaceTableCard";
import RegisterCollectionPanel from "../components/RegisterCollectionPanel";
import { OTHER_BANK_VALUE } from "@/shared/forms/receiptBank";
import MobileCard from "../components/MobileCard";
import OriginChip from "../components/OriginChip";
import HistoricalImportSheet from "../components/HistoricalImportSheet";

const monthStart = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
};

const monthEnd = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString()
    .slice(0, 10);
};

const EMPTY_COMMISSION_TOTALS: CommissionTotals = {
  commission: 0,
  amount: 0,
  paid: 0,
  pending: 0,
  paid_count: 0,
  average_rate: 0,
  net_pending: 0,
};

const EMPTY_COMMISSION_PAGINATION: CommissionPagination = {
  page: 1,
  per_page: PER_PAGE,
  total: 0,
  total_pages: 0,
};

const matchesSearch = (term: string, values: unknown[]) =>
  !term ||
  values.some(
    (value) =>
      value !== null &&
      value !== undefined &&
      value !== "" &&
      String(value).toLowerCase().includes(term)
  );

// A numeric term targets the contract number: "5" matches only contract
// id 5, never "Lote 005" or #156. Any other term matches by substring.
const matchesContractNumberOrFields = (
  contract: SellerContractRow,
  term: string
) =>
  /^\d+$/.test(term)
    ? String(contract.id) === term
    : matchesSearch(term, [
        contract.guid,
        contract.id,
        contract.applicant_name,
        contract.project_name,
        contract.lot_name,
      ]);

const normalizeCommission = (raw: RawCommission): CommissionEntryRow => {
  const paid = Number(raw.applied_amount ?? raw.amount ?? 0);
  const commission = Number(
    raw.commission ?? raw.applications_total ?? raw.amount ?? 0
  );
  return {
    ...raw,
    id: raw.id,
    amount: Number(raw.amount ?? 0),
    commission,
    paid,
    pending: Math.max(commission - paid, 0),
    rate: raw.commission_rate ?? null,
    origin: raw.origin ?? raw.source ?? raw.commission_source ?? null,
    project: raw.project_name ?? null,
    lot: raw.lot_name ?? null,
    client_name: raw.client_name ?? null,
    date:
      raw.settled_at ??
      raw.paid_at ??
      raw.updated_at ??
      raw.created_at ??
      null,
    is_historical: Boolean(raw.historical_sale_id),
  };
};

function SellerWorkspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLocale();
  const { user } = useContext(AuthContext);
  const isAdmin = user?.role === "admin";
  const tab = tabFromPath(location.pathname) as SellerTab;
  const { showToast } = useToast();
  const paymentsStats = usePaymentStats();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const [page, setPage] = useState(1);
  const [collecting, setCollecting] = useState<string | null>(null);
  const [collectTarget, setCollectTarget] = useState<CollectTarget | null>(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingStatement, setDownloadingStatement] = useState<
    string | number | null
  >(null);
  const [submitted, setSubmitted] = useState(() => new Set());
  const [commissionsPage, setCommissionsPage] = useState(1);
  const [commissionsCreditsPage, setCommissionsCreditsPage] = useState(1);
  const [importOpen, setImportOpen] = useState(false);
  const [validating, setValidating] = useState<string | null>(null);

  const {
    data: contractsData,
    error: contractsError,
    isLoading: contractsLoading,
    mutate: mutateContracts,
  } = useSWR(
    apiQueryKey("/api/v1/contracts", { page: 1, per_page: 200 }),
    () =>
      sellerApi.contracts() as unknown as Promise<{
        contracts?: unknown[];
      }>
  );
  const contracts = useMemo<SellerContractRow[]>(
    () => (contractsData?.contracts ?? []) as SellerContractRow[],
    [contractsData]
  );
  const loading = contractsLoading;
  const error = Boolean(contractsError);
  const loadContracts = useCallback(async (): Promise<void> => {
    try {
      await mutateContracts();
    } catch {
      // The query error state drives the retry UI.
    }
  }, [mutateContracts]);

  const commissionStart = monthStart();
  const commissionEnd = monthEnd();
  const commissionSearch = tab === "comisiones" ? debouncedSearch : "";
  const commissionParams = useMemo(
    () => ({
      start_date: commissionStart,
      end_date: commissionEnd,
      page: commissionsPage,
      per_page: PER_PAGE,
      credits_page: commissionsCreditsPage,
      credits_per_page: PER_PAGE,
      ...(commissionSearch ? { search: commissionSearch } : {}),
    }),
    [
      commissionEnd,
      commissionSearch,
      commissionStart,
      commissionsCreditsPage,
      commissionsPage,
    ]
  );
  const {
    data: commissionsData,
    error: commissionsQueryError,
    isLoading: commissionsLoading,
    mutate: mutateCommissions,
  } = useSWR<CommissionsReportData>(
    apiQueryKey("/api/v1/reports/commissions", commissionParams),
    () =>
      commissionsApi.list(commissionStart, commissionEnd, {
        page: commissionsPage,
        perPage: PER_PAGE,
        creditsPage: commissionsCreditsPage,
        creditsPerPage: PER_PAGE,
        search: commissionSearch,
      })
  );
  const commissions = useMemo<CommissionEntryRow[]>(
    () =>
      ((commissionsData?.commissions ?? []) as RawCommission[]).map(
        normalizeCommission
      ),
    [commissionsData]
  );
  const commissionsTotals = commissionsData?.totals ?? EMPTY_COMMISSION_TOTALS;
  const commissionsPagination =
    commissionsData?.pagination ?? EMPTY_COMMISSION_PAGINATION;
  const commissionsCredits = useMemo<CommissionCredit[]>(
    () => readCommissionCredits(commissionsData),
    [commissionsData]
  );
  const commissionsSellerBalance = Number(
    commissionsData?.seller_balance ?? commissionsData?.pending_credits ?? 0
  );
  const commissionsCreditsPagination =
    commissionsData?.credits_pagination ?? EMPTY_COMMISSION_PAGINATION;
  const commissionsError = Boolean(commissionsQueryError);
  const loadCommissions = useCallback(() => {
    void mutateCommissions();
  }, [mutateCommissions]);

  const supportsHistoricalSales =
    typeof sellerApi.listHistoricalSales === "function";
  const {
    data: historicalSalesData,
    mutate: mutateHistoricalSales,
  } = useSWR(
    supportsHistoricalSales
      ? apiQueryKey("/api/v1/historical_sales")
      : null,
    () => sellerApi.listHistoricalSales() as Promise<unknown>
  );
  const historicalSales = useMemo<HistoricalSaleRow[]>(() => {
    const response = historicalSalesData;
    if (Array.isArray(response)) return response as HistoricalSaleRow[];
    const wrapper = (
      typeof response === "object" && response !== null ? response : {}
    ) as {
      historical_sales?: HistoricalSaleRow[];
      sales?: HistoricalSaleRow[];
      data?: HistoricalSaleRow[];
    };
    const list = wrapper.historical_sales || wrapper.sales || wrapper.data || [];
    return Array.isArray(list) ? (list as HistoricalSaleRow[]) : [];
  }, [historicalSalesData]);
  const loadHistoricalSales = useCallback(async (): Promise<void> => {
    if (!supportsHistoricalSales) return;
    try {
      await mutateHistoricalSales();
    } catch {
      // The empty fallback keeps the clients table usable on failure.
    }
  }, [mutateHistoricalSales, supportsHistoricalSales]);

  const readResponseList = <T,>(response: unknown, ...keys: string[]): T[] => {
    if (Array.isArray(response)) return response as T[];
    if (!response || typeof response !== "object") return [];
    const record = response as Record<string, unknown>;
    for (const key of keys) {
      const value = record[key];
      if (Array.isArray(value)) return value as T[];
    }
    return [];
  };

  const toNumber = (value: unknown) => {
    const numeric = Number(value ?? 0);
    return Number.isFinite(numeric) ? numeric : 0;
  };

  const toScoreValue = (value: unknown): string | number | null => {
    if (value === null || value === undefined) return null;
    if (typeof value === "string" || typeof value === "number") return value;
    return null;
  };

  const toDueMs = (value: unknown) => {
    if (!value) return Infinity;
    const parsed = new Date(String(value)).getTime();
    return Number.isNaN(parsed) ? Infinity : parsed;
  };

  const firstText = (...values: unknown[]): string => {
    for (const value of values) {
      if (value === null || value === undefined || value === "") continue;
      return String(value);
    }
    return "";
  };

  const statsData = paymentsStats.data;
  const stats = useMemo(
    () => ({
      pending: Number(statsData?.pending_this_month || 0),
      overdue: Number(statsData?.total_overdue || 0),
      collected: Number(statsData?.collected_this_month || 0),
    }),
    [statsData]
  );
  const statsLoading = paymentsStats.isLoading;

  useEffect(() => {
    if (location.state?.openHistoricalImport) setImportOpen(true);
  }, [location.state]);

  useEffect(() => {
    setSearch("");
    setPage(1);
    setCommissionsPage(1);
  }, [tab]);

  const openCollect = async (row: SellerContractRow) => {
    const payment = nextPaymentOf(row as ClientRow);
    if (payment) {
      setCollectTarget({ contract: row, row, payment });
      return;
    }

    // Older API payloads may not include next_payment; fall back to the
    // contract detail only in that case.
    setCollecting(String(row.guid ?? ""));
    try {
      const response = await contractsApi.getByGuid(String(row.guid ?? ""));
      const contract = (response?.contract || response || {}) as Record<
        string,
        unknown
      >;
      const schedule = Array.isArray(contract.payment_schedule)
        ? (contract.payment_schedule as PaymentScheduleRow[])
        : [];
      const fallbackPayment =
        [...schedule]
          .sort(
            (a, b) =>
              new Date(String(a.due_date ?? 0)).getTime() -
              new Date(String(b.due_date ?? 0)).getTime()
          )
          .find(
            (item) =>
              ["pending", "overdue", "submitted"].includes(
                String(item.status || "").toLowerCase()
              ) && !item.has_receipt
          ) || null;

      setCollectTarget({ contract, row, payment: fallbackPayment });
    } catch {
      showToast(t("seller.openContractError"), "error");
    } finally {
      setCollecting(null);
    }
  };

  const hasReceiptInReview = (row: SellerContractRow) =>
    Number(row?.payments_in_review || 0) > 0;

  // `payments_in_review` is the durable source for the in-review chip. The
  // optimistic Set only covers the moment between a successful upload and the
  // silent reload that advances `next_payment`.
  const isReceiptSent = (row: SellerContractRow) => {
    const payment = nextPaymentOf(row as ClientRow);
    if (!payment?.id) return false;
    return Boolean(
      payment.has_receipt ||
        String(payment.status || "").toLowerCase() === "submitted" ||
        submitted.has(String(payment.id))
    );
  };

  const submitCollection = async (payload: CollectionSubmitPayload) => {
    const rawPaymentId = collectTarget?.payment?.id;
    if (rawPaymentId === undefined || rawPaymentId === null) return;
    if (!rawPaymentId || !payload?.receipt) return;
    const paymentId =
      typeof rawPaymentId === "number" || typeof rawPaymentId === "string"
        ? rawPaymentId
        : String(rawPaymentId);

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("receipt", payload.receipt);
      formData.append("amount", String(payload.amount));
      formData.append("method", payload.method || "transfer");
      formData.append("payment_date", payload.paymentDate || "");
      if (payload.reference) {
        formData.append("reference", payload.reference);
        formData.append("authorization_number", payload.reference);
      }
      if (payload.note) formData.append("note", payload.note);
      if (
        payload.receiptBankId &&
        payload.receiptBankId !== OTHER_BANK_VALUE
      ) {
        formData.append("bank_id", payload.receiptBankId);
      } else if (payload.receiptBankName?.trim()) {
        formData.append("bank_name", payload.receiptBankName.trim());
      }
      await paymentsApi.uploadReceipt(paymentId, formData);

      setSubmitted((prev) => new Set(prev).add(String(paymentId)));

      showToast(t("seller.collectionSubmitted"));
      setCollectTarget(null);

      await loadContracts();
      setSubmitted((prev) => {
        const next = new Set(prev);
        next.delete(String(paymentId));
        return next;
      });
      void paymentsStats.mutate();
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      showToast(message || t("seller.uploadReceiptError"), "error");
    } finally {
      setUploading(false);
    }
  };

  const sendCollectionReminder = async (target: CollectTarget | null) => {
    const payment = target?.payment as PaymentScheduleRow | null | undefined;
    const contract = target?.contract as Record<string, unknown> | undefined;
    const row = target?.row;
    if (!payment) return;

    const projectGuid =
      firstText(
        contract?.project_guid,
        (contract?.project as Record<string, unknown> | undefined)?.guid,
        ((contract?.lot as Record<string, unknown> | undefined)?.project as
          | Record<string, unknown>
          | undefined)?.guid
      ) ||
      null;
    let accounts: PaymentAccount[] = [];
    if (projectGuid) {
      try {
        const response =
          await projectsApi.getPublicPaymentInstructions(String(projectGuid));
        accounts = readResponseList<PaymentAccount>(
          response,
          "payment_instructions",
          "data"
        );
      } catch {
        accounts = [];
      }
    }

    const lateFee = paymentLateFee(asFormatPayment(payment));
    const overdue =
      String(payment.status || "").toLowerCase() === "overdue" ||
      isPaymentOverdue(asFormatPayment(payment));

    const text = composeReminderMessage({
      t,
      row: {
        status: overdue ? "overdue" : "today",
        installmentLabel: String(payment.label ?? payment.payment_type ?? ""),
        lotName: firstText(contract?.lot_name, row?.lot_name),
        projectName: firstText(contract?.project_name, row?.project_name),
        amount: toNumber(payment.amount) + lateFee,
        lateFee,
        dueDate: payment.due_date ?? undefined,
        clientName: firstText(contract?.applicant_name, row?.applicant_name),
      },
      accounts,
    });

    openWhatsApp({
      phone: firstText(contract?.applicant_phone, contract?.client_phone),
      text,
    });
  };

  const historicalClients = useMemo<ClientAggRow[]>(
    () =>
      historicalSales.map((sale) => {
        const saleDate = sale.sale_date || sale.created_at || null;
        const parsed = saleDate ? new Date(saleDate) : null;
        const year =
          parsed && !Number.isNaN(parsed.getTime())
            ? parsed.getFullYear()
            : null;
        return {
          key: `historical-${sale.id ?? sale.guid ?? sale.full_name}`,
          id: sale.id,
          historicalSaleId: sale.id,
          clientUserId: sale.client_user_id ?? null,
          isHistorical: true,
          hasHistorical: true,
          name:
            sale.full_name || sale.client_name || t("seller.unnamedClient"),
          phone: sale.phone || "—",
          identity: sale.identity || "—",
          contracts: 0,
          active: 0,
          pending: false,
          amount: toNumber(sale.sale_price),
          last: saleDate,
          nextPayment: null,
          project: sale.project_name,
          lot: sale.lot_label,
          saleYear: year,
          validationStatus: sale.validation_status || "pending",
        };
      }),
    [historicalSales, t]
  );

  const clients = useMemo(() => {
    const unnamed = t("seller.unnamedClient");
    const map = new Map<string, ClientAggRow>();
    for (const contract of contracts) {
      const key = contract.applicant_user_id
        ? `user-${contract.applicant_user_id}`
        : contract.applicant_name
          ? `name-${contract.applicant_name}`
          : "";
      if (!key) continue;
      const current: ClientAggRow = map.get(key) ?? {
        key,
        name: contract.applicant_name || unnamed,
        phone: contract.applicant_phone || "—",
        identity: contract.applicant_identity || "—",
        contracts: 0,
        active: 0,
        pending: false,
        amount: 0,
        last: contract.created_at ?? null,
        nextPayment: null,
        hasHistorical: false,
      };
      current.contracts += 1;
      current.amount += toNumber(contract.amount);
      if (ACTIVE_STATUSES.includes(String(contract.status))) current.active += 1;
      if (
        ACTIVE_STATUSES.includes(String(contract.status)) &&
        (nextPaymentOf(contract as ClientRow) ||
          toNumber(contract.balance) !== 0)
      ) {
        current.pending = true;
      }
          const nextPayment = firstText(
            contract.next_payment_date,
            contract.next_payment?.due_date ?? contract.next_payment?.payment_date
          );
          if (
            nextPayment &&
            (!current.nextPayment ||
              toDueMs(nextPayment) < toDueMs(current.nextPayment))
          ) {
            current.nextPayment = nextPayment;
          }
      if (toDueMs(contract.created_at) < Infinity) {
        const lastMs = toDueMs(current.last);
        if (lastMs === Infinity || toDueMs(contract.created_at) > lastMs) {
          current.last = contract.created_at ?? null;
        }
      }
      map.set(key, current);
    }

    for (const historical of historicalClients) {
      const key = historical.clientUserId
        ? `user-${historical.clientUserId}`
        : historical.key;
      const current = map.get(key);
      if (!current) {
        map.set(key, historical);
        continue;
      }
      current.hasHistorical = true;
      current.historicalSaleId = historical.historicalSaleId;
      current.validationStatus = historical.validationStatus;
      if (!current.phone || current.phone === "—") {
        current.phone = historical.phone;
      }
      if (!current.identity || current.identity === "—") {
        current.identity = historical.identity;
      }
      map.set(key, current);
    }

    return [...map.values()].sort((a, b) => b.amount - a.amount);
  }, [contracts, historicalClients, t]);

  // The contract number renders as "#56"; the "#" is display formatting,
  // not part of the guid or the searchable id.
  const searchTerm = search.trim().replace(/^#/, "").toLowerCase();

  const filteredClients = useMemo(
    () =>
      clients.filter((client) =>
        matchesSearch(searchTerm, [
          client.name,
          client.phone,
          client.identity,
          client.project,
          client.lot,
        ])
      ),
    [clients, searchTerm]
  );

  const allCollections = useMemo(
    () =>
      contracts
        .filter(
          (contract) =>
            toNumber(contract.balance) !== 0 &&
            ACTIVE_STATUSES.includes(String(contract.status))
        )
        .sort((a, b) => {
          const aDue = nextPaymentOf(a as ClientRow)?.due_date;
          const bDue = nextPaymentOf(b as ClientRow)?.due_date;
          if (aDue && bDue) {
            return toDueMs(aDue) - toDueMs(bDue);
          }
          if (aDue) return -1;
          if (bDue) return 1;
          return Math.abs(toNumber(b.balance)) - Math.abs(toNumber(a.balance));
        }),
    [contracts]
  );

  const collections = useMemo(
    () =>
      allCollections.filter((contract) =>
        matchesContractNumberOrFields(contract, searchTerm)
      ),
    [allCollections, searchTerm]
  );

  // The documents tab is the seller's complete contract list, so pending,
  // cancelled and rejected contracts stay searchable by number.
  const allDocuments = useMemo(() => contracts, [contracts]);

  const documents = useMemo(
    () =>
      allDocuments.filter((contract) =>
        matchesContractNumberOrFields(contract, searchTerm)
      ),
    [allDocuments, searchTerm]
  );

  const commissionTotals = useMemo(
    () => ({
      total: toNumber(commissionsTotals.commission),
      pending: toNumber(commissionsTotals.pending),
      paid: toNumber(commissionsTotals.paid),
    }),
    [commissionsTotals]
  );

  const pendingClients = useMemo(
    () => clients.filter((client) => client.pending).length,
    [clients]
  );
  const activeClients = useMemo(
    () => clients.filter((client) => client.active > 0).length,
    [clients]
  );
  const portfolio = useMemo(
    () =>
      clients.reduce(
        (sum, client) =>
          client.isHistorical ? sum : sum + toNumber(client.amount),
        0
      ),
    [clients]
  );
  const collectionsTotal = useMemo(
    () =>
      allCollections.reduce(
        (sum, contract) =>
          sum + toNumber(nextPaymentOf(contract as ClientRow)?.amount),
        0
      ),
    [allCollections]
  );
  const activeDocuments = useMemo(
    () =>
      allDocuments.filter((contract) =>
        ACTIVE_STATUSES.includes(String(contract.status))
      ).length,
    [allDocuments]
  );
  const documentsInReview = useMemo(
    () =>
      allDocuments.filter((contract) => contract.status === "submitted")
        .length,
    [allDocuments]
  );

  const commissionRate = toNumber(commissionsTotals.average_rate).toFixed(1);

  const kpiLists = {
    clientes: [
      {
        label: t("seller.kpiActiveClients"),
        value: activeClients,
        caption: t("seller.kpiActiveClientsCaption"),
      },
      {
        label: t("seller.kpiPendingClients"),
        value: pendingClients,
        caption: t("seller.kpiPendingClientsCaption"),
        tone: "warning",
      },
      {
        label: t("seller.kpiPortfolio"),
        value: money(portfolio),
        caption: t("seller.kpiPortfolioCaption"),
      },
    ],
    cobros: [
      {
        label: t("seller.kpiDueThisMonth"),
        value: money(stats.pending),
        caption: t("seller.kpiDueThisMonthCaption"),
      },
      {
        label: t("seller.kpiOverdue"),
        value: money(stats.overdue),
        caption: t("seller.kpiOverdueCaption"),
        tone: "danger",
      },
      {
        label: t("seller.kpiCollected"),
        value: money(stats.collected),
        caption: t("seller.kpiCollectedCaption"),
        tone: "success",
      },
    ],
    comisiones: buildCommissionKpis({
      t,
      totals: commissionTotals,
      score: toScoreValue(
        readSellerScore(
          (commissions[0] || user) as ScoreSource as Record<string, unknown> | null
        )
      ),
      metrics: readSellerScoreMetrics(
        (commissions[0] || user) as ScoreSource as Record<string, unknown> | null
      ),
    }) as KpiItem[],
    documentos: [
      {
        label: t("seller.kpiDocumentContracts"),
        value: allDocuments.length,
        caption: t("seller.kpiDocumentContractsCaption"),
      },
      {
        label: t("seller.kpiActiveContracts"),
        value: activeDocuments,
        caption: t("seller.kpiActiveContractsCaption"),
      },
      {
        label: t("seller.kpiDocumentsInReview"),
        value: documentsInReview,
        caption: t("seller.kpiDocumentsInReviewCaption"),
        tone: "info",
      },
    ],
  };
  const kpis: Record<SellerTab, KpiItem[]> = {
    clientes: kpiLists.clientes as KpiItem[],
    cobros: kpiLists.cobros as KpiItem[],
    comisiones: kpiLists.comisiones as KpiItem[],
    documentos: kpiLists.documentos as KpiItem[],
  };

  const kpisLoading =
    tab === "comisiones"
      ? commissionsLoading
      : tab === "cobros"
        ? statsLoading
        : loading;

  const tabLabel = (label: string, count: number): ReactNode => (
    <span className="inline-flex items-center gap-1.5">
      {label}
      <span className="rounded-chip bg-surface-2 px-1.5 text-micro font-bold text-ink-3">
        {count}
      </span>
    </span>
  );

  const tabItems = [
    {
      value: "clientes",
      label: tabLabel(t("seller.myClients"), clients.length),
      path: "/vendedor/clientes",
    },
    {
      value: "cobros",
      label: tabLabel(t("seller.collections"), allCollections.length),
      path: "/vendedor/cobros",
    },
    {
      value: "comisiones",
      label: tabLabel(
        t("seller.tabCommissions"),
        toNumber(commissionsPagination.period_total ?? commissionsPagination.total)
      ),
      path: "/vendedor/comisiones",
    },
    {
      value: "documentos",
      label: tabLabel(t("seller.documents"), allDocuments.length),
      path: "/vendedor/documentos",
    },
  ];

  const statusChip = (
    row: SellerContractRow,
    { reviewable = false }: { reviewable?: boolean } = {}
  ) => {
    const key = String(row.status || "").toLowerCase();
    const contractChip = (
      <Chip
        tone={
          (STATUS_TONES as Record<string, "success" | "danger" | "warning" | "info" | "violet" | "neutral">)[
            key
          ] || "neutral"
        }
      >
        {formatStatus(key, t)}
      </Chip>
    );
    if (!reviewable || !hasReceiptInReview(row)) return contractChip;
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        {contractChip}
        <Chip tone="info">{t("seller.inReview")}</Chip>
      </span>
    );
  };

  const validationChip = (row: ClientAggRow) => {
    const status = row.validationStatus || "pending";
    if (status === "validated") {
      return (
        <Chip tone="success">{t("historical.validation.validated")}</Chip>
      );
    }
    if (status === "rejected") {
      return <Chip tone="danger">{t("historical.validation.rejected")}</Chip>;
    }
    return (
      <Chip tone="warning">{t("historical.pendingValidation")}</Chip>
    );
  };

  const handleValidation = async (
    row: ClientAggRow,
    action: "validate" | "reject"
  ) => {
    const rawId = row.historicalSaleId ?? row.id;
    if (
      (typeof rawId !== "string" && typeof rawId !== "number") ||
      !rawId
    ) {
      return;
    }
    const id = rawId;
    setValidating(`${action}-${id}`);
    try {
      if (action === "validate") {
        await sellerApi.validateHistoricalSale(id);
      } else {
        await sellerApi.rejectHistoricalSale(id);
      }
      showToast(
        t(
          action === "validate"
            ? "historical.validatedToast"
            : "historical.rejectedToast"
        ),
        "success"
      );
      await loadHistoricalSales();
    } catch {
      showToast(t("historical.validationError"), "error");
    } finally {
      setValidating(null);
    }
  };

  const clientColumns: TableColumn<ClientAggRow>[] = [
    {
      key: "name",
      header: t("seller.client"),
      render: (row) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-semibold text-ink">{row.name}</p>
            {row.hasHistorical && (
              <Chip className="uppercase">{t("historical.chip")}</Chip>
            )}
          </div>
          <p className="text-micro text-ink-3">{row.identity}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: t("seller.phone"),
      render: (row) => <span className="text-ink-2">{row.phone}</span>,
    },
    {
      key: "contracts",
      header: t("seller.contracts"),
      render: (row) =>
        row.isHistorical ? (
          <span className="text-ink-2">
            {row.saleYear
              ? t("historical.rowSale", { year: row.saleYear })
              : t("historical.noContract")}
          </span>
        ) : (
          <span className="tabular-nums text-ink-2">
            {t("seller.contractsActiveOf", {
              active: row.active,
              total: row.contracts,
            })}
          </span>
        ),
    },
    {
      key: "nextPayment",
      header: t("historical.nextPayment"),
      render: (row) => (
        <span className={row.nextPayment ? "text-ink-2" : "text-ink-3"}>
          {row.nextPayment ? formatDate(row.nextPayment) : "—"}
        </span>
      ),
    },
    {
      key: "amount",
      header: t("seller.amount"),
      align: "right",
      render: (row) => (
        <span className="tabular-nums font-semibold text-ink">
          {money(row.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: t("common.status"),
      render: (row) =>
        row.isHistorical ? (
          validationChip(row)
        ) : row.pending ? (
          <Chip tone="warning">{t("seller.pendingPayment")}</Chip>
        ) : (
          <Chip tone="success">{t("seller.upToDate")}</Chip>
        ),
    },
    {
      key: "last",
      header: t("seller.last"),
      render: (row) => (
        <span className="text-ink-2">{formatDate(row.last)}</span>
      ),
    },
  ];

  const hasHistoricalClients = clients.some((client) => client.hasHistorical);

  if (hasHistoricalClients) {
    clientColumns.push({
      key: "actions",
      header: t("common.actions"),
      align: "right",
      render: (row) => {
        if (!row.hasHistorical || row.validationStatus !== "pending") {
          return null;
        }
        const saleId = row.historicalSaleId || row.id;
        if (validating === `validate-${saleId}` || validating === `reject-${saleId}`) {
          return (
            <span className="text-micro font-semibold text-ink-3">
              {t("common.processing")}
            </span>
          );
        }
        const items: MenuAction[] = [];
        if (saleId) {
          items.push({
            label: t("common.edit"),
            onSelect: () =>
              navigate(`/vendedor/clientes/historicos/${saleId}`, {
                state: { from: location.pathname },
              }),
          });
        }
        if (isAdmin) {
          items.push(
            {
              label: t("historical.validate"),
              onSelect: () => handleValidation(row, "validate"),
            },
            {
              label: t("historical.reject"),
              tone: "danger",
              onSelect: () => handleValidation(row, "reject"),
            }
          );
        }
        return (
          <Menu
            label={t("common.actions")}
            align="right"
            icon={<FontAwesomeIcon icon={faEllipsisVertical} aria-hidden="true" />}
            items={items}
          />
        );
      },
    });
  }

  const collectionColumns: TableColumn<SellerContractRow>[] = [
    {
      key: "contract",
      header: t("seller.client"),
      render: (row) => (
        <div className="min-w-0">
          <Link
            to={`/contracts/${row.guid}?tab=pagos`}
            className="font-semibold text-brand hover:underline"
          >
            {row.applicant_name || t("seller.unnamedClient")}
          </Link>
          <p className="truncate text-micro text-ink-3">
            #{row.id} · {row.project_name || "—"} · {row.lot_name || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "next_payment",
      header: t("seller.nextCollection"),
      align: "right",
      render: (row) => {
        const payment = nextPaymentOf(row as ClientRow);
        const overdue = isPaymentOverdue(payment);
        return (
          <div className="text-right">
            <p className="text-body font-bold tabular-nums text-ink">
              {payment ? money(payment.amount) : "—"}
            </p>
            <p
              className={`text-micro ${
                overdue ? "font-semibold text-danger" : "text-ink-3"
              }`}
            >
              {payment
                ? `${paymentTypeLabel(payment, t)} · ${formatDate(
                    payment.due_date
                  )}`
                : t("seller.noPendingInstallmentShort")}
              {overdue ? ` · ${t("seller.overduePayment")}` : ""}
            </p>
            <p className="text-micro text-ink-3">
              {t("seller.balanceSecondary", {
                amount: money(Math.abs(toNumber(row.balance))),
              })}
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: t("common.status"),
      render: (row) => statusChip(row, { reviewable: true }),
    },
    {
      key: "actions",
      header: t("seller.action"),
      align: "right",
      render: (row) => {
        const payment = nextPaymentOf(row as ClientRow);
        if (!payment) {
          return (
            <Button size="sm" variant="secondary" disabled>
              {t("seller.collect")}
            </Button>
          );
        }
        if (isReceiptSent(row)) {
          return (
            <span className="text-micro font-semibold text-ink-3">
              {t("seller.receiptSent")}
            </span>
          );
        }
        return (
          <Button
            size="sm"
            loading={collecting === row.guid}
            onClick={() => openCollect(row)}
          >
            {t("seller.collect")}
          </Button>
        );
      },
    },
  ];

  const downloadStatement = async (row: SellerContractRow) => {
    const userId = row.applicant_user_id;
    if (!userId) {
      showToast(t("seller.statementUnavailable"), "error");
      return;
    }
    try {
      setDownloadingStatement(row.id ?? null);
      const blob = await reportsApi.downloadUserBalancePDF(userId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `estado-cuenta-${row.applicant_name || row.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      showToast(t("seller.statementDownloaded"), "success");
    } catch {
      showToast(t("seller.statementError"), "error");
    } finally {
      setDownloadingStatement(null);
    }
  };

  const documentColumns: TableColumn<SellerContractRow>[] = [
    {
      key: "contract",
      header: t("seller.contract"),
      render: (row) => (
        <span className="font-semibold text-ink">#{row.id}</span>
      ),
    },
    {
      key: "client",
      header: t("seller.client"),
      render: (row) => (
        <span className="text-ink-2">
          {row.applicant_name || t("seller.unnamedClient")}
        </span>
      ),
    },
    {
      key: "project",
      header: t("seller.projectLot"),
      render: (row) => (
        <span className="text-ink-2">
          {row.project_name || "—"} · {row.lot_name || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: t("common.status"),
      render: (row) => statusChip(row),
    },
    {
      key: "actions",
      header: t("seller.action"),
      align: "right",
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          loading={downloadingStatement === row.id}
          onClick={() => downloadStatement(row)}
        >
          {t("seller.downloadStatement")}
        </Button>
      ),
    },
  ];

  const commissionColumns: TableColumn<CommissionEntryRow>[] = [
    {
      key: "contract_id",
      header: t("seller.contract"),
      render: (row) =>
        row.is_historical ? (
          <span className="font-semibold text-ink">
            {t("historical.chip")}
          </span>
        ) : row.contract_guid ? (
          <Link
            to={`/contracts/${row.contract_guid}`}
            className="font-semibold text-brand hover:underline"
          >
            #{row.contract_id}
          </Link>
        ) : (
          <span className="font-semibold text-ink">#{row.contract_id}</span>
        ),
    },
    {
      key: "client_name",
      header: t("seller.client"),
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">
            {row.client_name || "—"}
          </p>
          <p className="truncate text-micro text-ink-3">
            {[row.project, row.lot].filter(Boolean).join(" · ") || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      header: t("seller.saleValue"),
      align: "right",
      render: (row) => (
        <span className="tabular-nums text-ink-2">{money(row.amount)}</span>
      ),
    },
    {
      key: "commission",
      header: t("seller.commission"),
      align: "right",
      render: (row) => (
        <div className="text-right">
          <p className="font-semibold tabular-nums text-ink">
            {money(row.commission)}
          </p>
          <p className="text-micro text-ink-3">
            {formatRate(row.commission, row.amount)}
          </p>
        </div>
      ),
    },
    {
      key: "origin",
      header: t("commissions.origin"),
      render: (row) => <OriginChip origin={String(row.origin ?? "")} />,
    },
    {
      key: "status",
      header: t("common.status"),
      render: (row) =>
        row.commission_paid_at ? (
          <Chip tone="success">{t("seller.paid")}</Chip>
        ) : (
          <Chip tone="warning">{t("seller.pending")}</Chip>
        ),
    },
    {
      key: "date",
      header: t("seller.date"),
      render: (row) => (
        <span className="text-ink-2">{formatDate(row.date)}</span>
      ),
    },
  ];

  const anyColumns = <T extends Record<string, unknown>>(columns: TableColumn<T>[]) =>
    columns as unknown as TableColumn<Record<string, unknown>>[];

  const columnsByTab: Record<SellerTab, TableColumn<Record<string, unknown>>[]> = {
    clientes: anyColumns(clientColumns),
    cobros: anyColumns(collectionColumns),
    comisiones: anyColumns(commissionColumns),
    documentos: anyColumns(documentColumns),
  };

  const anyCard = <T extends Record<string, unknown>>(
    render: (row: T) => ReactNode
  ) => render as unknown as (row: Record<string, unknown>) => ReactNode;

  const mobileCards: Record<SellerTab, (row: Record<string, unknown>) => ReactNode> = {
    clientes: anyCard((row: ClientAggRow) => (
      <MobileCard
        title={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            {row.name}
            {row.hasHistorical && (
              <Chip className="uppercase">{t("historical.chip")}</Chip>
            )}
          </span>
        }
        meta={
          row.isHistorical
            ? row.saleYear
              ? t("historical.rowSale", { year: row.saleYear })
              : t("historical.noContract")
            : `${row.phone} · ${row.identity}`
        }
        value={money(row.amount)}
        chip={
          row.isHistorical ? (
            validationChip(row)
          ) : row.pending ? (
            <Chip tone="warning">{t("seller.pendingPayment")}</Chip>
          ) : (
            <Chip tone="success">{t("seller.upToDate")}</Chip>
          )
        }
        caption={
          row.isHistorical
            ? `${t("historical.nextPayment")}: —`
            : t("seller.contractsActiveOf", {
                active: row.active,
                total: row.contracts,
              })
        }
        action={
          row.hasHistorical && row.validationStatus === "pending" ? (
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  navigate(
                    `/vendedor/clientes/historicos/${row.historicalSaleId || row.id}`,
                    {
                      state: { from: location.pathname },
                    }
                  )
                }
              >
                {t("common.edit")}
              </Button>
              {isAdmin && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleValidation(row, "validate")}
                  >
                    {t("historical.validate")}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleValidation(row, "reject")}
                  >
                    {t("historical.reject")}
                  </Button>
                </>
              )}
            </div>
          ) : undefined
        }
      />
    )),
    cobros: anyCard((row: SellerContractRow) => {
      const payment = nextPaymentOf(row as ClientRow);
      const overdue = isPaymentOverdue(payment);
      return (
        <MobileCard
          title={row.applicant_name || t("seller.unnamedClient")}
          meta={`#${row.id} · ${row.project_name || "—"} · ${
            row.lot_name || "—"
          }`}
          detail={
            payment ? (
              <span className={overdue ? "text-danger" : undefined}>
                {paymentTypeLabel(payment, t)} · {formatDate(payment.due_date)}
                {overdue ? ` · ${t("seller.overduePayment")}` : ""}
              </span>
            ) : (
              t("seller.noPendingInstallmentShort")
            )
          }
          value={payment ? money(payment.amount) : "—"}
          chip={statusChip(row, { reviewable: true })}
          caption={t("seller.balanceSecondary", {
            amount: money(Math.abs(toNumber(row.balance))),
          })}
          action={
            !payment ? (
              <Button size="sm" variant="secondary" disabled>
                {t("seller.collect")}
              </Button>
            ) : isReceiptSent(row) ? (
              <span className="text-micro font-semibold text-ink-3">
                {t("seller.receiptSent")}
              </span>
            ) : (
              <Button
                size="sm"
                loading={collecting === row.guid}
                onClick={() => openCollect(row)}
              >
                {t("seller.collect")}
              </Button>
            )
          }
        />
      );
    }),
    comisiones: anyCard((row: CommissionEntryRow) => (
      <MobileCard
        title={`#${row.contract_id} · ${row.client_name || "—"}`}
        meta={[row.project, row.lot].filter(Boolean).join(" · ") || "—"}
        detail={formatDate(row.date)}
        value={money(row.commission)}
        chip={
          <span className="flex items-center gap-1.5">
            <OriginChip origin={String(row.origin ?? "")} />
            {row.commission_paid_at ? (
              <Chip tone="success">{t("seller.paid")}</Chip>
            ) : (
              <Chip tone="warning">{t("seller.pending")}</Chip>
            )}
          </span>
        }
        caption={formatRate(row.commission, row.amount)}
      />
    )),
    documentos: anyCard((row: SellerContractRow) => (
      <MobileCard
        title={`#${row.id} · ${
          row.applicant_name || t("seller.unnamedClient")
        }`}
        meta={`${row.project_name || "—"} · ${row.lot_name || "—"}`}
        chip={statusChip(row)}
        action={
          <Button
            size="sm"
            variant="secondary"
            loading={downloadingStatement === row.id}
            onClick={() => downloadStatement(row)}
          >
            {t("seller.downloadStatement")}
          </Button>
        }
      />
    )),
  };

  const rowsByTab: Record<SellerTab, Record<string, unknown>[]> = {
    clientes: filteredClients,
    cobros: collections,
    comisiones: commissions,
    documentos: documents,
  };

  const rows = rowsByTab[tab];
  const isCommissionsTab = tab === "comisiones";
  const pageCount = isCommissionsTab
    ? Math.max(1, toNumber(commissionsPagination.total_pages))
    : Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const currentPage = isCommissionsTab
    ? commissionsPage
    : Math.min(page, pageCount);
  const visibleRows = isCommissionsTab
    ? rows
    : rows.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const emptyTexts: Record<SellerTab, { title: string; description: string }> =
    {
      clientes: {
        title: t("seller.emptyClientsTitle"),
        description: t("seller.emptyClientsDescription"),
      },
      cobros: {
        title: t("seller.emptyCollectionsTitle"),
        description: t("seller.emptyCollectionsDescription"),
      },
      comisiones: {
        title: t("seller.emptyCommissionsTitle"),
        description: t("seller.emptyCommissionsDescription"),
      },
      documentos: {
        title: t("seller.emptyDocumentsTitle"),
        description: t("seller.emptyDocumentsDescription"),
      },
    };
  const emptyConfig = emptyTexts[tab] ?? {
    title: t("seller.emptyClientsTitle"),
    description: t("seller.emptyClientsDescription"),
  };

  const empty = (
    <div className="p-5">
      <EmptyState
        title={
          searchTerm ? t("seller.noResultsTitle") : emptyConfig.title
        }
        description={
          searchTerm
            ? t("seller.noResultsDescription")
            : emptyConfig.description
        }
      />
    </div>
  );

  const headingTexts: Record<SellerTab, { title: string; subtitle: string }> = {
    clientes: {
      title: t("seller.myClients"),
      subtitle: t("seller.clientsSubtitle", {
        active: activeClients,
        pending: pendingClients,
      }),
    },
    cobros: {
      title: t("seller.collections"),
      subtitle: t("seller.collectionsSubtitle", {
        count: allCollections.length,
        total: money(collectionsTotal),
      }),
    },
    comisiones: {
      title: t("seller.tabCommissions"),
      subtitle: t("seller.commissionsSubtitle", {
        count: toNumber(commissionsPagination.total),
        rate: commissionRate,
      }),
    },
    documentos: {
      title: t("seller.documents"),
      subtitle: t("seller.documentsSubtitle", {
        count: allDocuments.length,
      }),
    },
  };
  const heading = headingTexts[tab] ?? {
    title: t("seller.myClients"),
    subtitle: "",
  };

  const activeError =
    tab === "comisiones" ? commissionsError : error;
  const activeLoading =
    tab === "comisiones" ? commissionsLoading : loading;
  const searchPlaceholder = t(
    SEARCH_KEYS[tab] ?? SEARCH_KEYS.clientes ?? "seller.searchClients"
  );

  return (
    <main className="page-shell min-h-screen w-full bg-canvas px-6 pb-6 xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto w-full max-w-[1600px] space-y-4">
        <header>
          <h1 className="text-page font-bold tracking-tight text-ink">
            {heading.title}
          </h1>
          <p className="mt-1 text-body text-ink-3">{heading.subtitle}</p>
        </header>

        <SellerKpis items={kpis[tab] ?? []} loading={kpisLoading} />

        <Tabs
          items={tabItems.map(({ value, label }) => ({
            value,
            label,
          }))}
          value={tab}
          className="flex-wrap gap-y-1 overflow-y-hidden"
          onChange={(next) =>
            navigate(
              tabItems.find((item) => item.value === next)?.path ??
                TABS[0]?.path ??
                "/vendedor/clientes"
            )
          }
        />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-ink-3"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
                setCommissionsPage(1);
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="pl-9"
            />
          </div>

          {tab === "clientes" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setImportOpen(true)}
              >
                {t("historical.importCsv")}
              </Button>
              <Button
                size="sm"
                onClick={() => navigate("/vendedor/clientes/historicos")}
              >
                {t("historical.addClient")}
              </Button>
            </div>
          )}
        </div>

        {tab === "comisiones" && !commissionsError && (
          <CommissionCreditsCard
            credits={commissionsCredits}
            sellerBalance={commissionsSellerBalance}
            loading={commissionsLoading}
            creditsPagination={
              commissionsCreditsPagination as {
                page: number;
                per_page: number;
                total: number;
                total_pages: number;
              }
            }
            onCreditsPageChange={setCommissionsCreditsPage}
          />
        )}

        {activeError ? (
          <ErrorState
            title={
              tab === "comisiones"
                ? t("seller.loadCommissionsErrorTitle")
                : t("seller.loadErrorTitle")
            }
            description={
              tab === "comisiones"
                ? t("seller.loadCommissionsError")
                : t("seller.loadContractsError")
            }
            onRetry={
              tab === "comisiones" ? loadCommissions : () => loadContracts()
            }
          />
        ) : (
          <WorkspaceTableCard
            columns={columnsByTab[tab] ?? []}
            rows={visibleRows}
            getRowKey={(row) => String(GET_ROW_KEY(row, tab))}
            mobileCard={mobileCards[tab]} // per-tab renderers
            loading={activeLoading}
            empty={empty}
            page={currentPage}
            pageCount={pageCount}
            total={
              isCommissionsTab
                ? toNumber(commissionsPagination.total)
                : rows.length
            }
            perPage={PER_PAGE}
            onPageChange={isCommissionsTab ? setCommissionsPage : setPage}
          />
        )}
      </div>

      <RegisterCollectionPanel
        open={Boolean(collectTarget)}
        target={collectTarget}
        uploading={uploading}
        onClose={() => {
          if (!uploading) {
            setCollectTarget(null);
          }
        }}
        onSubmit={submitCollection}
        onWhatsApp={sendCollectionReminder}
      />

      <HistoricalImportSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={loadHistoricalSales}
      />
    </main>
  );
}

export default SellerWorkspace;

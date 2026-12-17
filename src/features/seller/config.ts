export const TABS = [
  { value: "clientes", path: "/vendedor/clientes" },
  { value: "cobros", path: "/vendedor/cobros" },
  { value: "comisiones", path: "/vendedor/comisiones" },
  { value: "documentos", path: "/vendedor/documentos" },
] as const;
type Tab = (typeof TABS)[number];
type SellerRow = {
  historical_sale_id?: string | number | null;
  contract_id?: string | number | null;
  seller?: string | null;
  date?: string | null;
  key?: string | number;
  guid?: string | number;
  id?: string | number;
};

export const tabFromPath = (pathname: string) =>
  TABS.find((tab) => pathname.startsWith(tab.path))?.value || "clientes";

export const ACTIVE_STATUSES = ["approved", "signed", "closed"];

export const STATUS_TONES: Record<string, string> = {
  approved: "success",
  signed: "success",
  closed: "neutral",
  submitted: "info",
  pending: "warning",
  rejected: "danger",
  cancelled: "neutral",
};

export const PER_PAGE = 20;

export const SEARCH_KEYS: Record<string, string> = {
  clientes: "seller.searchClients",
  cobros: "seller.searchCollections",
  comisiones: "seller.searchCommissions",
  documentos: "seller.searchDocuments",
};

export const GET_ROW_KEY = (row: SellerRow, tab: Tab["value"]): string =>
  tab === "comisiones"
    ? `commission-${row.historical_sale_id || row.contract_id}-${row.seller || row.date || ""}`
    : String(row.key ?? row.guid ?? row.id ?? "");

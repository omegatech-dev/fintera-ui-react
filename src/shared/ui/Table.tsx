import type { KeyboardEvent, ReactNode } from "react";

export type TableColumn<Row> = {
  key: string;
  header: ReactNode;
  align?: "left" | "right";
  sortable?: boolean;
  render?: (row: Row) => ReactNode;
};
type TableProps<Row extends Record<string, unknown>> = {
  columns: TableColumn<Row>[];
  rows: Row[];
  getRowKey: (row: Row) => string | number;
  sort?: { field: string; direction: "asc" | "desc" };
  onSortChange?: (field: string) => void;
  mobileCard?: (row: Row) => ReactNode;
  onRowClick?: (row: Row) => void;
  empty?: ReactNode;
};

const renderCellValue = (value: unknown): ReactNode =>
  value == null || typeof value === "string" || typeof value === "number"
    ? value
    : typeof value === "boolean"
      ? String(value)
      : null;

function Table<Row extends Record<string, unknown>>({
  columns,
  rows,
  getRowKey,
  sort,
  onSortChange,
  mobileCard,
  onRowClick,
  empty = null,
}: TableProps<Row>) {
  if (!rows?.length) return empty;

  const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement | HTMLDivElement>, row: Row) => {
    if (!onRowClick) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick(row);
    }
  };

  return (
    <div className="w-full">
      <table className="hidden w-full border-collapse md:table">
        <thead>
          <tr className="border-b border-line">
            {columns.map((column) => {
              const active = sort?.field === column.key;
              const ariaSort = active
                ? sort?.direction === "asc"
                  ? "ascending"
                  : "descending"
                : "none";

              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={column.sortable ? ariaSort : undefined}
                  className={`px-3 py-2.5 text-left text-micro font-bold uppercase tracking-wide text-ink-3 ${
                    column.align === "right" ? "text-right" : ""
                  }`}
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      onClick={() => onSortChange?.(column.key)}
                      className="inline-flex items-center gap-1 uppercase tracking-wide"
                    >
                      {column.header}
                      {active ? (sort?.direction === "asc" ? "▲" : "▼") : "↕"}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={getRowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={
                onRowClick ? (event) => handleRowKeyDown(event, row) : undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
              className={`border-b border-line/70 transition-colors duration-150 last:border-0 ${
                onRowClick ? "cursor-pointer hover:bg-surface-2" : ""
              } ${index < 8 ? "motion-fade-in" : ""}`}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`px-3 py-3 text-body text-ink ${
                    column.align === "right" ? "text-right" : ""
                  }`}
                >
                  {column.render ? column.render(row) : renderCellValue(row[column.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col gap-2 md:hidden">
        {rows.map((row, index) => (
          <div
            key={getRowKey(row)}
            role={onRowClick ? "button" : undefined}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            onKeyDown={
              onRowClick ? (event) => handleRowKeyDown(event, row) : undefined
            }
            tabIndex={onRowClick ? 0 : undefined}
            className={`transition-colors duration-150 ${
              onRowClick ? "cursor-pointer" : ""
            } ${index < 8 ? "motion-fade-in" : ""}`}
          >
            {mobileCard ? mobileCard(row) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export default Table;

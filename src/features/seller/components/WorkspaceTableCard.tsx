
import type { ReactNode } from "react";
import type { TableColumn } from "@/shared/ui/Table";
import Card from "@/shared/ui/Card";
import Pagination from "@/shared/ui/Pagination";
import Skeleton from "@/shared/ui/Skeleton";
import Table from "@/shared/ui/Table";

type Row = Record<string, unknown>;
type WorkspaceTableCardProps = {
  columns: TableColumn<Row>[];
  rows: Row[];
  getRowKey: (row: Row) => string | number;
  mobileCard?: (row: Row) => ReactNode;
  empty?: ReactNode;
  loading: boolean;
  page: number;
  pageCount: number;
  total: number;
  perPage: number;
  onPageChange: (page: number) => void;
};

function WorkspaceTableCard({
  columns,
  rows,
  getRowKey,
  mobileCard,
  empty,
  loading,
  page,
  pageCount,
  total,
  perPage,
  onPageChange,
}: WorkspaceTableCardProps) {
  return (
    <Card bodyClassName="p-0">
      {loading ? (
        <div className="p-5">
          <Skeleton rows={6} />
        </div>
      ) : (
        <>
          <Table
            columns={columns}
            rows={rows}
            getRowKey={getRowKey}
            sort={{ field: "", direction: "asc" }}
            onSortChange={() => {}}
            empty={empty}
            mobileCard={mobileCard}
          />
          {rows.length > 0 && (
            <div className="border-t border-line px-5">
              <Pagination
                page={page}
                pageCount={pageCount}
                total={total}
                perPage={perPage}
                onPageChange={onPageChange}
              />
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export default WorkspaceTableCard;

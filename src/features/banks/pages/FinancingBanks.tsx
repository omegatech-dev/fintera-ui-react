import { useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { useToast } from "@/contexts/ToastContext";
import Button from "@/shared/ui/Button";
import Chip from "@/shared/ui/Chip";
import EmptyState from "@/shared/ui/EmptyState";
import ErrorState from "@/shared/ui/ErrorState";
import Skeleton from "@/shared/ui/Skeleton";
import Table from "@/shared/ui/Table";
import Toggle from "@/shared/ui/Toggle";
import type { TableColumn } from "@/shared/ui/Table";
import SettingsSection from "@/features/settings/components/SettingsSection";
import { financingBanksApi } from "../api";
import type { FinancingBank, FinancingBankPayload } from "../api";
import { useFinancingBanks } from "../hooks/useFinancingBanks";
import BankSheet from "../components/BankSheet";

const formatPercent = (value: unknown): string => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0%";
  return `${Number.isInteger(number) ? number : number.toFixed(2)}%`;
};

interface BankMobileCardProps {
  bank: FinancingBank;
  onEdit: (bank: FinancingBank) => void;
  onToggle: (bank: FinancingBank) => void;
  toggling: number | null;
}

function BankMobileCard({ bank, onEdit, onToggle, toggling }: BankMobileCardProps) {
  const { t } = useLocale();
  return (
    <div className="rounded-control border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-body font-semibold text-ink">
            {bank.name}
          </p>
          <p className="text-micro text-ink-3">
            {t("settings.banks.referencePercent")}:{" "}
            {formatPercent(bank.reference_down_payment_percent)}
          </p>
        </div>
        <Chip tone={bank.active ? "success" : "neutral"}>
          {bank.active
            ? t("settings.banks.active")
            : t("settings.banks.inactive")}
        </Chip>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-label text-ink-3">
          <span>{t("settings.banks.activeLabel")}</span>
          <Toggle
            checked={Boolean(bank.active)}
            onChange={() => onToggle(bank)}
            label={`${t("settings.banks.activeLabel")}: ${bank.name}`}
            disabled={toggling === bank.id}
          />
        </div>
        <Button size="sm" variant="secondary" onClick={() => onEdit(bank)}>
          {t("common.edit")}
        </Button>
      </div>
    </div>
  );
}

function FinancingBanks() {
  const { t } = useLocale();
  const { showToast } = useToast();
  const { banks, status, error, retry, refresh } = useFinancingBanks();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<FinancingBank | null>(null);
  const [toggling, setToggling] = useState<number | null>(null);

  const openCreate = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  const openEdit = (bank: FinancingBank) => {
    setEditing(bank);
    setSheetOpen(true);
  };

  const closeSheet = () => {
    if (!sheetOpen) return;
    setSheetOpen(false);
    setEditing(null);
  };

  const handleSubmit = async (payload: FinancingBankPayload) => {
    if (editing) {
      await financingBanksApi.update(editing.id, payload);
    } else {
      await financingBanksApi.create(payload);
    }
    showToast(
      editing ? t("settings.banks.updated") : t("settings.banks.created"),
      "success"
    );
    setSheetOpen(false);
    setEditing(null);
    refresh();
  };

  const handleToggle = async (bank: FinancingBank) => {
    setToggling(bank.id);
    try {
      await financingBanksApi.update(bank.id, { active: !bank.active });
      showToast(
        bank.active
          ? t("settings.banks.deactivated")
          : t("settings.banks.activated"),
        "success"
      );
      refresh();
    } catch (toggleError) {
      showToast(
        (toggleError instanceof Error ? toggleError.message : "") ||
          t("settings.banks.errorSave"),
        "error"
      );
    } finally {
      setToggling(null);
    }
  };

  const columns: TableColumn<FinancingBank>[] = [
    {
      key: "name",
      header: t("settings.banks.name"),
      render: (bank) => (
        <span className="text-body font-semibold text-ink">{bank.name}</span>
      ),
    },
    {
      key: "reference",
      header: t("settings.banks.referencePercent"),
      align: "right",
      render: (bank) => (
        <span className="font-semibold tabular-nums text-ink">
          {formatPercent(bank.reference_down_payment_percent)}
        </span>
      ),
    },
    {
      key: "active",
      header: t("settings.banks.status"),
      render: (bank) => (
        <Chip tone={bank.active ? "success" : "neutral"}>
          {bank.active
            ? t("settings.banks.active")
            : t("settings.banks.inactive")}
        </Chip>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (bank) => (
        <div className="flex items-center justify-end gap-3">
          <Toggle
            checked={Boolean(bank.active)}
            onChange={() => handleToggle(bank)}
            label={`${t("settings.banks.activeLabel")}: ${bank.name}`}
            disabled={toggling === bank.id}
          />
          <Button size="sm" variant="secondary" onClick={() => openEdit(bank)}>
            {t("common.edit")}
          </Button>
        </div>
      ),
    },
  ];

  // No column declares `sortable`, so the table has no sorting UI; Table's
  // required props are satisfied with inert values that never render.
  const noSort = { field: "", direction: "asc" } as const;
  const noopSortChange = () => {};

  return (
    <SettingsSection
      divider={false}
      title={t("settings.banks.title")}
      description={t("settings.banks.description")}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-micro text-ink-3">
          {t("settings.banks.count", { count: banks.length })}
        </p>
        <Button size="sm" onClick={openCreate}>
          {t("settings.banks.create")}
        </Button>
      </div>

      <div className="mt-4">
        {status === "loading" && (
          <div className="rounded-control border border-line p-4">
            <Skeleton rows={4} />
          </div>
        )}

        {status === "error" && (
          <ErrorState
            title={t("settings.banks.loadError")}
            description={
              (error instanceof Error ? error.message : "") ||
              t("settings.banks.loadErrorHint")
            }
            onRetry={retry}
          />
        )}

        {status === "ready" && banks.length === 0 && (
          <EmptyState
            title={t("settings.banks.emptyTitle")}
            description={t("settings.banks.emptyHint")}
            action={
              <Button size="sm" onClick={openCreate}>
                {t("settings.banks.create")}
              </Button>
            }
          />
        )}

        {status === "ready" && banks.length > 0 && (
          <Table
            columns={columns}
            rows={banks}
            getRowKey={(bank) => bank.id}
            sort={noSort}
            onSortChange={noopSortChange}
            mobileCard={(bank) => (
              <BankMobileCard
                bank={bank}
                onEdit={openEdit}
                onToggle={handleToggle}
                toggling={toggling}
              />
            )}
          />
        )}
      </div>

      <BankSheet
        open={sheetOpen}
        bank={editing}
        banks={banks}
        onClose={closeSheet}
        onSubmit={handleSubmit}
      />
    </SettingsSection>
  );
}

export default FinancingBanks;

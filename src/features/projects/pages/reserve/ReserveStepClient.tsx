
import type { ReactNode } from "react";
import MessageEditor from "@/shared/editor/MessageEditor";
import { useLocale } from "@/contexts/LocaleContext";
import { displayUserEmail } from "../../../users/utils/historicalEmail";
import SellerQuestion from "./SellerQuestion";
import ReserveSellerCard from "./ReserveSellerCard";
import ReserveStepFooter from "./ReserveStepFooter";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import Field from "@/shared/ui/Field";
import Input from "@/shared/ui/Input";
import SegmentedControl from "@/shared/ui/SegmentedControl";
import { isStaff } from "@/shared/auth/roles";
import { CheckIcon } from "./ReserveIcons";
import { formatCurrency } from "./reserveMath";

const initialsOf = (name: unknown): string =>
  String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "—";

function FicoBadge({ score }: { score: unknown }) {
  const { t } = useLocale();
  const fico = Math.round(Math.max(300, Math.min(850, Number(score))));
  const isExcellent = fico >= 750;
  const isGood = fico >= 670 && fico < 750;
  return (
    <span
      className={`shrink-0 rounded-chip px-2 py-0.5 text-micro font-bold ${
        isExcellent
          ? "bg-brand-soft text-brand-strong"
          : isGood
            ? "bg-warning-soft text-warning"
            : "bg-danger-soft text-danger"
      }`}
    >
      {t("reservations.sellerWizard.fico", { score: fico })}
    </span>
  );
}

/** Client record as surfaced by the user search endpoint. */
export type ReserveClientRecord = {
  id?: string | number;
  full_name?: string | null;
  name?: string | null;
  phone?: string | null;
  identity?: string | null;
  rtn?: string | null;
  email?: string | null;
  historical_client?: boolean | null;
  credit_score?: unknown;
  role?: string | null;
};

type ChipTone = "success" | "warning" | "danger" | "info" | "violet" | "neutral";

type ReserveStepClientProps = {
  lot?: { name?: string | null; price?: unknown } | null;
  lotMeta?: ReactNode;
  lotStatusTone?: ChipTone;
  lotStatusLabel?: string | null;
  currency: string;
  holdHours?: string | number;
  userMode: string;
  switchMode: (mode: string) => void;
  userQuery: string;
  onQueryChange: (query: string) => void;
  userResults: ReserveClientRecord[];
  selectedUser?: ReserveClientRecord | null;
  errors: Record<string, string | undefined>;
  onClearSelectedUser: () => void;
  onUserSelect: (user: ReserveClientRecord) => void;
  onLoadMore: () => void;
  currentPage: number;
  totalPages: number;
  isLoading: boolean;
  fullName: string;
  phone: string;
  identity: string;
  rtn: string;
  email: string;
  onFieldChange: (field: string, value: string) => void;
  onClearFieldError: (field: string) => void;
  sellers: Record<string, unknown>[];
  sellersLoading: boolean;
  sellersError?: string | null;
  sellerMode: string;
  selectedSeller?: Record<string, unknown> | null;
  onSellerModeChange: (mode: string, seller: Record<string, unknown> | null) => void;
  isSeller: boolean;
  currentUser?: ReserveClientRecord | null;
  note: string;
  onNoteChange: (value: string) => void;
};

function ReserveStepClient({
  lot,
  lotMeta,
  lotStatusTone,
  lotStatusLabel,
  currency,
  holdHours,
  userMode,
  switchMode,
  userQuery,
  onQueryChange,
  userResults,
  selectedUser,
  errors,
  onClearSelectedUser,
  onUserSelect,
  onLoadMore,
  currentPage,
  totalPages,
  isLoading,
  fullName,
  phone,
  identity,
  rtn,
  email,
  onFieldChange,
  onClearFieldError,
  sellers,
  sellersLoading,
  sellersError,
  sellerMode,
  selectedSeller,
  onSellerModeChange,
  isSeller,
  currentUser,
  note,
  onNoteChange,
}: ReserveStepClientProps) {
  const { t } = useLocale();
  const canSeeCredit = isStaff(currentUser?.role);
  const clientName = selectedUser?.full_name || fullName || "";
  const clientInitials = initialsOf(clientName);
  const lotTitle = lot?.name || t("reservations.lot");
  const priceLabel = formatCurrency(lot?.price, currency);

  return (
    <Card bodyClassName="flex flex-col gap-[18px] p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-section font-bold text-ink">
          {t("reservations.sellerWizard.clientTitle")}
        </h2>
        <p className="text-body font-medium text-ink-3">
          {t("reservations.sellerWizard.clientSubtitle")}
        </p>
      </div>

      <section className="flex flex-col gap-2">
        <p className="text-label font-bold text-ink-2">
          {t("reservations.sellerWizard.lotSection")}
        </p>
        <div className="flex flex-wrap items-center gap-3 rounded-control border border-brand-faint-border bg-brand-faint px-3.5 py-2.5">
          <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-brand text-white">
            <CheckIcon className="h-3 w-3" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-label font-semibold text-ink">
              {lotTitle}
            </p>
            {lotMeta && (
              <p className="truncate text-micro font-medium text-ink-3">
                {lotMeta}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-label font-bold tabular-nums text-ink">
              {priceLabel}
            </span>
            {lotStatusLabel && (
              <Chip tone={lotStatusTone}>{lotStatusLabel}</Chip>
            )}
          </div>
        </div>
        <p className="text-micro font-medium text-ink-3">
          {t("reservations.sellerWizard.lotFixedHint", { hours: holdHours })}
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-label font-bold text-ink-2">
          {t("reservations.sellerWizard.clientSection")}
        </p>

        <SegmentedControl
          value={userMode}
          onChange={switchMode}
          options={[
            { value: "search", label: t("reservations.search") },
            { value: "create", label: t("reservations.new") },
          ]}
        />

        {userMode === "search" ? (
          <div className="flex flex-col gap-2">
            {!selectedUser ? (
              <div className="relative flex flex-col gap-2">
                <Field
                  label={t("reservations.searchExistingClient")}
                  error={errors.search}
                >
                  <Input
                    type="text"
                    value={userQuery}
                    onChange={(event) => onQueryChange(event.target.value)}
                    placeholder={t("reservations.searchByNamePhoneEmail")}
                    invalid={!!errors.search}
                  />
                </Field>

                {userResults.length > 0 && (
                  <div className="max-h-80 overflow-y-auto rounded-card border border-line bg-surface shadow-pop">
                    {userResults.map((user: ReserveClientRecord) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => onUserSelect(user)}
                        className="w-full border-b border-line px-4 py-3 text-left transition-colors last:border-0 hover:bg-brand-soft"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-body font-bold text-ink">
                                {user.full_name}
                              </p>
                              {user.historical_client && (
                                <Chip tone="neutral" className="uppercase">
                                  {t("users.historical")}
                                </Chip>
                              )}
                            </div>
                            <p className="truncate text-micro text-ink-3">
                              {displayUserEmail(user, t)} · {user.phone}
                            </p>
                          </div>
                          {canSeeCredit && user.credit_score !== undefined && (
                            <FicoBadge score={user.credit_score} />
                          )}
                        </div>
                      </button>
                    ))}
                    {currentPage < totalPages && (
                      <button
                        type="button"
                        onClick={onLoadMore}
                        className="w-full bg-surface-2 py-3 text-micro font-bold uppercase tracking-wide text-ink-3 transition-colors hover:bg-line disabled:opacity-50"
                        disabled={isLoading}
                      >
                        {isLoading
                          ? t("reservations.loading")
                          : t("reservations.loadMore")}
                      </button>
                    )}
                  </div>
                )}

                {userQuery.length > 0 && userQuery.length <= 2 && (
                  <p className="text-micro text-ink-3">
                    {t("reservations.searchMinChars")}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 rounded-control border border-line bg-surface-2 px-3.5 py-3">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-info-soft text-label font-bold text-info"
                >
                  {clientInitials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-body font-bold text-ink">
                      {selectedUser.full_name}
                    </p>
                    {selectedUser.historical_client && (
                      <Chip tone="neutral" className="uppercase">
                        {t("users.historical")}
                      </Chip>
                    )}
                    {canSeeCredit &&
                      selectedUser.credit_score !== undefined && (
                        <FicoBadge score={selectedUser.credit_score} />
                      )}
                  </div>
                  <p className="truncate text-micro text-ink-3">
                    {selectedUser.phone || "—"} ·{" "}
                    {selectedUser.identity || "—"}
                  </p>
                  <p className="truncate text-micro text-ink-3">
                    {displayUserEmail(selectedUser, t)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClearSelectedUser}
                  className="shrink-0 text-label font-semibold text-brand transition-colors hover:text-brand-strong"
                >
                  {t("reservations.sellerWizard.change")}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field
              label={t("reservations.fullName")}
              required
              error={errors.fullName}
            >
              <Input
                value={fullName}
                onChange={(event) => {
                  onFieldChange("fullName", event.target.value);
                  onClearFieldError("fullName");
                }}
                invalid={!!errors.fullName}
              />
            </Field>

            <Field
              label={t("reservations.phone")}
              required
              error={errors.phone}
            >
              <Input
                type="tel"
                value={phone}
                onChange={(event) => {
                  onFieldChange("phone", event.target.value);
                  onClearFieldError("phone");
                }}
                invalid={!!errors.phone}
              />
            </Field>

            <Field
              label={t("reservations.identity")}
              required
              error={errors.identity}
            >
              <Input
                value={identity}
                inputMode="numeric"
                placeholder={t("users.identityPlaceholder")}
                onChange={(event) => {
                  onFieldChange("identity", event.target.value);
                  onClearFieldError("identity");
                }}
                invalid={!!errors.identity}
              />
            </Field>

            <Field
              label={t("reservations.rtn")}
              required
              error={errors.rtn}
            >
              <Input
                value={rtn}
                inputMode="numeric"
                placeholder={t("users.rtnPlaceholder")}
                onChange={(event) => {
                  onFieldChange("rtn", event.target.value);
                  onClearFieldError("rtn");
                }}
                invalid={!!errors.rtn}
              />
            </Field>

            <div className="md:col-span-2">
              <Field label={t("reservations.email")}>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) =>
                    onFieldChange("email", event.target.value)
                  }
                />
              </Field>
            </div>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2 border-t border-line pt-5">
        {isSeller ? (
          <ReserveSellerCard seller={currentUser} isSeller />
        ) : (
          <>
            <SellerQuestion
              sellers={sellers}
              loading={sellersLoading}
              error={sellersError}
              mode={sellerMode}
              selectedSellerId={
                selectedSeller?.id === undefined || selectedSeller?.id === null
                  ? null
                  : String(selectedSeller.id)
              }
              onModeChange={onSellerModeChange}
            />
            {errors.seller && (
              <p role="alert" className="text-micro font-medium text-danger">
                {errors.seller}
              </p>
            )}
          </>
        )}
      </section>

      <section className="flex flex-col gap-1.5">
        <p className="text-label font-semibold text-ink-2">
          {t("reservations.sellerWizard.notesLabel")}
        </p>
        <div className="overflow-hidden rounded-control border border-line-strong focus-within:border-brand">
          <MessageEditor
            onTextChange={onNoteChange}
            placeholder={t("reservations.sellerWizard.notesPlaceholder")}
            value={note}
          />
        </div>
      </section>

      <ReserveStepFooter
        note={t("reservations.sellerWizard.planNextStep")}
        holdHours={holdHours}
      />
    </Card>
  );
}

export default ReserveStepClient;

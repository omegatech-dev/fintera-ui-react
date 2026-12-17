import { formatDate, money } from "./format";

type Translator = (key: string, params?: Record<string, string | number>) => string;
export type PaymentAccount = { bank_name?: string; account_number?: string; beneficiary_name?: string };
type ReminderRow = {
  installmentLabel?: string;
  lotName?: string;
  projectName?: string;
  amount?: number | string;
  lateFee?: number | string;
  status?: string;
  clientName?: string;
  dueDate?: string;
};

const accountLine = (account: PaymentAccount) => {
  const parts = [
    account?.bank_name,
    account?.account_number,
    account?.beneficiary_name,
  ].filter(Boolean);
  return parts.length ? `• ${parts.join(" · ")}` : "";
};

const formatAccountsForMessage = (accounts: PaymentAccount[] | null | undefined) =>
  (Array.isArray(accounts) ? accounts : [])
    .map(accountLine)
    .filter(Boolean)
    .join("\n");

export const composeReminderMessage = ({ t, row, accounts }: { t: Translator; row: ReminderRow; accounts: PaymentAccount[] }) => {
  const installment = row?.installmentLabel || t("seller.installment");
  const lot = [row?.lotName, row?.projectName].filter(Boolean).join(" · ");
  const amount = money(row?.amount);
  const mora = Number(row?.lateFee || 0);
  const base = Number(row?.amount || 0) - mora;
  const accountText =
    formatAccountsForMessage(accounts) || t("sellerHome.whatsappNoAccounts");

  if (row?.status === "overdue") {
    return t("sellerHome.whatsappReminderOverdue", {
      name: row?.clientName || "",
      installment,
      lot,
      due: formatDate(row?.dueDate),
      amount,
      moraDetail:
        mora > 0
          ? t("sellerHome.whatsappMoraDetail", {
              installment: money(base),
              mora: money(mora),
            })
          : "",
      accounts: accountText,
    });
  }

  return t("sellerHome.whatsappReminder", {
    name: row?.clientName || "",
    installment,
    lot,
    amount,
    accounts: accountText,
  });
};

export const composeShareMessage = ({ t, sellerName, url, appName }: { t: Translator; sellerName: string; url: string; appName: string }) =>
  t("sellerHome.whatsappShare", {
    seller: sellerName || "",
    url: url || "",
    appName: appName || "",
  });

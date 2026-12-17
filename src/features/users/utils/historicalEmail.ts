const HISTORICAL_EMAIL_DOMAIN = "@fintera.local";

type UserEmail = {
  historical_client?: boolean | null;
  email?: string | null;
};

export const isHistoricalPlaceholderEmail = (user: UserEmail | undefined) =>
  Boolean(user?.historical_client) &&
  String(user?.email || "")
    .toLowerCase()
    .endsWith(HISTORICAL_EMAIL_DOMAIN);

export const displayUserEmail = (user: UserEmail | undefined, t: (key: string) => string) =>
  isHistoricalPlaceholderEmail(user)
    ? t("users.noEmail")
    : user?.email || "—";

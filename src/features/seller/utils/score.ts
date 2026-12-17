export const NEW_SELLER_SCORE = 100;

const normalize = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") {
    return NEW_SELLER_SCORE;
  }
  const score = Number(value);
  return Number.isNaN(score) ? NEW_SELLER_SCORE : score;
};

export const isNewSellerScore = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === "";

export const scoreLevel = (value: string | number | null | undefined) => {
  const score = normalize(value);
  if (score >= 85) return "high";
  if (score >= 60) return "medium";
  return "low";
};

export const scoreTone = (level: string): "success" | "warning" | "danger" => {
  if (level === "high") return "success";
  if (level === "medium") return "warning";
  return "danger";
};

export const scoreLabel = (
  t: (key: string) => string,
  value: string | number | null | undefined
) =>
  isNewSellerScore(value) ? t("score.new") : t(`score.${scoreLevel(value)}`);

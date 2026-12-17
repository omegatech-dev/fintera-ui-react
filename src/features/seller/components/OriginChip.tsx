import { useLocale } from "@/contexts/LocaleContext";
import Chip from "@/shared/ui/Chip";

const ORIGIN_TONES: Record<string, "info" | "success" | "neutral"> = {
  referral: "info",
  direct: "success",
  historical: "neutral",
};

interface OriginChipProps {
  origin: string;
}

function OriginChip({ origin }: OriginChipProps) {
  const { t } = useLocale();
  const key = String(origin || "").toLowerCase();

  if (!ORIGIN_TONES[key]) {
    return <span className="text-ink-3">—</span>;
  }

  return <Chip tone={ORIGIN_TONES[key]}>{t(`origin.${key}`)}</Chip>;
}

export default OriginChip;

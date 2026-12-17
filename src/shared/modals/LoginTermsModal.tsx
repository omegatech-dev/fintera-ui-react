import { useEffect, useMemo, useRef } from "react";
import { useLocale } from "../../contexts/LocaleContext";
import { useGeneralSettings } from "../../contexts/generalSettings";
import { useBranding } from "../../contexts/branding";
import { formatDate } from "../utils/formatters";
import { containsHtml } from "../utils/sanitizeHtml";
import {
  replaceAppName,
  replaceAppNameInHtml,
} from "../utils/brandTokens";
import RichTextContent from "../editor/RichTextContent";
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import enTranslations from "../../locales/en.json";
import esTranslations from "../../locales/es.json";

function LoginTermsModal({
  isActive,
  onClose,
}: {
  isActive: boolean;
  onClose: () => void;
}) {
  const { t, locale } = useLocale();
  const { settings } = useGeneralSettings();
  const { branding } = useBranding();
  const appName = branding.app_name;
  const tTerms = (key: string) => t(key, { appName });
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isActive) return undefined;
    const region = scrollRef.current;
    if (!region) return undefined;
    region.focus({ preventScroll: true });

    const handleScrollKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable
      ) {
        return;
      }
      // Focus inside the region scrolls natively; this handles focus that
      // has moved to the dialog footer or another control outside it.
      if (region.contains(target)) return;

      let next: number;
      switch (event.key) {
        case "ArrowDown":
          next = region.scrollTop + 40;
          break;
        case "ArrowUp":
          next = region.scrollTop - 40;
          break;
        case "PageDown":
          next = region.scrollTop + region.clientHeight * 0.9;
          break;
        case "PageUp":
          next = region.scrollTop - region.clientHeight * 0.9;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = region.scrollHeight;
          break;
        default:
          return;
      }
      event.preventDefault();
      const maxScroll = Math.max(0, region.scrollHeight - region.clientHeight);
      region.scrollTop = Math.min(maxScroll, Math.max(0, next));
    };

    document.addEventListener("keydown", handleScrollKey);
    return () => document.removeEventListener("keydown", handleScrollKey);
  }, [isActive]);

  const currentDate = useMemo(
    () =>
      new Date().toLocaleDateString(locale === "es" ? "es" : "en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    [locale]
  );
  // Closed modals render nothing through Dialog; bail before building the
  // section list, cloning custom terms and parsing HTML on every sign-in
  // keystroke.
  if (!isActive) return null;

  const effectiveDate = settings.terms_effective_date
    ? formatDate(settings.terms_effective_date)
    : currentDate;

  const getTranslationArray = (key: string): string[] => {
    const keys = key.split(".");
    const translations = locale === "es" ? esTranslations : enTranslations;
    const value = keys.reduce<unknown>((current, k) => {
      if (current === null || typeof current !== "object") return undefined;
      return Object.hasOwn(current, k)
        ? (current as Record<string, unknown>)[k]
        : undefined;
    }, translations);
    return Array.isArray(value)
      ? value.map((point) => String(replaceAppName(String(point), appName)))
      : [];
  };

  const rawCustomContent =
    locale === "en"
      ? String(settings.terms_content_en || "").trim()
      : String(settings.terms_content_es || "").trim();
  const hasCustomContent = rawCustomContent.length > 0;
  const hasCustomHtml = containsHtml(rawCustomContent);
  const customContent: string = hasCustomHtml
    ? String(replaceAppNameInHtml(rawCustomContent, appName))
    : String(replaceAppName(rawCustomContent, appName));
  const customParagraphs = hasCustomContent && !hasCustomHtml
    ? customContent
        .split(/\n{2,}/)
        .map((paragraph: string) => paragraph.trim())
        .filter(Boolean)
    : [];

  const sections: Array<{ title: string; body?: string; points?: string[] }> = [
    {
      title: tTerms("termsAndConditions.sections.acceptanceTitle"),
      body: tTerms("termsAndConditions.sections.acceptance"),
    },
    {
      title: tTerms("termsAndConditions.sections.descriptionTitle"),
      body: tTerms("termsAndConditions.sections.description"),
    },
    {
      title: tTerms("termsAndConditions.sections.accountRegistrationTitle"),
      points: getTranslationArray(
        "termsAndConditions.sections.accountRegistration.points"
      ),
    },
    {
      title: tTerms("termsAndConditions.sections.useOfPlatformTitle"),
      body: tTerms("termsAndConditions.sections.useOfPlatform"),
    },
    {
      title: tTerms("termsAndConditions.sections.feesAndPaymentsTitle"),
      body: tTerms("termsAndConditions.sections.feesAndPayments"),
    },
    {
      title: tTerms("termsAndConditions.sections.notificationsTitle"),
      body: tTerms("termsAndConditions.sections.notifications.intro"),
      points: getTranslationArray("termsAndConditions.sections.notifications.points"),
    },
    {
      title: tTerms("termsAndConditions.sections.privacyPolicyTitle"),
      body: tTerms("termsAndConditions.sections.privacyPolicy"),
    },
    {
      title: tTerms("termsAndConditions.sections.limitationOfLiabilityTitle"),
      body: tTerms("termsAndConditions.sections.limitationOfLiability"),
    },
    {
      title: tTerms("termsAndConditions.sections.accountSuspensionTitle"),
      body: tTerms("termsAndConditions.sections.accountSuspension"),
    },
    {
      title: tTerms("termsAndConditions.sections.amendmentsTitle"),
      body: tTerms("termsAndConditions.sections.amendments"),
    },
  ];

  const contactRows: Array<[string, string]> = ([
    ["legalName", settings.legal_name],
    ["email", settings.support_email],
    ["phone", settings.support_whatsapp],
    ["address", settings.legal_address],
  ] as Array<[string, string]>).filter(([, value]) => Boolean(value));

  return (
    <Dialog
      open={Boolean(isActive)}
      onClose={onClose}
      title={tTerms("termsAndConditions.title")}
      description={`${tTerms("termsAndConditions.lastUpdated")}: ${effectiveDate}`}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t("common.close")}
        </Button>
      }
      className="max-h-[90vh]"
    >
      <div
        ref={scrollRef}
        role="region"
        aria-label={tTerms("termsAndConditions.title")}
        className="max-h-[60vh] space-y-4 overflow-y-auto pr-1 text-body text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        tabIndex={-1}
      >
        <p>{tTerms("termsAndConditions.sections.welcome")}</p>

        {hasCustomContent ? (
          hasCustomHtml ? (
            <RichTextContent html={customContent} className="text-body text-ink-2" />
          ) : (
            <div className="space-y-3">
              {customParagraphs.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>
          )
        ) : (
          sections.map((section, index) => (
            <section key={index}>
              <h3 className="mb-1 text-body font-semibold text-ink">
                {index + 1}. {section.title}
              </h3>
              {section.body && (
                <p className="text-body leading-relaxed">{section.body}</p>
              )}
              {section.points && section.points.length > 0 && (
                <ul className="mt-1 space-y-1">
                  {section.points.map((point, pointIndex) => (
                    <li key={pointIndex} className="flex items-start gap-2">
                      <span className="mt-0.5 text-brand-strong">•</span>
                      <span className="leading-relaxed">{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))
        )}

        <section>
          <h3 className="mb-1 text-body font-semibold text-ink">
            {hasCustomContent
              ? t("termsAndConditions.sections.contactInformationTitle")
              : `11. ${t("termsAndConditions.sections.contactInformationTitle")}`}
          </h3>
          <p className="text-body leading-relaxed">
            {t("termsAndConditions.sections.contactInformation.content")}
          </p>
          <div className="mt-1 space-y-1">
            {contactRows.map(([key, value]) => (
              <p key={key}>
                <span className="font-semibold text-ink">
                  {t(`termsAndConditions.sections.contactInformation.${key}`)}:{" "}
                </span>
                {value}
              </p>
            ))}
            {settings.website && (
              <p>
                <span className="font-semibold text-ink">
                  {t("termsAndConditions.sections.contactInformation.website")}:{" "}
                </span>
                <a
                  href={settings.website}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-strong hover:underline"
                >
                  {settings.website}
                </a>
              </p>
            )}
          </div>
        </section>

        <p className="border-t border-line pt-3 text-micro text-ink-3">
          {tTerms("termsAndConditions.footerNote")}
        </p>
      </div>
    </Dialog>
  );
}

export default LoginTermsModal;

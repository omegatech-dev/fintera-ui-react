const digitsOnly = (value: unknown): string => String(value ?? "").replace(/[^\d]/g, "");

export const normalizeWhatsAppPhone = (value: unknown): string => digitsOnly(value);

type WhatsAppMessage = { phone?: string | number | null; text: string };

export const buildWhatsAppUrl = ({ phone, text }: WhatsAppMessage): string => {
  const encodedText = encodeURIComponent(String(text ?? "").trim());
  const number = normalizeWhatsAppPhone(phone);
  return number
    ? `https://wa.me/${number}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
};

export const openWhatsApp = ({
  phone,
  text,
  open = (url: string) => window.open(url, "_blank", "noopener,noreferrer"),
}: WhatsAppMessage & { open?: (url: string) => Window | null }): boolean => {
  if (!String(text ?? "").trim()) return false;
  open(buildWhatsAppUrl({ phone, text }));
  return true;
};

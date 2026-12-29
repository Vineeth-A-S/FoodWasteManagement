/**
 * Helpers for validating, formatting, and opening WhatsApp contact numbers.
 */

export function extractDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

export function isValidWhatsAppNumber(value) {
  const digits = extractDigits(value);
  return digits.length >= 8 && digits.length <= 15;
}

/**
 * Build a click-to-chat WhatsApp URL (`https://wa.me/...`).
 * If the user entered a bare 10-digit number without a leading "+",
 * assume India (+91) to match the app's default region.
 */
export function buildWhatsAppUrl(rawNumber, message = "") {
  const trimmed = String(rawNumber || "").trim();
  let digits = extractDigits(trimmed);
  if (!digits) return "";
  if (!trimmed.startsWith("+") && digits.length === 10) {
    digits = `91${digits}`;
  }
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

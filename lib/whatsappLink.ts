export const MAX_SAFE_WHATSAPP_URL_CHARS = 1800;

const E164_DIGITS_REGEX = /^\d{10,15}$/;

export function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  if (digits.startsWith('00') && digits.length > 12) {
    return digits.slice(2);
  }
  return digits;
}

export interface WhatsAppLinkResult {
  url: string;
  normalizedPhone: string | null;
  isEmptyPhone: boolean;
  isInvalidPhone: boolean;
  isTooLong: boolean;
  messageLength: number;
}

export function buildWhatsAppLink(
  rawPhone: string,
  message: string
): WhatsAppLinkResult {
  const trimmedPhone = (rawPhone || '').trim();
  const safeMessage = message || '';
  const encodedText = encodeURIComponent(safeMessage);
  const isTooLong = safeMessage.length > MAX_SAFE_WHATSAPP_URL_CHARS;

  if (!trimmedPhone) {
    return {
      url: `https://wa.me/?text=${encodedText}`,
      normalizedPhone: null,
      isEmptyPhone: true,
      isInvalidPhone: false,
      isTooLong,
      messageLength: safeMessage.length,
    };
  }

  const normalized = normalizeWhatsAppPhone(trimmedPhone);
  const valid = E164_DIGITS_REGEX.test(normalized);

  if (valid) {
    return {
      url: `https://wa.me/${normalized}?text=${encodedText}`,
      normalizedPhone: normalized,
      isEmptyPhone: false,
      isInvalidPhone: false,
      isTooLong,
      messageLength: safeMessage.length,
    };
  }

  return {
    url: `https://wa.me/?text=${encodedText}`,
    normalizedPhone: null,
    isEmptyPhone: false,
    isInvalidPhone: true,
    isTooLong,
    messageLength: safeMessage.length,
  };
}

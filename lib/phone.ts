const E164_DIGITS_REGEX = /^\d{10,15}$/;

export function normalizePhone(rawPhone: string): string {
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

export function isValidE164Digits(digits: string): boolean {
  return E164_DIGITS_REGEX.test(digits);
}

export function normalizeAndValidatePhone(rawPhone: string): string | null {
  const normalized = normalizePhone(rawPhone);
  return isValidE164Digits(normalized) ? normalized : null;
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const normalized = normalizeAndValidatePhone(rawPhone);
  const encodedText = encodeURIComponent(message || '');
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

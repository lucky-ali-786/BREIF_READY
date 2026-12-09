import type { ExtractedLocalContacts, MaskedPiiItem, PiiMaskResult } from './types';

interface RawMatch {
  type: 'email' | 'upi' | 'phone' | 'link';
  original: string;
  startIndex: number;
  endIndex: number;
}

const UPI_HANDLE_SUFFIXES =
  '(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|upi|paytm|icici|hdfcbank|sbi|kotak|axisbank|fbl|indus|airtel|jio|apl|rapl|freecharge|slice|jupiteraxis|fam|naviaxis|ptaxis|pthdfc|ptsbi|ptyes)';

const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

const UPI_REGEX = new RegExp(
  `\\b[A-Za-z0-9._-]{2,}@${UPI_HANDLE_SUFFIXES}\\b`,
  'gi'
);

const PRIVATE_LINK_REGEX =
  /\b(?:https?:\/\/[^\s<>"']+|wa\.me\/\d{8,15})\b/gi;

const PHONE_REGEX =
  /(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\b0)?(?:\d[\s.-]?){10,12}\b|\b(?:\+91[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}\b/g;

function overlaps(a: RawMatch, b: RawMatch): boolean {
  return a.startIndex < b.endIndex && b.startIndex < a.endIndex;
}

function isLikelyPhoneNumber(candidate: string): boolean {
  const digits = candidate.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return false;
  if (/^\d{4}[-/]\d{2}[-/]\d{2}$/.test(candidate.trim())) return false;
  return true;
}

export function normalizePhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^0[6-9]/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  if (digits.startsWith('00') && digits.length > 12) {
    return digits.slice(2);
  }
  return digits;
}

export function maskPiiLocally(rawText: string): PiiMaskResult {
  const emptyContacts: ExtractedLocalContacts = {
    emails: [],
    phones: [],
    normalizedWhatsAppPhones: [],
    upis: [],
    links: [],
  };

  if (!rawText) {
    return {
      maskedText: '',
      maskedItems: [],
      contacts: emptyContacts,
      counts: { phone: 0, email: 0, upi: 0, link: 0, total: 0 },
    };
  }

  const collected: RawMatch[] = [];

  for (const match of rawText.matchAll(PRIVATE_LINK_REGEX)) {
    if (match.index === undefined) continue;
    collected.push({
      type: 'link',
      original: match[0],
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    });
  }

  for (const match of rawText.matchAll(EMAIL_REGEX)) {
    if (match.index === undefined) continue;
    const candidate: RawMatch = {
      type: 'email',
      original: match[0],
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    };
    if (!collected.some((existing) => overlaps(existing, candidate))) {
      collected.push(candidate);
    }
  }

  for (const match of rawText.matchAll(UPI_REGEX)) {
    if (match.index === undefined) continue;
    const candidate: RawMatch = {
      type: 'upi',
      original: match[0],
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    };
    if (!collected.some((existing) => overlaps(existing, candidate))) {
      collected.push(candidate);
    }
  }

  for (const match of rawText.matchAll(PHONE_REGEX)) {
    if (match.index === undefined) continue;
    const text = match[0].trim();
    if (!isLikelyPhoneNumber(text)) continue;
    const leadingOffset = match[0].indexOf(text);
    const startIndex = match.index + leadingOffset;
    const candidate: RawMatch = {
      type: 'phone',
      original: text,
      startIndex,
      endIndex: startIndex + text.length,
    };
    if (!collected.some((existing) => overlaps(existing, candidate))) {
      collected.push(candidate);
    }
  }

  collected.sort((a, b) => a.startIndex - b.startIndex);

  const counters = { phone: 0, email: 0, upi: 0, link: 0 };
  const contacts: ExtractedLocalContacts = {
    emails: [],
    phones: [],
    normalizedWhatsAppPhones: [],
    upis: [],
    links: [],
  };
  const maskedItems: MaskedPiiItem[] = [];
  let cursor = 0;
  let maskedText = '';

  for (const item of collected) {
    counters[item.type] += 1;
    const prefix =
      item.type === 'phone'
        ? 'PHONE'
        : item.type === 'email'
          ? 'EMAIL'
          : item.type === 'upi'
            ? 'UPI'
            : 'LINK';
    const placeholder = `[${prefix}_${counters[item.type]}]`;

    maskedText += rawText.slice(cursor, item.startIndex) + placeholder;
    cursor = item.endIndex;

    if (item.type === 'email' && !contacts.emails.includes(item.original)) {
      contacts.emails.push(item.original);
    } else if (item.type === 'phone') {
      if (!contacts.phones.includes(item.original)) {
        contacts.phones.push(item.original);
      }
      const norm = normalizePhoneForWhatsApp(item.original);
      if (norm && !contacts.normalizedWhatsAppPhones.includes(norm)) {
        contacts.normalizedWhatsAppPhones.push(norm);
      }
    } else if (item.type === 'upi' && !contacts.upis.includes(item.original)) {
      contacts.upis.push(item.original);
    } else if (item.type === 'link' && !contacts.links.includes(item.original)) {
      contacts.links.push(item.original);
    }

    maskedItems.push({
      type: item.type,
      placeholder,
      original: item.original,
      startIndex: item.startIndex,
      endIndex: item.endIndex,
    });
  }

  maskedText += rawText.slice(cursor);

  return {
    maskedText,
    maskedItems,
    contacts,
    counts: {
      phone: counters.phone,
      email: counters.email,
      upi: counters.upi,
      link: counters.link,
      total: maskedItems.length,
    },
  };
}

export function restoreMaskedQuote(
  quote: string,
  maskedItems: MaskedPiiItem[]
): string {
  let restored = quote;
  for (const item of maskedItems) {
    if (restored.includes(item.placeholder)) {
      restored = restored.split(item.placeholder).join(item.original);
    }
  }
  return restored;
}

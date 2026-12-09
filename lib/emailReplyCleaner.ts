const HTML_ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  hellip: '...',
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower in HTML_ENTITY_MAP) {
      return HTML_ENTITY_MAP[lower];
    }
    if (lower.startsWith('#x')) {
      const code = Number.parseInt(lower.slice(2), 16);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
    } else if (lower.startsWith('#')) {
      const code = Number.parseInt(lower.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
    }
    return full;
  });
}

export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  let text = html.replace(/\r\n?/g, '\n');

  text = text.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  text = text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '');
  text = text.replace(/<div\b[^>]*class=["'][^"']*gmail_quote[^"']*["'][^>]*>[\s\S]*$/gi, '');
  text = text.replace(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi, '');

  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(p|div|li|tr|h[1-6]|section|article)>/gi, '\n');
  text = text.replace(/<li\b[^>]*>/gi, '- ');
  text = text.replace(/<hr\b[^>]*>/gi, '\n');
  text = text.replace(/<[^>]+>/g, '');

  text = decodeHtmlEntities(text);
  return text.replace(/\u00A0/g, ' ');
}

const ORIGINAL_MESSAGE_RE = /^-{2,}\s*(?:Original Message|Forwarded message)\s*-{2,}\s*$/i;
const OUTLOOK_DIVIDER_RE = /^_{10,}\s*$/;
const OUTLOOK_FROM_RE = /^From:\s+\S+/i;
const OUTLOOK_HEADER_FOLLOWUP_RE = /^(?:Sent|Date|To|Cc|Subject):\s+/i;
const SIGNATURE_DELIMITER_RE = /^--\s*$/;
const MOBILE_SIGNATURE_RE =
  /^(?:Sent from my (?:iPhone|iPad|iPod|Android|Galaxy|Pixel|Samsung|OnePlus|Xiaomi|Huawei|BlackBerry|Windows Phone|mobile device)\b.*|Sent from (?:Mail for Windows|Outlook for (?:iOS|Android)|Yahoo Mail|Proton Mail|Spark|BlueMail).*|Get Outlook for (?:iOS|Android)\b.*|Sent via [A-Za-z0-9 ._-]{2,40})$/i;

function isGmailOrAppleReplyHeader(lines: string[], index: number): boolean {
  const first = lines[index].trim();
  if (!/^On\s+.+/i.test(first)) return false;

  const combinedCandidates = [first];
  if (index + 1 < lines.length) {
    combinedCandidates.push(`${first} ${lines[index + 1].trim()}`);
  }
  if (index + 2 < lines.length) {
    combinedCandidates.push(
      `${first} ${lines[index + 1].trim()} ${lines[index + 2].trim()}`
    );
  }

  for (const candidate of combinedCandidates) {
    if (
      /^On\s+.{4,260}\bwrote:\s*$/i.test(candidate) &&
      (/\d/.test(candidate) ||
        /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i.test(
          candidate
        ) ||
        /@/.test(candidate))
    ) {
      return true;
    }
  }
  return false;
}

function isOutlookHeaderBlock(lines: string[], index: number): boolean {
  if (!OUTLOOK_FROM_RE.test(lines[index].trim())) return false;
  let matchedFollowups = 0;
  for (let offset = 1; offset <= 4 && index + offset < lines.length; offset++) {
    const nextLine = lines[index + offset].trim();
    if (!nextLine) continue;
    if (OUTLOOK_HEADER_FOLLOWUP_RE.test(nextLine)) {
      matchedFollowups += 1;
    }
  }
  return matchedFollowups >= 2;
}

export interface CleanEmailReplyInput {
  text?: string | null;
  html?: string | null;
}

export function cleanEmailReply(input: CleanEmailReplyInput): string {
  const rawSource =
    input.text && input.text.trim().length > 0
      ? input.text
      : input.html
        ? stripHtmlToPlainText(input.html)
        : '';

  if (!rawSource.trim()) return '';

  const normalized = rawSource.replace(/\r\n?/g, '\n').replace(/\u00A0/g, ' ');
  const lines = normalized.split('\n');
  const kept: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (ORIGINAL_MESSAGE_RE.test(trimmed)) {
      break;
    }

    if (OUTLOOK_DIVIDER_RE.test(trimmed)) {
      break;
    }

    if (isGmailOrAppleReplyHeader(lines, i)) {
      break;
    }

    if (isOutlookHeaderBlock(lines, i)) {
      break;
    }

    if (SIGNATURE_DELIMITER_RE.test(rawLine)) {
      break;
    }

    if (MOBILE_SIGNATURE_RE.test(trimmed)) {
      break;
    }

    if (trimmed.startsWith('>')) {
      continue;
    }

    kept.push(rawLine.replace(/[ \t]+$/g, ''));
  }

  let result = kept.join('\n').trim();
  result = result.replace(/\n{3,}/g, '\n\n');
  return result.trim();
}

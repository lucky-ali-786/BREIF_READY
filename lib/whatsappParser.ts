export interface ParsedWhatsAppMessage {
  id: string;
  sender: string;
  body: string;
  timestampText: string;
}

export interface WhatsAppParseResult {
  messages: ParsedWhatsAppMessage[];
  senders: Array<{ name: string; count: number }>;
  suggestedClientSender: string | null;
  filteredSystemCount: number;
  isStructuredExport: boolean;
}

const ANDROID_LINE_REGEX =
  /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202f]?(?:am|pm|AM|PM))?)\s*[-–]\s*([^:]+?):\s(.*)$/;

const ANDROID_SYSTEM_REGEX =
  /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202f]?(?:am|pm|AM|PM))?)\s*[-–]\s*(.+)$/;

const IOS_LINE_REGEX =
  /^\[(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202f]?(?:am|pm|AM|PM))?)\]\s*([^:]+?):\s(.*)$/;

const IOS_SYSTEM_REGEX =
  /^\[(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s*\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202f]?(?:am|pm|AM|PM))?)\]\s*(.+)$/;

const SYSTEM_NOISE_PATTERNS: RegExp[] = [
  /messages and calls are end-to-end encrypted/i,
  /^<media omitted>$/i,
  /^‎?(?:image|video|audio|sticker|document|gif|contact card)\s+omitted$/i,
  /^this message was deleted\.?$/i,
  /^you deleted this message\.?$/i,
  /^missed (?:voice|video) call/i,
  /^null$/i,
  /security code changed/i,
  /changed the subject/i,
  /changed this group/i,
  /created group/i,
  /added you$/i,
  /joined using this group/i,
  /waiting for this message/i,
];

function stripDirectionalMarks(line: string): string {
  return line
    .replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/\u202f/g, ' ');
}

export function isSystemNoiseMessage(body: string): boolean {
  const cleaned = stripDirectionalMarks(body).trim();
  if (!cleaned) return true;
  return SYSTEM_NOISE_PATTERNS.some((pattern) => pattern.test(cleaned));
}

function isLikelySelfSender(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return lower === 'you' || lower === 'me' || lower === 'myself';
}

export function parseWhatsAppExport(rawText: string): WhatsAppParseResult {
  const normalized = (rawText || '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return {
      messages: [],
      senders: [],
      suggestedClientSender: null,
      filteredSystemCount: 0,
      isStructuredExport: false,
    };
  }

  const lines = normalized.split('\n');
  const rawEntries: Array<{
    sender: string;
    bodyLines: string[];
    timestampText: string;
  }> = [];

  let structuredMatches = 0;
  let filteredSystemCount = 0;

  for (const rawLine of lines) {
    const line = stripDirectionalMarks(rawLine);

    const iosMatch = line.match(IOS_LINE_REGEX);
    if (iosMatch) {
      structuredMatches += 1;
      rawEntries.push({
        timestampText: iosMatch[1].trim(),
        sender: iosMatch[2].trim(),
        bodyLines: [iosMatch[3]],
      });
      continue;
    }

    const androidMatch = line.match(ANDROID_LINE_REGEX);
    if (androidMatch) {
      structuredMatches += 1;
      rawEntries.push({
        timestampText: androidMatch[1].trim(),
        sender: androidMatch[2].trim(),
        bodyLines: [androidMatch[3]],
      });
      continue;
    }

    if (IOS_SYSTEM_REGEX.test(line) || ANDROID_SYSTEM_REGEX.test(line)) {
      structuredMatches += 1;
      filteredSystemCount += 1;
      continue;
    }

    if (rawEntries.length > 0) {
      rawEntries[rawEntries.length - 1].bodyLines.push(line);
    }
  }

  if (structuredMatches === 0) {
    const cleanedLines = lines
      .map((l) => stripDirectionalMarks(l).trim())
      .filter((l) => {
        if (!l) return false;
        if (isSystemNoiseMessage(l)) {
          filteredSystemCount += 1;
          return false;
        }
        return true;
      });

    if (cleanedLines.length === 0) {
      return {
        messages: [],
        senders: [],
        suggestedClientSender: null,
        filteredSystemCount,
        isStructuredExport: false,
      };
    }

    const singleMessage: ParsedWhatsAppMessage = {
      id: 'wa-parse-0',
      sender: 'Client',
      body: cleanedLines.join('\n'),
      timestampText: '',
    };

    return {
      messages: [singleMessage],
      senders: [{ name: 'Client', count: 1 }],
      suggestedClientSender: 'Client',
      filteredSystemCount,
      isStructuredExport: false,
    };
  }

  const messages: ParsedWhatsAppMessage[] = [];
  const senderCounts = new Map<string, number>();

  for (let i = 0; i < rawEntries.length; i += 1) {
    const entry = rawEntries[i];
    const body = entry.bodyLines
      .map((l) => l.trimEnd())
      .join('\n')
      .trim();

    if (isSystemNoiseMessage(body)) {
      filteredSystemCount += 1;
      continue;
    }

    const cleanedBody = body
      .split('\n')
      .filter((l) => !isSystemNoiseMessage(l))
      .join('\n')
      .trim();

    if (!cleanedBody) {
      filteredSystemCount += 1;
      continue;
    }

    messages.push({
      id: `wa-parse-${messages.length}`,
      sender: entry.sender,
      body: cleanedBody,
      timestampText: entry.timestampText,
    });
    senderCounts.set(entry.sender, (senderCounts.get(entry.sender) ?? 0) + 1);
  }

  const senders = Array.from(senderCounts.entries()).map(([name, count]) => ({
    name,
    count,
  }));

  const nonSelfSenders = senders.filter((s) => !isLikelySelfSender(s.name));
  const suggestedClientSender =
    nonSelfSenders[0]?.name ?? senders[0]?.name ?? null;

  return {
    messages,
    senders,
    suggestedClientSender,
    filteredSystemCount,
    isStructuredExport: true,
  };
}

export function combineParsedWhatsAppMessages(
  messages: ParsedWhatsAppMessage[],
  options: {
    mode: 'client_only' | 'all';
    clientSender?: string | null;
    maxChars?: number;
  }
): string {
  const maxChars = options.maxChars ?? 5000;
  const selected =
    options.mode === 'client_only' && options.clientSender
      ? messages.filter((m) => m.sender === options.clientSender)
      : messages;

  const combined = selected
    .map((m) => (options.mode === 'all' ? `${m.sender}: ${m.body}` : m.body))
    .join('\n')
    .trim();

  return combined.slice(0, maxChars);
}

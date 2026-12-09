import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { z } from 'zod';
import { cleanEmailReply } from '../emailReplyCleaner';
import { normalizeThreadRef } from '../mailer';
import type { IncomingEmailReply } from '../types';

export const CheckEmailReplyRequestSchema = z.object({
  clientEmail: z
    .string()
    .trim()
    .email('Please provide a valid client email address')
    .max(254),
  threadRef: z
    .string()
    .trim()
    .min(3, 'Thread reference is required')
    .max(32),
  originalMessageId: z.string().trim().max(512).optional(),
  sentAt: z.number().finite().positive('Valid sentAt timestamp is required'),
  appliedReplyIds: z.array(z.string().trim().max(512)).max(100).optional().default([]),
});

export interface ImapConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
}

export function getImapConfig(): ImapConfig | null {
  const user = (process.env.IMAP_USER || process.env.SMTP_USER || '').trim();
  const pass = (process.env.IMAP_PASS || process.env.SMTP_PASS || '').trim();
  if (!user || !pass) return null;

  const host = (process.env.IMAP_HOST || 'imap.gmail.com').trim();
  const rawPort = Number((process.env.IMAP_PORT || '993').trim());
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 993;

  return { host, port, user, pass };
}

export function isImapConfigured(): boolean {
  return Boolean(getImapConfig());
}

export function normalizeMessageId(id?: string | null): string {
  if (!id) return '';
  return id.trim().replace(/^<+|>+$/g, '').toLowerCase();
}

export function extractReferencesFromRawHeaders(rawHeaders: string): {
  inReplyTo: string;
  references: string[];
} {
  if (!rawHeaders) {
    return { inReplyTo: '', references: [] };
  }

  const unfolded = rawHeaders.replace(/\r\n[ \t]+/g, ' ').replace(/\n[ \t]+/g, ' ');
  const lines = unfolded.split(/\r?\n/);

  let inReplyTo = '';
  const references: string[] = [];

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const headerName = line.slice(0, colonIdx).trim().toLowerCase();
    const headerValue = line.slice(colonIdx + 1).trim();

    if (headerName === 'in-reply-to' && !inReplyTo) {
      inReplyTo = headerValue;
    } else if (headerName === 'references' && headerValue) {
      const tokens = headerValue.match(/<[^>]+>|\S+/g) ?? [];
      for (const token of tokens) {
        if (token.trim()) references.push(token.trim());
      }
    }
  }

  return { inReplyTo, references };
}

export interface ThreadMatchCandidate {
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  subject?: string;
  receivedAtMs: number;
}

export interface ThreadMatchCriteria {
  threadRef: string;
  originalMessageId?: string;
  sentAt: number;
  appliedReplyIds: string[];
}

export function matchesThreadReply(
  candidate: ThreadMatchCandidate,
  criteria: ThreadMatchCriteria
): boolean {
  if (!Number.isFinite(candidate.receivedAtMs)) return false;
  if (candidate.receivedAtMs <= criteria.sentAt - 5000) return false;

  const candidateMsgId = normalizeMessageId(candidate.messageId);
  if (candidateMsgId) {
    const appliedSet = new Set(
      criteria.appliedReplyIds.map((id) => normalizeMessageId(id)).filter(Boolean)
    );
    if (appliedSet.has(candidateMsgId)) {
      return false;
    }
  }

  const normalizedOriginal = normalizeMessageId(criteria.originalMessageId);
  if (normalizedOriginal) {
    const normalizedInReplyTo = normalizeMessageId(candidate.inReplyTo);
    if (normalizedInReplyTo && normalizedInReplyTo.includes(normalizedOriginal)) {
      return true;
    }
    const refs = candidate.references ?? [];
    for (const ref of refs) {
      const normRef = normalizeMessageId(ref);
      if (normRef && normRef === normalizedOriginal) {
        return true;
      }
    }
  }

  const cleanRef =
    normalizeThreadRef(criteria.threadRef) ??
    criteria.threadRef.trim().toUpperCase().replace(/^\[|\]$/g, '');
  const expectedTag = `[${cleanRef}]`;
  const normalizedSubject = (candidate.subject || '').toUpperCase();
  if (cleanRef && normalizedSubject.includes(expectedTag)) {
    return true;
  }

  return false;
}

export interface CheckEmailReplyResult {
  found: boolean;
  configured: boolean;
  httpStatus: number;
  reply?: IncomingEmailReply;
  error?: string;
}

function classifyImapError(err: unknown): { httpStatus: number; message: string } {
  const errObj = err as {
    authenticationFailed?: boolean;
    responseText?: string;
    serverResponseCode?: string;
    code?: string;
    message?: string;
  };
  const combined = [
    errObj?.serverResponseCode,
    errObj?.responseText,
    errObj?.code,
    errObj?.message,
  ]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();

  if (
    errObj?.authenticationFailed ||
    combined.includes('AUTHENTICATIONFAILED') ||
    combined.includes('INVALID CREDENTIALS') ||
    combined.includes('APPLICATION-SPECIFIC PASSWORD') ||
    combined.includes('WEB LOGIN REQUIRED')
  ) {
    return {
      httpStatus: 401,
      message:
        'Gmail authentication failed. Verify your 16-character Google App Password in SMTP_PASS and ensure IMAP access is enabled in Gmail settings.',
    };
  }

  if (
    combined.includes('ETIMEDOUT') ||
    combined.includes('TIMEOUT') ||
    combined.includes('ECONNREFUSED') ||
    combined.includes('ENOTFOUND')
  ) {
    return {
      httpStatus: 504,
      message:
        'Could not reach Gmail IMAP right now. Please try checking again in a moment.',
    };
  }

  return {
    httpStatus: 502,
    message:
      'Could not check your Gmail inbox right now. Verify IMAP is enabled or paste the client reply manually.',
  };
}

export async function handleCheckEmailReplyRequest(
  rawBody: unknown
): Promise<CheckEmailReplyResult> {
  const parsed = CheckEmailReplyRequestSchema.parse(rawBody);
  const config = getImapConfig();

  if (!config) {
    return {
      found: false,
      configured: false,
      httpStatus: 400,
      error: 'Gmail credentials not configured in environment variables.',
    };
  }

  const client = new ImapFlow({
    host: config.host,
    port: config.port,
    secure: true,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    logger: false,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');

    try {
      const sinceDate = new Date(Math.max(0, parsed.sentAt - 86_400_000));
      const matchedUids = await client.search(
        {
          from: parsed.clientEmail,
          since: sinceDate,
        },
        { uid: true }
      );

      if (!matchedUids || matchedUids.length === 0) {
        return { found: false, configured: true, httpStatus: 200 };
      }

      const recentUids = matchedUids.slice(-10);
      let winningUid: number | null = null;
      let winningReceivedAt = 0;

      for await (const msg of client.fetch(
        recentUids,
        {
          uid: true,
          envelope: true,
          internalDate: true,
          headers: ['in-reply-to', 'references', 'subject', 'message-id', 'date'],
        },
        { uid: true }
      )) {
        const envelopeDate = msg.envelope?.date
          ? new Date(msg.envelope.date).getTime()
          : msg.internalDate
            ? new Date(msg.internalDate).getTime()
            : 0;
        const rawHeaders = msg.headers ? msg.headers.toString('utf8') : '';
        const parsedHeaders = extractReferencesFromRawHeaders(rawHeaders);

        const candidate: ThreadMatchCandidate = {
          messageId: msg.envelope?.messageId || '',
          inReplyTo: msg.envelope?.inReplyTo || parsedHeaders.inReplyTo,
          references: parsedHeaders.references,
          subject: msg.envelope?.subject || '',
          receivedAtMs: envelopeDate,
        };

        const isMatch = matchesThreadReply(candidate, {
          threadRef: parsed.threadRef,
          originalMessageId: parsed.originalMessageId,
          sentAt: parsed.sentAt,
          appliedReplyIds: parsed.appliedReplyIds,
        });

        if (isMatch && envelopeDate >= winningReceivedAt) {
          winningUid = msg.uid;
          winningReceivedAt = envelopeDate;
        }
      }

      if (winningUid === null) {
        return { found: false, configured: true, httpStatus: 200 };
      }

      const fullMessage = await client.fetchOne(
        String(winningUid),
        { uid: true, envelope: true, internalDate: true, source: true },
        { uid: true }
      );

      if (!fullMessage || !fullMessage.source) {
        return { found: false, configured: true, httpStatus: 200 };
      }

      const parsedMail = await simpleParser(fullMessage.source);
      const cleanText = cleanEmailReply({
        text: parsedMail.text ?? null,
        html: typeof parsedMail.html === 'string' ? parsedMail.html : null,
      });

      if (!cleanText) {
        return { found: false, configured: true, httpStatus: 200 };
      }

      const resolvedMessageId =
        parsedMail.messageId ||
        fullMessage.envelope?.messageId ||
        `imap-${winningUid}-${winningReceivedAt}`;

      const fromAddress =
        parsedMail.from?.value?.[0]?.address ||
        fullMessage.envelope?.from?.[0]?.address ||
        parsed.clientEmail;

      const resolvedSubject =
        parsedMail.subject || fullMessage.envelope?.subject || '';

      const receivedAt =
        parsedMail.date?.getTime() ||
        winningReceivedAt ||
        Date.now();

      return {
        found: true,
        configured: true,
        httpStatus: 200,
        reply: {
          messageId: resolvedMessageId,
          from: fromAddress,
          subject: resolvedSubject,
          receivedAt,
          cleanText,
        },
      };
    } finally {
      lock.release();
    }
  } catch (err) {
    const mapped = classifyImapError(err);
    return {
      found: false,
      configured: true,
      httpStatus: mapped.httpStatus,
      error: mapped.message,
    };
  } finally {
    try {
      await client.logout();
    } catch {
      client.close();
    }
  }
}

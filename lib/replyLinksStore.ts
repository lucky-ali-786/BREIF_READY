import crypto from 'crypto';
import type { Collection } from 'mongodb';
import { getMongoClient } from './mongodb';
import { maskPiiLocally } from './piiMasker';
import type {
  ReplyLinkAnswer,
  ReplyLinkQuestion,
  ReplyLinkSession,
} from './types';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TTL_MS = 24 * 60 * 60 * 1000;
export const REPLY_LINK_CODE_REGEX = /^BR-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

interface ReplySessionDoc {
  code: string;
  threadRef: string;
  projectTitle: string;
  projectType: string;
  questions: ReplyLinkQuestion[];
  status: 'pending' | 'answered';
  answers: ReplyLinkAnswer[];
  extraNote: string;
  createdAt: Date;
  answeredAt: Date | null;
  expiresAt: Date;
}

const globalForReplyLinks = globalThis as unknown as {
  __briefreadyReplySessionsMap?: Map<string, ReplySessionDoc>;
  __briefreadyReplyTtlIndexed?: boolean;
};

function getMemoryStore(): Map<string, ReplySessionDoc> {
  if (!globalForReplyLinks.__briefreadyReplySessionsMap) {
    globalForReplyLinks.__briefreadyReplySessionsMap = new Map();
  }
  return globalForReplyLinks.__briefreadyReplySessionsMap;
}

export function clearMemoryReplySessionsForTest(): void {
  getMemoryStore().clear();
}

function randomCodePart(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function generateReplyLinkCode(threadRef?: string): {
  code: string;
  threadRef: string;
} {
  const normalizedRef =
    threadRef && /^BR-[A-Z0-9]{4}$/i.test(threadRef.trim())
      ? threadRef.trim().toUpperCase()
      : `BR-${randomCodePart(4)}`;
  const secretSuffix = randomCodePart(4);
  return {
    code: `${normalizedRef}-${secretSuffix}`,
    threadRef: normalizedRef,
  };
}

export function isValidReplyLinkCode(code: string): boolean {
  return REPLY_LINK_CODE_REGEX.test(code.trim().toUpperCase());
}

export function sanitizeReplyText(raw: string, maxLen: number): string {
  return (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

function sanitizePrivacySafeTitle(raw: string): string {
  const clean = sanitizeReplyText(raw, 80);
  const masked = maskPiiLocally(clean).maskedText;
  return masked || 'Project Clarification';
}

function sanitizePrivacySafeQuestions(
  questions: ReplyLinkQuestion[]
): ReplyLinkQuestion[] {
  return questions.map((q, idx) => ({
    number: q.number || idx + 1,
    decisionKey: sanitizeReplyText(q.decisionKey, 80),
    label: maskPiiLocally(sanitizeReplyText(q.label, 120)).maskedText,
    question: maskPiiLocally(sanitizeReplyText(q.question, 500)).maskedText,
    options: (q.options || []).slice(0, 6).map((opt) => ({
      key: sanitizeReplyText(opt.key, 4).toLowerCase(),
      label: maskPiiLocally(sanitizeReplyText(opt.label, 240)).maskedText,
    })),
  }));
}

function toPublicSession(doc: ReplySessionDoc): ReplyLinkSession {
  return {
    code: doc.code,
    threadRef: doc.threadRef,
    projectTitle: doc.projectTitle,
    projectType: doc.projectType,
    questions: doc.questions,
    status: doc.status,
    answers: doc.answers,
    extraNote: doc.extraNote,
    createdAt: doc.createdAt.toISOString(),
    answeredAt: doc.answeredAt ? doc.answeredAt.toISOString() : null,
    expiresAt: doc.expiresAt.toISOString(),
  };
}

async function getMongoCollection(): Promise<Collection<ReplySessionDoc> | null> {
  const client = await getMongoClient();
  if (!client) return null;
  const col = client
    .db('briefready_ops')
    .collection<ReplySessionDoc>('reply_sessions');

  if (!globalForReplyLinks.__briefreadyReplyTtlIndexed) {
    globalForReplyLinks.__briefreadyReplyTtlIndexed = true;
    void col
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
      .catch(() => {});
    void col
      .createIndex({ code: 1 }, { unique: true })
      .catch(() => {});
  }

  return col;
}

export interface CreateReplyLinkInput {
  threadRef?: string;
  projectTitle: string;
  projectType: string;
  questions: ReplyLinkQuestion[];
  ttlMs?: number;
}

export async function createReplyLinkSession(
  input: CreateReplyLinkInput
): Promise<ReplyLinkSession> {
  const { code, threadRef } = generateReplyLinkCode(input.threadRef);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (input.ttlMs ?? TTL_MS));

  const doc: ReplySessionDoc = {
    code,
    threadRef,
    projectTitle: sanitizePrivacySafeTitle(input.projectTitle),
    projectType: sanitizeReplyText(input.projectType, 80) || 'website',
    questions: sanitizePrivacySafeQuestions(input.questions),
    status: 'pending',
    answers: [],
    extraNote: '',
    createdAt: now,
    answeredAt: null,
    expiresAt,
  };

  const col = await getMongoCollection();
  if (col) {
    try {
      await col.insertOne(doc);
      return toPublicSession(doc);
    } catch {
    }
  }

  const mem = getMemoryStore();
  mem.set(code, doc);
  return toPublicSession(doc);
}

export type GetReplyLinkResult =
  | { state: 'ok'; session: ReplyLinkSession }
  | { state: 'not_found' }
  | { state: 'expired' };

export async function getReplyLinkSession(
  rawCode: string
): Promise<GetReplyLinkResult> {
  const code = rawCode.trim().toUpperCase();
  if (!isValidReplyLinkCode(code)) {
    return { state: 'not_found' };
  }

  const now = new Date();
  const col = await getMongoCollection();
  if (col) {
    try {
      const doc = await col.findOne({ code });
      if (doc) {
        if (doc.expiresAt.getTime() <= now.getTime()) {
          return { state: 'expired' };
        }
        return { state: 'ok', session: toPublicSession(doc) };
      }
    } catch {
    }
  }

  const memDoc = getMemoryStore().get(code);
  if (!memDoc) {
    return { state: 'not_found' };
  }
  if (memDoc.expiresAt.getTime() <= now.getTime()) {
    return { state: 'expired' };
  }
  return { state: 'ok', session: toPublicSession(memDoc) };
}

export type SubmitReplyLinkResult =
  | { state: 'ok'; session: ReplyLinkSession }
  | { state: 'not_found' }
  | { state: 'expired' }
  | { state: 'already_answered'; session: ReplyLinkSession };

export async function submitReplyLinkAnswers(options: {
  code: string;
  answers: ReplyLinkAnswer[];
  extraNote: string;
}): Promise<SubmitReplyLinkResult> {
  const code = options.code.trim().toUpperCase();
  if (!isValidReplyLinkCode(code)) {
    return { state: 'not_found' };
  }

  const now = new Date();
  const cleanExtraNote = sanitizeReplyText(options.extraNote, 600);
  const cleanAnswers: ReplyLinkAnswer[] = options.answers.map((a) => ({
    number: a.number,
    decisionKey: sanitizeReplyText(a.decisionKey, 80),
    selectedOptionKey: sanitizeReplyText(a.selectedOptionKey || '', 8).toLowerCase(),
    selectedOptionLabel: sanitizeReplyText(a.selectedOptionLabel || '', 240),
    note: sanitizeReplyText(a.note || '', 300),
  }));

  const col = await getMongoCollection();
  if (col) {
    try {
      const updated = await col.findOneAndUpdate(
        {
          code,
          status: 'pending',
          expiresAt: { $gt: now },
        },
        {
          $set: {
            status: 'answered',
            answers: cleanAnswers,
            extraNote: cleanExtraNote,
            answeredAt: now,
          },
        },
        { returnDocument: 'after' }
      );

      if (updated) {
        return { state: 'ok', session: toPublicSession(updated) };
      }

      const existing = await col.findOne({ code });
      if (existing) {
        if (existing.expiresAt.getTime() <= now.getTime()) {
          return { state: 'expired' };
        }
        if (existing.status === 'answered') {
          return {
            state: 'already_answered',
            session: toPublicSession(existing),
          };
        }
      }
    } catch {
    }
  }

  const mem = getMemoryStore();
  const existing = mem.get(code);
  if (!existing) {
    return { state: 'not_found' };
  }
  if (existing.expiresAt.getTime() <= now.getTime()) {
    return { state: 'expired' };
  }
  if (existing.status === 'answered') {
    return { state: 'already_answered', session: toPublicSession(existing) };
  }

  const updatedDoc: ReplySessionDoc = {
    ...existing,
    status: 'answered',
    answers: cleanAnswers,
    extraNote: cleanExtraNote,
    answeredAt: now,
  };
  mem.set(code, updatedDoc);
  return { state: 'ok', session: toPublicSession(updatedDoc) };
}

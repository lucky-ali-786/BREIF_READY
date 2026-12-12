'use client';

import { z } from 'zod';
import type { WorkspaceState } from './types';

export const LEGACY_WORKSPACE_STORAGE_KEY = 'briefready_workspace_state_v2';
const STORAGE_KEY = LEGACY_WORKSPACE_STORAGE_KEY;
export const WORKSPACE_STORAGE_VERSION = 3;

const ExtractedContactsSchema = z.object({
  emails: z.array(z.string()).default([]),
  phones: z.array(z.string()).default([]),
  normalizedWhatsAppPhones: z.array(z.string()).default([]),
  upis: z.array(z.string()).default([]),
  links: z.array(z.string()).default([]),
});

const PiiCountsSchema = z.object({
  phone: z.number().int().nonnegative().default(0),
  email: z.number().int().nonnegative().default(0),
  upi: z.number().int().nonnegative().default(0),
  link: z.number().int().nonnegative().default(0),
  total: z.number().int().nonnegative().default(0),
});

const VerifiedItemStorageSchema = z.object({
  id: z.string().min(1),
  category: z.string().default('Scope'),
  decisionKey: z.string().min(1),
  decisionTitle: z.string().default('Requirement'),
  urgency: z.enum(['blocks_quote', 'blocks_start', 'can_wait']).default('blocks_start'),
  summary: z.string().default(''),
  exactQuote: z.string().default(''),
  status: z.enum(['confirmed', 'confirmed_by_you', 'unclear', 'missing']).default('missing'),
  startIndex: z.number().int().nullable().default(null),
  endIndex: z.number().int().nullable().default(null),
  source: z.enum(['initial', 'reply_v2', 'manual', 'decision_map']).default('initial'),
  riskExplanation: z.string().nullable().optional().transform((v) => v ?? undefined),
  followUpQuestion: z.string().nullable().optional().transform((v) => v ?? ''),
  hallucinationDowngraded: z.boolean().nullable().optional().transform((v) => v ?? undefined),
  resolvedInV2: z.boolean().nullable().optional().transform((v) => v ?? undefined),
  resolvedVia: z.enum(['Reply Link', 'Gmail IMAP', 'Manual Paste']).nullable().optional().transform((v) => v ?? undefined),
  previousStatusV1: z.enum(['confirmed', 'confirmed_by_you', 'unclear', 'missing']).nullable().optional().transform((v) => v ?? undefined),
  userEdited: z.boolean().nullable().optional().transform((v) => v ?? undefined),
});

const DeliveryLogStorageSchema = z.object({
  id: z.string().min(1),
  channel: z.enum(['whatsapp', 'email', 'copy', 'reply_link']),
  method: z.enum([
    'api',
    'fallback_link',
    'clipboard',
    'reply_received',
    'link_created',
  ]),
  recipient: z.string().default(''),
  questionCount: z.number().int().nonnegative().default(0),
  timestamp: z.string(),
});

const ActiveReplyLinkStorageSchema = z
  .object({
    code: z.string().min(1),
    threadRef: z.string().nullable().optional().transform((v) => v ?? undefined),
    url: z.string().min(1),
    createdAt: z.string(),
    expiresAt: z.string().nullable().optional().transform((v) => v ?? ''),
    applied: z.boolean().default(false),
    questionHash: z.string().nullable().optional().transform((v) => v ?? ''),
    questions: z
      .array(
        z.object({
          number: z.number().int().positive(),
          decisionKey: z.string(),
          label: z.string(),
          question: z.string(),
          options: z
            .array(z.object({ key: z.string(), label: z.string() }))
            .default([]),
        })
      )
      .optional(),
    status: z.enum(['pending', 'answered', 'expired']).nullable().optional().transform((v) => v ?? undefined),
    answeredAt: z.string().nullable().optional(),
    answers: z
      .array(
        z.object({
          number: z.number().int().positive(),
          decisionKey: z.string(),
          selectedOptionKey: z.string().default(''),
          selectedOptionLabel: z.string().default(''),
          note: z.string().default(''),
        })
      )
      .optional(),
    extraNote: z.string().nullable().optional().transform((v) => v ?? undefined),
  })
  .nullable()
  .optional();

const ChangeLogEntryStorageSchema = z.object({
  decisionKey: z.string(),
  label: z.string(),
  previousStatus: z.enum(['confirmed', 'confirmed_by_you', 'unclear', 'missing']),
  newStatus: z.enum(['confirmed', 'confirmed_by_you', 'unclear', 'missing']),
  quoteProof: z.string().default(''),
  resolvedVia: z.enum(['Reply Link', 'Gmail IMAP', 'Manual Paste']),
  timestamp: z.string(),
});

export const WorkspaceStateStorageSchema = z.object({
  storageVersion: z.number().int().optional(),
  rawMessage: z.string(),
  replyV2Message: z.string().default(''),
  sourceChannel: z.enum(['whatsapp', 'email']).default('whatsapp'),
  projectType: z.string().min(1).default('website'),
  projectTypeOverridden: z.boolean().default(false),
  version: z.enum(['v1', 'v2']).default('v1'),
  pipelineMode: z
    .enum(['gemini_flash', 'gemini_lite', 'rules_only'])
    .default('rules_only'),
  pipelineNotice: z.string().nullable().default(null),
  items: z.array(VerifiedItemStorageSchema),
  v1Snapshot: z
    .object({
      version: z.enum(['v1', 'v2']),
      timestamp: z.string(),
      items: z.array(VerifiedItemStorageSchema),
      pipelineMode: z.enum(['gemini_flash', 'gemini_lite', 'rules_only']),
      notice: z.string().nullable().optional().transform((v) => v ?? undefined),
    })
    .nullable()
    .default(null),
  briefTitle: z.string().default('Project Brief'),
  briefNotes: z.string().default(''),
  piiCounts: PiiCountsSchema.default({
    phone: 0,
    email: 0,
    upi: 0,
    link: 0,
    total: 0,
  }),
  extractedContacts: ExtractedContactsSchema,
  deliveryLog: z.array(DeliveryLogStorageSchema).default([]),
  activeEmailThread: z
    .object({
      clientEmail: z.string(),
      threadRef: z.string(),
      originalMessageId: z.string().nullable().optional().transform((v) => v ?? undefined),
      sentAt: z.number(),
      appliedReplyIds: z.array(z.string()).default([]),
    })
    .nullable()
    .optional(),
  activeReplyLink: ActiveReplyLinkStorageSchema,
  sentQuestions: z
    .array(
      z.object({
        number: z.number().int().positive(),
        decisionKey: z.string(),
        itemId: z.string().nullable().optional().transform((v) => v ?? undefined),
        label: z.string().nullable().optional().transform((v) => v ?? undefined),
        question: z.string(),
        options: z
          .array(z.object({ key: z.string(), label: z.string() }))
          .default([]),
      })
    )
    .optional()
    .default([]),
  changeLog: z.array(ChangeLogEntryStorageSchema).optional().default([]),
  mediaSourceMeta: z
    .object({
      kind: z.enum(['voice', 'screenshot']),
      detectedLanguage: z.string(),
      fileName: z.string().nullable().optional().transform((v) => v ?? undefined),
      warnings: z.array(z.string()).nullable().optional().transform((v) => v ?? undefined),
    })
    .nullable()
    .optional(),
  lastAnalyzedAt: z.string().nullable().default(null),
});

export function parseStoredWorkspaceJson(raw: string | null): WorkspaceState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = WorkspaceStateStorageSchema.safeParse(parsed);
    if (!result.success) {
      return null;
    }
    return {
      ...result.data,
      storageVersion: WORKSPACE_STORAGE_VERSION,
    } as WorkspaceState;
  } catch {
    return null;
  }
}

export function loadWorkspaceFromStorage(): WorkspaceState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const valid = parseStoredWorkspaceJson(raw);
    if (!valid) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return valid;
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
    }
    return null;
  }
}

export function saveWorkspaceToStorage(state: WorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...state,
        storageVersion: WORKSPACE_STORAGE_VERSION,
      })
    );
  } catch {
  }
}

export function clearWorkspaceStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
  }
}

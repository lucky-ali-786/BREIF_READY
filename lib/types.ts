import { z } from 'zod';

export type BuiltinProjectType = 'website' | 'logo' | 'app';

export type ProjectType = BuiltinProjectType | (string & {});

export type SourceChannel = 'whatsapp' | 'email';

export type VerificationStatus =
  | 'confirmed'
  | 'confirmed_by_you'
  | 'unclear'
  | 'missing';

export type UrgencyBucket = 'blocks_quote' | 'blocks_start' | 'can_wait';

export type PipelineMode = 'gemini_flash' | 'gemini_lite' | 'rules_only';

export type WorkspaceTab = 'review' | 'decision_map' | 'reply_send' | 'brief';

export type ReplyResolutionSource = 'Reply Link' | 'Gmail IMAP' | 'Manual Paste';

export interface MaskedPiiItem {
  type: 'phone' | 'email' | 'upi' | 'link';
  placeholder: string;
  original: string;
  startIndex: number;
  endIndex: number;
}

export interface ExtractedLocalContacts {
  emails: string[];
  phones: string[];
  normalizedWhatsAppPhones: string[];
  upis: string[];
  links: string[];
}

export interface PiiMaskResult {
  maskedText: string;
  maskedItems: MaskedPiiItem[];
  contacts: ExtractedLocalContacts;
  counts: {
    phone: number;
    email: number;
    upi: number;
    link: number;
    total: number;
  };
}

export interface VaguenessEntry {
  phrase: string;
  category: 'style' | 'timeline' | 'budget' | 'scope' | 'reference';
  riskExplanation: string;
  suggestedQuestion: string;
}

export interface VagueHit {
  phrase: string;
  matchedText: string;
  startIndex: number;
  endIndex: number;
  category: VaguenessEntry['category'];
  riskExplanation: string;
  suggestedQuestion: string;
  decisionKey: string;
}

export interface ParsedDateFact {
  text: string;
  isoDate: string | null;
  startIndex: number;
  endIndex: number;
}

export interface ParsedQuantityFact {
  text: string;
  value: number;
  unit: string;
  startIndex: number;
  endIndex: number;
  decisionKey: string;
}

export const UrgencyBucketSchema = z.enum([
  'blocks_quote',
  'blocks_start',
  'can_wait',
]);

export const DecisionSpecSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_]+$/),
  title: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60),
  urgency: UrgencyBucketSchema,
  description: z.string().trim().min(1).max(300),
  defaultQuestion: z.string().trim().min(1).max(400),
});

export type DecisionSpec = z.infer<typeof DecisionSpecSchema>;

export const DecisionMapConfigSchema = z.object({
  label: z.string().trim().min(1).max(80),
  keywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  decisions: z.array(DecisionSpecSchema).min(2).max(25),
});

export type DecisionMapConfig = z.infer<typeof DecisionMapConfigSchema>;

export const CustomTemplateSchema = z.object({
  id: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^custom:[a-z0-9_-]+$/),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional().default(''),
  keywords: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  decisions: z.array(DecisionSpecSchema).min(2).max(20),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CustomTemplate = z.infer<typeof CustomTemplateSchema>;

export const CandidateItemSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  decisionKey: z.string().min(1),
  summary: z.string().min(1),
  exactQuote: z.string(),
  suggestedLabel: z.enum(['Confirmed', 'Unclear', 'Missing']),
  followUpQuestion: z.string().optional().default(''),
});

export type CandidateItem = z.infer<typeof CandidateItemSchema>;

export const ExtractResponseSchema = z.object({
  items: z.array(CandidateItemSchema),
  detectedProjectType: z.enum(['website', 'logo', 'app']).optional(),
});

export const SentQuestionOptionSchema = z.object({
  key: z.string().min(1).max(4),
  label: z.string().min(1).max(300),
});

export type SentQuestionOption = z.infer<typeof SentQuestionOptionSchema>;

export const SentQuestionItemSchema = z.object({
  number: z.number().int().positive(),
  decisionKey: z.string().min(1).max(80),
  itemId: z.string().max(120).optional(),
  label: z.string().max(120).optional(),
  question: z.string().min(1).max(600),
  options: z.array(SentQuestionOptionSchema).max(8),
});

export type SentQuestionItem = z.infer<typeof SentQuestionItemSchema>;

export const ExtractRequestSchema = z.object({
  maskedText: z.string().min(1).max(5000),
  projectType: z.string().trim().min(1).max(80),
  customDecisionMap: DecisionMapConfigSchema.optional(),
  mode: z.enum(['initial', 'reply_v2']).optional().default('initial'),
  openDecisionKeys: z.array(z.string()).optional().default([]),
  sentQuestions: z.array(SentQuestionItemSchema).max(20).optional().default([]),
});

export const SendEmailRequestSchema = z.object({
  to: z.string().trim().email('Please enter a valid recipient email address').max(254),
  subject: z.string().trim().min(1, 'Subject is required').max(180),
  body: z.string().trim().min(1, 'Email body cannot be empty').max(3500),
});

export const SendWhatsAppRequestSchema = z.object({
  to: z
    .string()
    .trim()
    .regex(/^\d{10,15}$/, 'Phone number must be 10–15 digits in international E.164 format (e.g. 919876543210)'),
  body: z.string().trim().min(1, 'Message cannot be empty').max(1500),
});

export const ReplyLinkQuestionOptionSchema = z.object({
  key: z.string().trim().min(1).max(4),
  label: z.string().trim().min(1).max(240),
});

export type ReplyLinkQuestionOption = z.infer<typeof ReplyLinkQuestionOptionSchema>;

export const ReplyLinkQuestionSchema = z.object({
  number: z.number().int().positive().max(30),
  decisionKey: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  question: z.string().trim().min(1).max(500),
  options: z.array(ReplyLinkQuestionOptionSchema).max(6),
});

export type ReplyLinkQuestion = z.infer<typeof ReplyLinkQuestionSchema>;

export const ReplyLinkAnswerSchema = z.object({
  number: z.number().int().positive().max(30),
  decisionKey: z.string().trim().min(1).max(80),
  selectedOptionKey: z.string().trim().max(8).optional().default(''),
  selectedOptionLabel: z.string().trim().max(240).optional().default(''),
  note: z.string().trim().max(300).optional().default(''),
});

export type ReplyLinkAnswer = z.infer<typeof ReplyLinkAnswerSchema>;

export interface ReplyLinkSession {
  code: string;
  threadRef: string;
  projectTitle: string;
  projectType: string;
  questions: ReplyLinkQuestion[];
  status: 'pending' | 'answered';
  answers: ReplyLinkAnswer[];
  extraNote: string;
  createdAt: string;
  answeredAt: string | null;
  expiresAt: string;
}

export interface ActiveReplyLinkState {
  code: string;
  threadRef?: string;
  url: string;
  createdAt: string;
  expiresAt: string;
  applied: boolean;
  questionHash: string;
  questions?: ReplyLinkQuestion[];
  status?: 'pending' | 'answered' | 'expired';
  answeredAt?: string | null;
  answers?: ReplyLinkAnswer[];
  extraNote?: string;
}

export interface BriefChangeLogEntry {
  decisionKey: string;
  label: string;
  previousStatus: VerificationStatus;
  newStatus: VerificationStatus;
  quoteProof: string;
  resolvedVia: ReplyResolutionSource;
  timestamp: string;
}

export interface ScopeRiskAlert {
  id: string;
  severity: 'high' | 'medium';
  title: string;
  detail: string;
  relatedDecisionKeys: string[];
  boundaryClause: string;
}

export interface MediaSourceMeta {
  kind: 'voice' | 'screenshot';
  detectedLanguage: string;
  fileName?: string;
  warnings?: string[];
}

export interface VerifiedItem {
  id: string;
  category: string;
  decisionKey: string;
  decisionTitle: string;
  urgency: UrgencyBucket;
  summary: string;
  exactQuote: string;
  status: VerificationStatus;
  startIndex: number | null;
  endIndex: number | null;
  source: 'initial' | 'reply_v2' | 'manual' | 'decision_map';
  riskExplanation?: string;
  followUpQuestion: string;
  hallucinationDowngraded?: boolean;
  resolvedInV2?: boolean;
  resolvedVia?: ReplyResolutionSource;
  previousStatusV1?: VerificationStatus;
  userEdited?: boolean;
}

export interface RuleScanResult {
  detectedProjectType: ProjectType;
  vagueHits: VagueHit[];
  dates: ParsedDateFact[];
  quantities: ParsedQuantityFact[];
  deterministicCandidates: CandidateItem[];
  promptInjectionDetected: boolean;
}

export interface DeliveryLogEntry {
  id: string;
  channel: 'whatsapp' | 'email' | 'copy' | 'reply_link';
  method: 'api' | 'fallback_link' | 'clipboard' | 'reply_received' | 'link_created';
  recipient: string;
  questionCount: number;
  timestamp: string;
}

export interface ActiveEmailThread {
  clientEmail: string;
  threadRef: string;
  originalMessageId?: string;
  sentAt: number;
  appliedReplyIds: string[];
}

export interface IncomingEmailReply {
  messageId: string;
  from: string;
  subject: string;
  receivedAt: number;
  cleanText: string;
}

export interface BriefVersionSnapshot {
  version: 'v1' | 'v2';
  timestamp: string;
  items: VerifiedItem[];
  pipelineMode: PipelineMode;
  notice?: string;
}

export interface WorkspaceState {
  storageVersion?: number;
  rawMessage: string;
  replyV2Message: string;
  sourceChannel: SourceChannel;
  projectType: ProjectType;
  projectTypeOverridden: boolean;
  version: 'v1' | 'v2';
  pipelineMode: PipelineMode;
  pipelineNotice: string | null;
  items: VerifiedItem[];
  v1Snapshot: BriefVersionSnapshot | null;
  briefTitle: string;
  briefNotes: string;
  piiCounts: {
    phone: number;
    email: number;
    upi: number;
    link: number;
    total: number;
  };
  extractedContacts: ExtractedLocalContacts;
  deliveryLog: DeliveryLogEntry[];
  activeEmailThread?: ActiveEmailThread | null;
  activeReplyLink?: ActiveReplyLinkState | null;
  sentQuestions?: SentQuestionItem[];
  changeLog?: BriefChangeLogEntry[];
  mediaSourceMeta?: MediaSourceMeta | null;
  lastAnalyzedAt: string | null;
}

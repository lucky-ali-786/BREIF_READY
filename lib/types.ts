import { z } from 'zod';

export type ProjectType = 'website' | 'logo' | 'app';

export type SourceChannel = 'whatsapp' | 'email';

export type VerificationStatus =
  | 'confirmed'
  | 'confirmed_by_you'
  | 'unclear'
  | 'missing';

export type UrgencyBucket = 'blocks_quote' | 'blocks_start' | 'can_wait';

export type PipelineMode = 'gemini_flash' | 'gemini_lite' | 'rules_only';

export type WorkspaceTab = 'review' | 'decision_map' | 'reply_send' | 'brief';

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

export interface DecisionSpec {
  key: string;
  title: string;
  category: string;
  urgency: UrgencyBucket;
  description: string;
  defaultQuestion: string;
}

export interface DecisionMapConfig {
  label: string;
  keywords: string[];
  decisions: DecisionSpec[];
}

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
  question: z.string().min(1).max(600),
  options: z.array(SentQuestionOptionSchema).max(8),
});

export type SentQuestionItem = z.infer<typeof SentQuestionItemSchema>;

export const ExtractRequestSchema = z.object({
  maskedText: z.string().min(1).max(5000),
  projectType: z.enum(['website', 'logo', 'app']),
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
  channel: 'whatsapp' | 'email' | 'copy';
  method: 'api' | 'fallback_link' | 'clipboard' | 'reply_received';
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
  sentQuestions?: SentQuestionItem[];
  lastAnalyzedAt: string | null;
}

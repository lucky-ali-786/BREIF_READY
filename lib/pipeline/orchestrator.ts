import { MAX_CLIENT_MESSAGE_CHARS, enforceLengthLimit } from '../guardrails';
import { maskPiiLocally } from '../piiMasker';
import { sanitizePastedPlainText } from '../sanitize';
import type {
  BriefChangeLogEntry,
  CandidateItem,
  DecisionMapConfig,
  ExtractedLocalContacts,
  PipelineMode,
  ProjectType,
  ReplyLinkAnswer,
  ReplyLinkQuestion,
  ReplyResolutionSource,
  SentQuestionItem,
  VerifiedItem,
} from '../types';
import {
  buildSentQuestionsSnapshot,
  resolveOptionReplyCandidates,
} from './optionReplyResolver';
import {
  mergeV2ReplyItems,
  verifyAndMergeCandidates,
} from './quoteLockVerifier';
import { getDecisionMapConfig, runDeterministicRuleScan } from './ruleScan';

export interface PipelineStepProgress {
  stepIndex: 0 | 1 | 2 | 3;
  label: string;
}

export const PIPELINE_STEPS: string[] = [
  'Reading client message...',
  'Spotting requirements and open questions...',
  'Checking exact client wording...',
  'Preparing your project brief...',
];

export interface RunAnalysisOptions {
  rawMessage: string;
  overrideProjectType?: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  signal?: AbortSignal;
  onStep?: (progress: PipelineStepProgress) => void;
  skipNetwork?: boolean;
}

export interface RunAnalysisResult {
  cleanedMessage: string;
  projectType: ProjectType;
  items: VerifiedItem[];
  pipelineMode: PipelineMode;
  pipelineNotice: string | null;
  piiCounts: {
    phone: number;
    email: number;
    upi: number;
    link: number;
    total: number;
  };
  contacts: ExtractedLocalContacts;
  truncated: boolean;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });
}

async function fetchAiCandidates(
  payload: {
    maskedText: string;
    projectType: ProjectType;
    customDecisionMap?: DecisionMapConfig | null;
    mode: 'initial' | 'reply_v2';
    openDecisionKeys: string[];
    sentQuestions?: SentQuestionItem[];
  },
  signal?: AbortSignal
): Promise<{
  mode: PipelineMode;
  items: CandidateItem[];
  notice: string | null;
}> {
  try {
    const bodyPayload: Record<string, unknown> = {
      maskedText: payload.maskedText,
      projectType: payload.projectType,
      mode: payload.mode,
      openDecisionKeys: payload.openDecisionKeys,
      sentQuestions: payload.sentQuestions ?? [],
    };
    if (payload.customDecisionMap) {
      bodyPayload.customDecisionMap = payload.customDecisionMap;
    }

    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
      signal,
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get('Retry-After') || '60';
      return {
        mode: 'rules_only',
        items: [],
        notice: `Too many requests — using offline rules mode. Retry in ${retryAfter}s.`,
      };
    }

    if (!res.ok) {
      return {
        mode: 'rules_only',
        items: [],
        notice:
          'Offline rules mode — checking scope directly against the client message.',
      };
    }

    const data = (await res.json()) as {
      mode?: PipelineMode;
      items?: CandidateItem[];
      notice?: string | null;
    };

    return {
      mode: data.mode ?? 'rules_only',
      items: Array.isArray(data.items) ? data.items : [],
      notice: data.notice ?? null,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return {
      mode: 'rules_only',
      items: [],
      notice:
        'Offline rules mode — checking scope directly against the client message.',
    };
  }
}

export async function runInitialPipeline(
  options: RunAnalysisOptions
): Promise<RunAnalysisResult> {
  const {
    rawMessage,
    overrideProjectType,
    customDecisionMap,
    signal,
    onStep,
    skipNetwork,
  } = options;

  const sanitized = sanitizePastedPlainText(rawMessage);
  const { text: bounded, truncated } = enforceLengthLimit(
    sanitized,
    MAX_CLIENT_MESSAGE_CHARS
  );

  onStep?.({ stepIndex: 0, label: PIPELINE_STEPS[0] });
  const pii = maskPiiLocally(bounded);
  if (!skipNetwork) await sleep(110, signal);

  onStep?.({ stepIndex: 1, label: PIPELINE_STEPS[1] });
  const ruleScan = runDeterministicRuleScan(
    bounded,
    overrideProjectType,
    customDecisionMap
  );
  const projectType = overrideProjectType ?? ruleScan.detectedProjectType;
  if (!skipNetwork) await sleep(110, signal);

  onStep?.({ stepIndex: 2, label: PIPELINE_STEPS[2] });
  const aiResult = skipNetwork
    ? { mode: 'rules_only' as PipelineMode, items: [], notice: null }
    : await fetchAiCandidates(
        {
          maskedText: pii.maskedText,
          projectType,
          customDecisionMap,
          mode: 'initial',
          openDecisionKeys: [],
        },
        signal
      );

  onStep?.({ stepIndex: 3, label: PIPELINE_STEPS[3] });
  if (!skipNetwork) await sleep(100, signal);

  const combinedCandidates: CandidateItem[] = [
    ...aiResult.items,
    ...ruleScan.deterministicCandidates,
  ];

  const verifiedItems = verifyAndMergeCandidates({
    originalText: bounded,
    projectType,
    customDecisionMap,
    candidates: combinedCandidates,
    vagueHits: ruleScan.vagueHits,
    maskedItems: pii.maskedItems,
    source: 'initial',
    includeDecisionCoverage: true,
  });

  return {
    cleanedMessage: bounded,
    projectType,
    items: verifiedItems,
    pipelineMode: aiResult.mode,
    pipelineNotice: aiResult.notice,
    piiCounts: pii.counts,
    contacts: pii.contacts,
    truncated,
  };
}

export interface RunV2ReplyOptions {
  replyMessage: string;
  projectType: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  v1Items: VerifiedItem[];
  sentQuestions?: SentQuestionItem[];
  resolvedVia?: ReplyResolutionSource;
  signal?: AbortSignal;
  onStep?: (progress: PipelineStepProgress) => void;
  skipNetwork?: boolean;
}

export interface RunV2ReplyResult {
  cleanedReply: string;
  mergedItems: VerifiedItem[];
  resolvedCount: number;
  changeLogEntries: BriefChangeLogEntry[];
  pipelineMode: PipelineMode;
  pipelineNotice: string | null;
  replyPiiCounts: {
    phone: number;
    email: number;
    upi: number;
    link: number;
    total: number;
  };
  replyContacts: ExtractedLocalContacts;
}

export async function runV2ReplyPipeline(
  options: RunV2ReplyOptions
): Promise<RunV2ReplyResult> {
  const {
    replyMessage,
    projectType,
    customDecisionMap,
    v1Items,
    sentQuestions,
    resolvedVia = 'Manual Paste',
    signal,
    onStep,
    skipNetwork,
  } = options;

  const sanitized = sanitizePastedPlainText(replyMessage);
  const { text: bounded } = enforceLengthLimit(
    sanitized,
    MAX_CLIENT_MESSAGE_CHARS
  );

  const openDecisionKeys = Array.from(
    new Set(
      v1Items
        .filter((item) => item.status === 'missing' || item.status === 'unclear')
        .map((item) => item.decisionKey)
    )
  );

  const effectiveSentQuestions =
    sentQuestions && sentQuestions.length > 0
      ? sentQuestions
      : buildSentQuestionsSnapshot(
          projectType,
          v1Items,
          undefined,
          customDecisionMap
        );

  onStep?.({ stepIndex: 0, label: PIPELINE_STEPS[0] });
  const pii = maskPiiLocally(bounded);
  if (!skipNetwork) await sleep(100, signal);

  onStep?.({ stepIndex: 1, label: PIPELINE_STEPS[1] });
  const ruleScan = runDeterministicRuleScan(
    bounded,
    projectType,
    customDecisionMap
  );
  const optionCandidates = resolveOptionReplyCandidates(
    bounded,
    effectiveSentQuestions,
    projectType,
    customDecisionMap
  );
  if (!skipNetwork) await sleep(100, signal);

  onStep?.({ stepIndex: 2, label: PIPELINE_STEPS[2] });
  const aiResult = skipNetwork
    ? { mode: 'rules_only' as PipelineMode, items: [], notice: null }
    : await fetchAiCandidates(
        {
          maskedText: pii.maskedText,
          projectType,
          customDecisionMap,
          mode: 'reply_v2',
          openDecisionKeys,
          sentQuestions: effectiveSentQuestions,
        },
        signal
      );

  onStep?.({ stepIndex: 3, label: PIPELINE_STEPS[3] });
  if (!skipNetwork) await sleep(100, signal);

  const replyVerified = verifyAndMergeCandidates({
    originalText: bounded,
    projectType,
    customDecisionMap,
    candidates: [
      ...optionCandidates,
      ...aiResult.items,
      ...ruleScan.deterministicCandidates,
    ],
    vagueHits: ruleScan.vagueHits,
    maskedItems: pii.maskedItems,
    source: 'reply_v2',
    includeDecisionCoverage: false,
  });

  const { mergedItems, resolvedCount, changeLogEntries } = mergeV2ReplyItems(
    v1Items,
    replyVerified,
    projectType,
    customDecisionMap,
    resolvedVia
  );

  return {
    cleanedReply: bounded,
    mergedItems,
    resolvedCount,
    changeLogEntries,
    pipelineMode: aiResult.mode,
    pipelineNotice: aiResult.notice,
    replyPiiCounts: pii.counts,
    replyContacts: pii.contacts,
  };
}

export interface ApplyReplyLinkOptions {
  projectType: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  v1Items: VerifiedItem[];
  questions: ReplyLinkQuestion[];
  answers: ReplyLinkAnswer[];
  extraNote?: string;
  signal?: AbortSignal;
  onStep?: (progress: PipelineStepProgress) => void;
  skipNetwork?: boolean;
}

export async function applyReplyLinkAnswersPipeline(
  options: ApplyReplyLinkOptions
): Promise<RunV2ReplyResult> {
  const {
    projectType,
    customDecisionMap,
    v1Items,
    questions,
    answers,
    extraNote = '',
    signal,
    onStep,
    skipNetwork,
  } = options;

  const activeMap = getDecisionMapConfig(projectType, customDecisionMap);
  const specByKey = new Map(activeMap.decisions.map((d) => [d.key, d]));
  const questionByKey = new Map(questions.map((q) => [q.decisionKey, q]));

  const summaryLines: string[] = [];
  const freeTextNotes: string[] = [];
  const deterministicVerified: VerifiedItem[] = [];

  for (const ans of answers) {
    const q = questionByKey.get(ans.decisionKey);
    const spec = specByKey.get(ans.decisionKey);
    const cleanNote = sanitizePastedPlainText(ans.note || '').trim();
    const selectedOpt =
      ans.selectedOptionKey && q
        ? q.options.find(
            (o) => o.key.toLowerCase() === ans.selectedOptionKey.toLowerCase()
          )
        : undefined;
    const optionLabel =
      ans.selectedOptionLabel?.trim() || selectedOpt?.label || '';

    if (ans.selectedOptionKey && optionLabel) {
      const proofQuote = cleanNote
        ? `${ans.number}${ans.selectedOptionKey.toLowerCase()} — ${optionLabel} (${cleanNote})`
        : `${ans.number}${ans.selectedOptionKey.toLowerCase()} — ${optionLabel}`;
      summaryLines.push(`${spec?.title || ans.decisionKey}: ${proofQuote}`);

      deterministicVerified.push({
        id: `reply-link-${ans.decisionKey}-${Date.now().toString(36)}`,
        category: spec?.category ?? 'Scope',
        decisionKey: ans.decisionKey,
        decisionTitle: spec?.title ?? q?.label ?? ans.decisionKey,
        urgency: spec?.urgency ?? 'blocks_start',
        summary: cleanNote ? `${optionLabel} — ${cleanNote}` : optionLabel,
        exactQuote: proofQuote,
        status: 'confirmed',
        startIndex: null,
        endIndex: null,
        source: 'reply_v2',
        followUpQuestion: '',
        resolvedInV2: true,
        resolvedVia: 'Reply Link',
      });
    } else if (cleanNote) {
      summaryLines.push(`${spec?.title || ans.decisionKey}: ${cleanNote}`);
      freeTextNotes.push(`${spec?.title || ans.decisionKey}: ${cleanNote}`);
      deterministicVerified.push({
        id: `reply-link-note-${ans.decisionKey}-${Date.now().toString(36)}`,
        category: spec?.category ?? 'Scope',
        decisionKey: ans.decisionKey,
        decisionTitle: spec?.title ?? q?.label ?? ans.decisionKey,
        urgency: spec?.urgency ?? 'blocks_start',
        summary: cleanNote,
        exactQuote: cleanNote,
        status: 'confirmed',
        startIndex: null,
        endIndex: null,
        source: 'reply_v2',
        followUpQuestion: '',
        resolvedInV2: true,
        resolvedVia: 'Reply Link',
      });
    }
  }

  const cleanExtra = sanitizePastedPlainText(extraNote).trim();
  if (cleanExtra) {
    summaryLines.push(`Additional note: ${cleanExtra}`);
    freeTextNotes.push(cleanExtra);
  }

  const formattedReply = summaryLines.join('\n').trim();
  const pii = maskPiiLocally(formattedReply);

  let extraVerified: VerifiedItem[] = [];
  let pipelineMode: PipelineMode = 'rules_only';
  let pipelineNotice: string | null = null;

  if (freeTextNotes.length > 0) {
    const freeTextJoined = freeTextNotes.join('\n');
    const freeResult = await runV2ReplyPipeline({
      replyMessage: freeTextJoined,
      projectType,
      customDecisionMap,
      v1Items,
      resolvedVia: 'Reply Link',
      signal,
      onStep,
      skipNetwork,
    });
    pipelineMode = freeResult.pipelineMode;
    pipelineNotice = freeResult.pipelineNotice;
    extraVerified = freeResult.mergedItems.filter(
      (i) => i.source === 'reply_v2' && i.status === 'confirmed'
    );
  }

  const combinedReplyVerified: VerifiedItem[] = [];
  const seenKeys = new Set<string>();
  for (const item of [...deterministicVerified, ...extraVerified]) {
    if (seenKeys.has(item.decisionKey)) continue;
    seenKeys.add(item.decisionKey);
    const quoteIdx = formattedReply.indexOf(item.exactQuote);
    combinedReplyVerified.push({
      ...item,
      startIndex:
        quoteIdx !== -1 && item.exactQuote.length > 0 ? quoteIdx : null,
      endIndex:
        quoteIdx !== -1 && item.exactQuote.length > 0
          ? quoteIdx + item.exactQuote.length
          : null,
    });
  }

  const { mergedItems, resolvedCount, changeLogEntries } = mergeV2ReplyItems(
    v1Items,
    combinedReplyVerified,
    projectType,
    customDecisionMap,
    'Reply Link'
  );

  return {
    cleanedReply: formattedReply,
    mergedItems,
    resolvedCount,
    changeLogEntries,
    pipelineMode,
    pipelineNotice,
    replyPiiCounts: pii.counts,
    replyContacts: pii.contacts,
  };
}

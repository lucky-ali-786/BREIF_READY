import { MAX_CLIENT_MESSAGE_CHARS, enforceLengthLimit } from '../guardrails';
import { maskPiiLocally } from '../piiMasker';
import { sanitizePastedPlainText } from '../sanitize';
import type {
  CandidateItem,
  ExtractedLocalContacts,
  PipelineMode,
  ProjectType,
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
import { runDeterministicRuleScan } from './ruleScan';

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
    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get('Retry-After') || '60';
      return {
        mode: 'rules_only',
        items: [],
        notice: `Too many requests — please wait ${retryAfter}s before trying again.`,
      };
    }

    if (!res.ok) {
      return {
        mode: 'rules_only',
        items: [],
        notice: null,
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
      notice: null,
    };
  }
}

export async function runInitialPipeline(
  options: RunAnalysisOptions
): Promise<RunAnalysisResult> {
  const { rawMessage, overrideProjectType, signal, onStep, skipNetwork } =
    options;

  const sanitized = sanitizePastedPlainText(rawMessage);
  const { text: bounded, truncated } = enforceLengthLimit(
    sanitized,
    MAX_CLIENT_MESSAGE_CHARS
  );

  onStep?.({ stepIndex: 0, label: PIPELINE_STEPS[0] });
  const pii = maskPiiLocally(bounded);
  if (!skipNetwork) await sleep(110, signal);

  onStep?.({ stepIndex: 1, label: PIPELINE_STEPS[1] });
  const ruleScan = runDeterministicRuleScan(bounded, overrideProjectType);
  const projectType = overrideProjectType ?? ruleScan.detectedProjectType;
  if (!skipNetwork) await sleep(110, signal);

  onStep?.({ stepIndex: 2, label: PIPELINE_STEPS[2] });
  const aiResult = skipNetwork
    ? { mode: 'rules_only' as PipelineMode, items: [], notice: null }
    : await fetchAiCandidates(
        {
          maskedText: pii.maskedText,
          projectType,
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
  v1Items: VerifiedItem[];
  sentQuestions?: SentQuestionItem[];
  signal?: AbortSignal;
  onStep?: (progress: PipelineStepProgress) => void;
  skipNetwork?: boolean;
}

export interface RunV2ReplyResult {
  cleanedReply: string;
  mergedItems: VerifiedItem[];
  resolvedCount: number;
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
    v1Items,
    sentQuestions,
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
      : buildSentQuestionsSnapshot(projectType, v1Items);

  onStep?.({ stepIndex: 0, label: PIPELINE_STEPS[0] });
  const pii = maskPiiLocally(bounded);
  if (!skipNetwork) await sleep(100, signal);

  onStep?.({ stepIndex: 1, label: PIPELINE_STEPS[1] });
  const ruleScan = runDeterministicRuleScan(bounded, projectType);
  const optionCandidates = resolveOptionReplyCandidates(
    bounded,
    effectiveSentQuestions,
    projectType
  );
  if (!skipNetwork) await sleep(100, signal);

  onStep?.({ stepIndex: 2, label: PIPELINE_STEPS[2] });
  const aiResult = skipNetwork
    ? { mode: 'rules_only' as PipelineMode, items: [], notice: null }
    : await fetchAiCandidates(
        {
          maskedText: pii.maskedText,
          projectType,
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

  const { mergedItems, resolvedCount } = mergeV2ReplyItems(
    v1Items,
    replyVerified,
    projectType
  );

  return {
    cleanedReply: bounded,
    mergedItems,
    resolvedCount,
    pipelineMode: aiResult.mode,
    pipelineNotice: aiResult.notice,
    replyPiiCounts: pii.counts,
    replyContacts: pii.contacts,
  };
}

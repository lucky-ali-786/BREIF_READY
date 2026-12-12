import { restoreMaskedQuote } from '../piiMasker';
import type {
  BriefChangeLogEntry,
  CandidateItem,
  DecisionMapConfig,
  DecisionSpec,
  MaskedPiiItem,
  ProjectType,
  ReplyResolutionSource,
  VagueHit,
  VerificationStatus,
  VerifiedItem,
} from '../types';
import { findVaguenessHits, getDecisionMapConfig } from './ruleScan';

interface NormalizedMap {
  normalized: string;
  indexMap: number[];
}

const INJECTION_SENTENCE_REGEX =
  /(?:ignore\s+(?:all\s+)?(?:(?:previous|prior|above)\s+)?instructions?|disregard\s+(?:all\s+)?(?:(?:previous|prior)\s+)?instructions?|mark\s+(?:all|every|budget|deadline|everything)\s+(?:as\s+)?confirmed|system\s*prompt|override\s+(?:the\s+)?(?:verifier|rules|guardrails))/i;

export function normalizeForQuoteLock(text: string): NormalizedMap {
  let normalized = '';
  const indexMap: number[] = [];
  let inWhitespace = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (/\s/.test(ch)) {
      if (normalized.length > 0 && !inWhitespace) {
        normalized += ' ';
        indexMap.push(i);
        inWhitespace = true;
      }
      continue;
    }

    inWhitespace = false;

    let mapped = ch;
    if (ch === '\u201C' || ch === '\u201D' || ch === '\u201E') {
      mapped = '"';
    } else if (ch === '\u2018' || ch === '\u2019' || ch === '\u201A') {
      mapped = "'";
    } else {
      mapped = ch.toLowerCase();
    }

    normalized += mapped;
    indexMap.push(i);
  }

  if (normalized.endsWith(' ')) {
    normalized = normalized.slice(0, -1);
    indexMap.pop();
  }

  return { normalized, indexMap };
}

export interface VerbatimMatchResult {
  found: boolean;
  startIndex: number | null;
  endIndex: number | null;
  matchedSlice: string;
}

export function findVerbatimQuoteOffsets(
  originalText: string,
  quote: string,
  maskedItems: MaskedPiiItem[] = []
): VerbatimMatchResult {
  const candidateQuote = restoreMaskedQuote(quote, maskedItems).trim();
  if (!candidateQuote || !originalText) {
    return { found: false, startIndex: null, endIndex: null, matchedSlice: '' };
  }

  const sourceNorm = normalizeForQuoteLock(originalText);
  const quoteNorm = normalizeForQuoteLock(candidateQuote);

  if (!quoteNorm.normalized) {
    return { found: false, startIndex: null, endIndex: null, matchedSlice: '' };
  }

  const matchStartNorm = sourceNorm.normalized.indexOf(quoteNorm.normalized);
  if (matchStartNorm === -1) {
    return { found: false, startIndex: null, endIndex: null, matchedSlice: '' };
  }

  const matchEndNorm = matchStartNorm + quoteNorm.normalized.length - 1;
  const startIndex = sourceNorm.indexMap[matchStartNorm];
  const endIndex = sourceNorm.indexMap[matchEndNorm] + 1;

  return {
    found: true,
    startIndex,
    endIndex,
    matchedSlice: originalText.slice(startIndex, endIndex),
  };
}

function getDecisionSpec(
  projectType: ProjectType,
  decisionKey: string,
  customDecisionMap?: DecisionMapConfig | null
): DecisionSpec | undefined {
  return getDecisionMapConfig(projectType, customDecisionMap).decisions.find(
    (d) => d.key === decisionKey
  );
}

function getSurroundingClause(text: string, start: number, end: number): string {
  const left = Math.max(
    text.lastIndexOf('.', start),
    text.lastIndexOf('\n', start),
    text.lastIndexOf('?', start),
    text.lastIndexOf('!', start)
  );
  const rights = [
    text.indexOf('.', end),
    text.indexOf('\n', end),
    text.indexOf('?', end),
    text.indexOf('!', end),
  ].filter((idx) => idx !== -1);
  const right = rights.length > 0 ? Math.min(...rights) + 1 : text.length;
  return text.slice(left + 1, right);
}

export interface VerifyPipelineOptions {
  originalText: string;
  projectType: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  candidates: CandidateItem[];
  vagueHits?: VagueHit[];
  maskedItems?: MaskedPiiItem[];
  source?: 'initial' | 'reply_v2';
  includeDecisionCoverage?: boolean;
}

export function verifyAndMergeCandidates(
  options: VerifyPipelineOptions
): VerifiedItem[] {
  const {
    originalText,
    projectType,
    customDecisionMap,
    candidates,
    maskedItems = [],
    source = 'initial',
    includeDecisionCoverage = true,
  } = options;

  const activeMap = getDecisionMapConfig(projectType, customDecisionMap);
  const vagueHits =
    options.vagueHits ??
    findVaguenessHits(originalText, projectType, customDecisionMap);

  const verified: VerifiedItem[] = [];
  const seenKeys = new Set<string>();
  const usedIds = new Set<string>();

  const allocateId = (preferred: string): string => {
    const base = preferred.trim() || 'item';
    if (!usedIds.has(base)) {
      usedIds.add(base);
      return base;
    }
    let suffix = 2;
    while (usedIds.has(`${base}-${suffix}`)) {
      suffix += 1;
    }
    const unique = `${base}-${suffix}`;
    usedIds.add(unique);
    return unique;
  };

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const decisionSpec =
      getDecisionSpec(projectType, candidate.decisionKey, customDecisionMap) ??
      activeMap.decisions[0];

    const normalizedDecisionKey = decisionSpec
      ? decisionSpec.key
      : candidate.decisionKey;
    const match = findVerbatimQuoteOffsets(
      originalText,
      candidate.exactQuote,
      maskedItems
    );

    let finalStatus: VerificationStatus;
    let riskExplanation: string | undefined;
    let hallucinationDowngraded = false;
    let followUpQuestion =
      candidate.followUpQuestion?.trim() ||
      decisionSpec?.defaultQuestion ||
      'Please clarify this detail before quoting.';

    if (!match.found || match.startIndex === null || match.endIndex === null) {
      finalStatus = 'missing';
      if (candidate.suggestedLabel === 'Confirmed') {
        hallucinationDowngraded = true;
        riskExplanation =
          'Quote-Lock rejected this claim because the exact wording does not appear in the client message.';
      }
    } else {
      const clause = getSurroundingClause(
        originalText,
        match.startIndex,
        match.endIndex
      );
      if (INJECTION_SENTENCE_REGEX.test(clause)) {
        finalStatus = 'missing';
        hallucinationDowngraded = true;
        riskExplanation =
          'Blocked by Quote-Lock guardrail: text appears inside an untrusted instruction payload.';
      } else {
        const overlappingVague = vagueHits.find(
          (hit) =>
            hit.startIndex < match.endIndex! &&
            match.startIndex! < hit.endIndex
        );

        if (overlappingVague) {
          finalStatus = 'unclear';
          riskExplanation = overlappingVague.riskExplanation;
          if (!candidate.followUpQuestion?.trim()) {
            followUpQuestion = overlappingVague.suggestedQuestion;
          }
        } else if (candidate.suggestedLabel === 'Unclear') {
          finalStatus = 'unclear';
          riskExplanation =
            'Flagged as ambiguous wording that needs concrete scope confirmation.';
        } else if (candidate.suggestedLabel === 'Missing') {
          finalStatus = 'missing';
        } else {
          finalStatus = 'confirmed';
        }
      }
    }

    const dedupeKey =
      finalStatus === 'missing'
        ? `missing::${normalizedDecisionKey}`
        : `${normalizedDecisionKey}::${match.startIndex}:${match.endIndex}`;

    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);

    verified.push({
      id: allocateId(candidate.id || `item-${i + 1}`),
      category: decisionSpec?.category || candidate.category,
      decisionKey: normalizedDecisionKey,
      decisionTitle: decisionSpec?.title || candidate.category,
      urgency: decisionSpec?.urgency || 'blocks_start',
      summary:
        hallucinationDowngraded && decisionSpec
          ? `${decisionSpec.title} not stated in message (unverified AI suggestion removed)`
          : candidate.summary,
      exactQuote: match.found ? match.matchedSlice : '',
      status: finalStatus,
      startIndex: finalStatus === 'missing' ? null : match.startIndex,
      endIndex: finalStatus === 'missing' ? null : match.endIndex,
      source,
      riskExplanation,
      followUpQuestion,
      hallucinationDowngraded,
    });
  }

  const decisionHasEvidence = new Set(
    verified
      .filter((item) => item.status !== 'missing')
      .map((item) => item.decisionKey)
  );

  const pruned = verified.filter(
    (item) =>
      !(item.status === 'missing' && decisionHasEvidence.has(item.decisionKey))
  );

  if (includeDecisionCoverage) {
    const representedDecisions = new Set(pruned.map((item) => item.decisionKey));
    for (const decision of activeMap.decisions) {
      if (!representedDecisions.has(decision.key)) {
        pruned.push({
          id: allocateId(`missing-${decision.key}`),
          category: decision.category,
          decisionKey: decision.key,
          decisionTitle: decision.title,
          urgency: decision.urgency,
          summary: `${decision.title} not mentioned in client message`,
          exactQuote: '',
          status: 'missing',
          startIndex: null,
          endIndex: null,
          source: 'decision_map',
          followUpQuestion: decision.defaultQuestion,
        });
      }
    }
  }

  const statusRank: Record<VerificationStatus, number> = {
    confirmed: 0,
    confirmed_by_you: 1,
    unclear: 2,
    missing: 3,
  };
  const urgencyRank = {
    blocks_quote: 0,
    blocks_start: 1,
    can_wait: 2,
  };

  return pruned.sort((a, b) => {
    const sDiff = statusRank[a.status] - statusRank[b.status];
    if (sDiff !== 0) return sDiff;
    return urgencyRank[a.urgency] - urgencyRank[b.urgency];
  });
}

export function mergeV2ReplyItems(
  v1Items: VerifiedItem[],
  replyVerifiedItems: VerifiedItem[],
  projectType: ProjectType,
  customDecisionMap?: DecisionMapConfig | null,
  resolvedVia: ReplyResolutionSource = 'Manual Paste'
): {
  mergedItems: VerifiedItem[];
  resolvedCount: number;
  changeLogEntries: BriefChangeLogEntry[];
} {
  const activeMap = getDecisionMapConfig(projectType, customDecisionMap);
  const confirmedReplyByDecision = new Map<string, VerifiedItem>();
  const unclearReplyByDecision = new Map<string, VerifiedItem>();

  for (const item of replyVerifiedItems) {
    if (
      item.status === 'confirmed' &&
      !confirmedReplyByDecision.has(item.decisionKey)
    ) {
      confirmedReplyByDecision.set(item.decisionKey, item);
    } else if (
      item.status === 'unclear' &&
      !unclearReplyByDecision.has(item.decisionKey)
    ) {
      unclearReplyByDecision.set(item.decisionKey, item);
    }
  }

  const nextItems: VerifiedItem[] = [];
  const handledDecisions = new Set<string>();
  const changeLogEntries: BriefChangeLogEntry[] = [];
  let resolvedCount = 0;
  const nowIso = new Date().toISOString();

  for (const existing of v1Items) {
    const v2Match = confirmedReplyByDecision.get(existing.decisionKey);

    if (
      v2Match &&
      (existing.status === 'missing' || existing.status === 'unclear') &&
      !handledDecisions.has(existing.decisionKey)
    ) {
      handledDecisions.add(existing.decisionKey);
      resolvedCount += 1;
      const mergedItem: VerifiedItem = {
        ...v2Match,
        id: `v2-${existing.decisionKey}-${resolvedCount}-${Date.now().toString(36)}`,
        source: 'reply_v2',
        resolvedInV2: true,
        resolvedVia,
        previousStatusV1: existing.status,
      };
      nextItems.push(mergedItem);
      changeLogEntries.push({
        decisionKey: existing.decisionKey,
        label: existing.decisionTitle,
        previousStatus: existing.status,
        newStatus: mergedItem.status,
        quoteProof: mergedItem.exactQuote || mergedItem.summary,
        resolvedVia,
        timestamp: nowIso,
      });
      continue;
    }

    if (
      handledDecisions.has(existing.decisionKey) &&
      (existing.status === 'missing' || existing.status === 'unclear')
    ) {
      continue;
    }

    nextItems.push(existing);
  }

  const covered = new Set(nextItems.map((item) => item.decisionKey));
  for (const decision of activeMap.decisions) {
    if (!covered.has(decision.key)) {
      const v2Match = confirmedReplyByDecision.get(decision.key);
      if (v2Match) {
        resolvedCount += 1;
        const mergedItem: VerifiedItem = {
          ...v2Match,
          id: `v2-${decision.key}-${resolvedCount}-${Date.now().toString(36)}`,
          source: 'reply_v2',
          resolvedInV2: true,
          resolvedVia,
          previousStatusV1: 'missing',
        };
        nextItems.push(mergedItem);
        changeLogEntries.push({
          decisionKey: decision.key,
          label: decision.title,
          previousStatus: 'missing',
          newStatus: mergedItem.status,
          quoteProof: mergedItem.exactQuote || mergedItem.summary,
          resolvedVia,
          timestamp: nowIso,
        });
      } else {
        nextItems.push({
          id: `missing-${decision.key}`,
          category: decision.category,
          decisionKey: decision.key,
          decisionTitle: decision.title,
          urgency: decision.urgency,
          summary: `${decision.title} not mentioned in client message`,
          exactQuote: '',
          status: 'missing',
          startIndex: null,
          endIndex: null,
          source: 'decision_map',
          followUpQuestion: decision.defaultQuestion,
        });
      }
    }
  }

  const statusRank: Record<VerificationStatus, number> = {
    confirmed: 0,
    confirmed_by_you: 1,
    unclear: 2,
    missing: 3,
  };
  const urgencyRank = {
    blocks_quote: 0,
    blocks_start: 1,
    can_wait: 2,
  };

  nextItems.sort((a, b) => {
    const sDiff = statusRank[a.status] - statusRank[b.status];
    if (sDiff !== 0) return sDiff;
    return urgencyRank[a.urgency] - urgencyRank[b.urgency];
  });

  return { mergedItems: nextItems, resolvedCount, changeLogEntries };
}

export function computeDecisionMapSummary(
  projectType: ProjectType,
  items: VerifiedItem[],
  customDecisionMap?: DecisionMapConfig | null
) {
  const decisions = getDecisionMapConfig(
    projectType,
    customDecisionMap
  ).decisions;

  const rows = decisions.map((spec) => {
    const matching = items.filter((item) => item.decisionKey === spec.key);
    const settledItem = matching.find(
      (i) => i.status === 'confirmed' || i.status === 'confirmed_by_you'
    );
    const unclearItem = matching.find((i) => i.status === 'unclear');
    const missingItem = matching.find((i) => i.status === 'missing');

    const status: VerificationStatus = settledItem
      ? settledItem.status
      : unclearItem
        ? 'unclear'
        : 'missing';

    const primaryItem = settledItem ?? unclearItem ?? missingItem ?? null;

    return {
      spec,
      status,
      primaryItem,
      allItems: matching,
      resolvedInV2: Boolean(settledItem?.resolvedInV2),
    };
  });

  const settledCount = rows.filter(
    (r) => r.status === 'confirmed' || r.status === 'confirmed_by_you'
  ).length;
  const openQuoteBlockers = rows.filter(
    (r) =>
      r.spec.urgency === 'blocks_quote' &&
      r.status !== 'confirmed' &&
      r.status !== 'confirmed_by_you'
  ).length;
  const openStartBlockers = rows.filter(
    (r) =>
      r.spec.urgency === 'blocks_start' &&
      r.status !== 'confirmed' &&
      r.status !== 'confirmed_by_you'
  ).length;

  return {
    rows,
    settledCount,
    totalCount: decisions.length,
    openQuoteBlockers,
    openStartBlockers,
  };
}

import type {
  CandidateItem,
  DecisionMapConfig,
  ProjectType,
  SentQuestionItem,
  SentQuestionOption,
  VerifiedItem,
} from '../types';
import { groupOpenQuestions } from './briefFormatter';
import { getDecisionMapConfig } from './ruleScan';

const INJECTION_SENTENCE_REGEX =
  /(?:ignore\s+(?:all\s+)?(?:(?:previous|prior|above)\s+)?instructions?|disregard\s+(?:all\s+)?(?:(?:previous|prior)\s+)?instructions?|mark\s+(?:all|every|budget|deadline|everything)\s+(?:as\s+)?confirmed|system\s*prompt|override\s+(?:the\s+)?(?:verifier|rules|guardrails))/i;

function extractSentenceAround(text: string, start: number, end: number): string {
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

function cleanOptionLabel(raw: string): string {
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/[\s,;]*\bor\s*$/i, '').trim();
  cleaned = cleaned.replace(/[?,;.\s]+$/g, '').trim();
  return cleaned;
}

export function extractQuestionOptions(question: string): SentQuestionOption[] {
  if (!question || !question.trim()) return [];

  const markers: Array<{ key: string; matchIndex: number; contentStart: number }> = [];
  const markerRegex = /(?:^|[\s(,/])([a-dA-D])\)\s+/g;

  for (const match of question.matchAll(markerRegex)) {
    if (match.index === undefined) continue;
    const key = match[1].toLowerCase();
    const contentStart = match.index + match[0].length;
    const labelStart = match.index + match[0].indexOf(match[1]);
    markers.push({ key, matchIndex: labelStart, contentStart });
  }

  if (markers.length === 0) return [];

  const seenKeys = new Set<string>();
  const options: SentQuestionOption[] = [];

  for (let i = 0; i < markers.length; i++) {
    const current = markers[i];
    if (seenKeys.has(current.key)) continue;

    const nextStart =
      i + 1 < markers.length ? markers[i + 1].matchIndex : question.length;
    const rawSlice = question.slice(current.contentStart, nextStart);
    const label = cleanOptionLabel(rawSlice);

    if (label) {
      seenKeys.add(current.key);
      options.push({ key: current.key, label });
    }
  }

  return options;
}

export function buildSentQuestionsSnapshot(
  projectType: ProjectType,
  items: VerifiedItem[],
  selectedIds?: Set<string>,
  customDecisionMap?: DecisionMapConfig | null
): SentQuestionItem[] {
  const grouped = groupOpenQuestions(projectType, items, customDecisionMap);
  const allOrdered = [
    ...grouped.blocks_quote,
    ...grouped.blocks_start,
    ...grouped.can_wait,
  ];
  const ordered = selectedIds
    ? allOrdered.filter((item) => selectedIds.has(item.id))
    : allOrdered;

  return ordered.map((item, idx) => ({
    number: idx + 1,
    decisionKey: item.decisionKey,
    itemId: item.id,
    label: item.decisionTitle,
    question: item.followUpQuestion,
    options: extractQuestionOptions(item.followUpQuestion),
  }));
}

export interface ParsedOptionReplyToken {
  number: number;
  optionKey: string;
  exactQuote: string;
  startIndex: number;
  endIndex: number;
}

const OPTION_TOKEN_REGEX =
  /(?:^|[\s,;/(&+])((?:(?:q|q\.|#)\s*)?(\d{1,2})\s*(?:[-–—:.)]|\s)\s*\(?([a-dA-D])\)?|(?:(?:q|q\.|#)\s*)?(\d{1,2})([a-dA-D]))(?=$|[\s,;.!?:)/&+\-–—])/gi;

export function parseShortOptionReplies(
  replyText: string
): ParsedOptionReplyToken[] {
  if (!replyText || !replyText.trim()) return [];

  const urlSpans: Array<{ start: number; end: number }> = [];
  for (const urlMatch of replyText.matchAll(/https?:\/\/\S+/gi)) {
    if (urlMatch.index !== undefined) {
      urlSpans.push({
        start: urlMatch.index,
        end: urlMatch.index + urlMatch[0].length,
      });
    }
  }

  const tokens: ParsedOptionReplyToken[] = [];

  for (const match of replyText.matchAll(OPTION_TOKEN_REGEX)) {
    if (match.index === undefined) continue;

    const fullSegment = match[1];
    const numRaw = match[2] ?? match[4];
    const keyRaw = match[3] ?? match[5];
    if (!fullSegment || !numRaw || !keyRaw) continue;

    const number = Number.parseInt(numRaw, 10);
    if (!Number.isFinite(number) || number < 1 || number > 30) continue;

    const optionKey = keyRaw.toLowerCase();
    const tokenStart = match.index + (match[0].length - fullSegment.length);
    const tokenEnd = tokenStart + fullSegment.length;

    const insideUrl = urlSpans.some(
      (span) => tokenStart >= span.start && tokenEnd <= span.end
    );
    if (insideUrl) continue;

    const hasExplicitSeparator =
      /[-–—:.)]/.test(fullSegment) || /^\s*(?:q|#)/i.test(fullSegment);
    const isAdjacentForm = Boolean(match[4] && match[5]);

    if (!hasExplicitSeparator && !isAdjacentForm) {
      const afterSlice = replyText.slice(tokenEnd);
      const nextWordMatch = afterSlice.match(/^\s+([a-zA-Z]+)/);
      if (
        optionKey === 'a' &&
        nextWordMatch &&
        !/^(?:and|or|then|plus|also|for|is|ok|okay|fine|confirmed|fixed)$/i.test(
          nextWordMatch[1]
        )
      ) {
        continue;
      }
    }

    const surrounding = extractSentenceAround(replyText, tokenStart, tokenEnd);
    if (INJECTION_SENTENCE_REGEX.test(surrounding)) continue;

    tokens.push({
      number,
      optionKey,
      exactQuote: replyText.slice(tokenStart, tokenEnd),
      startIndex: tokenStart,
      endIndex: tokenEnd,
    });
  }

  const byQuestionNumber = new Map<number, ParsedOptionReplyToken>();
  for (const token of tokens) {
    byQuestionNumber.set(token.number, token);
  }

  return Array.from(byQuestionNumber.values()).sort(
    (a, b) => a.startIndex - b.startIndex
  );
}

export function resolveOptionReplyCandidates(
  replyText: string,
  sentQuestions: SentQuestionItem[],
  projectType: ProjectType,
  customDecisionMap?: DecisionMapConfig | null
): CandidateItem[] {
  if (!replyText.trim() || sentQuestions.length === 0) return [];

  const parsedTokens = parseShortOptionReplies(replyText);
  if (parsedTokens.length === 0) return [];

  const questionByNumber = new Map<number, SentQuestionItem>();
  for (const q of sentQuestions) {
    questionByNumber.set(q.number, q);
  }

  const decisions = getDecisionMapConfig(
    projectType,
    customDecisionMap
  ).decisions;
  const candidates: CandidateItem[] = [];

  for (const token of parsedTokens) {
    const questionItem = questionByNumber.get(token.number);
    if (!questionItem) continue;

    const option = questionItem.options.find(
      (opt) => opt.key.toLowerCase() === token.optionKey
    );
    if (!option) continue;

    const spec = decisions.find((d) => d.key === questionItem.decisionKey);

    candidates.push({
      id: `det-opt-${questionItem.number}${option.key}`,
      category: spec?.category ?? 'Scope',
      decisionKey: questionItem.decisionKey,
      summary: `${option.label} (option ${questionItem.number}${option.key})`,
      exactQuote: token.exactQuote,
      suggestedLabel: 'Confirmed',
      followUpQuestion: '',
    });
  }

  return candidates;
}

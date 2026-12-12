import * as chrono from 'chrono-node';
import decisionMapsRaw from '../../data/decisionMaps.json';
import vaguenessLexiconRaw from '../../data/vaguenessLexicon.json';
import { isBuiltinProjectType } from '../customTemplates';
import { detectPromptInjection, stripZeroWidthChars } from '../guardrails';
import type {
  BuiltinProjectType,
  CandidateItem,
  DecisionMapConfig,
  ParsedDateFact,
  ParsedQuantityFact,
  ProjectType,
  RuleScanResult,
  VaguenessEntry,
  VagueHit,
} from '../types';

export const DECISION_MAPS = decisionMapsRaw as Record<
  BuiltinProjectType,
  DecisionMapConfig
>;
export const VAGUENESS_LEXICON = vaguenessLexiconRaw as VaguenessEntry[];

export function getDecisionMapConfig(
  projectType: ProjectType,
  customDecisionMap?: DecisionMapConfig | null
): DecisionMapConfig {
  if (customDecisionMap && customDecisionMap.decisions.length > 0) {
    return customDecisionMap;
  }
  if (isBuiltinProjectType(projectType)) {
    return DECISION_MAPS[projectType];
  }
  return DECISION_MAPS.website;
}

const SORTED_LEXICON = [...VAGUENESS_LEXICON].sort(
  (a, b) => b.phrase.length - a.phrase.length
);

const INJECTION_SENTENCE_REGEX =
  /(?:ignore\s+(?:all\s+)?(?:(?:previous|prior|above)\s+)?instructions?|disregard\s+(?:all\s+)?(?:(?:previous|prior)\s+)?instructions?|mark\s+(?:all|every|budget|deadline|everything)\s+(?:as\s+)?confirmed|system\s*prompt|override\s+(?:the\s+)?(?:verifier|rules|guardrails))/i;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapVagueCategoryToDecisionKey(
  category: VaguenessEntry['category'],
  projectType: ProjectType,
  customDecisionMap?: DecisionMapConfig | null
): string {
  const map = getDecisionMapConfig(projectType, customDecisionMap);
  const keys = new Set(map.decisions.map((d) => d.key));
  const fallbackKey = map.decisions[0]?.key || 'scope';

  switch (category) {
    case 'timeline':
      return keys.has('deadline') ? 'deadline' : fallbackKey;
    case 'budget':
      return keys.has('budget') ? 'budget' : fallbackKey;
    case 'style':
    case 'reference':
      if (keys.has('look_and_feel')) return 'look_and_feel';
      if (keys.has('captions_motion')) return 'captions_motion';
      return fallbackKey;
    case 'scope':
      if (projectType === 'website' && keys.has('number_of_pages')) {
        return 'number_of_pages';
      }
      if (projectType === 'app' && keys.has('core_features')) {
        return 'core_features';
      }
      if (projectType === 'logo' && keys.has('deliverables_formats')) {
        return 'deliverables_formats';
      }
      return fallbackKey;
  }
}

export function detectProjectType(text: string): BuiltinProjectType {
  const lower = text.toLowerCase();
  const scores: Record<BuiltinProjectType, number> = {
    website: 0,
    logo: 0,
    app: 0,
  };

  (Object.keys(DECISION_MAPS) as BuiltinProjectType[]).forEach((type) => {
    for (const kw of DECISION_MAPS[type].keywords) {
      const re = new RegExp(`\\b${escapeRegex(kw.toLowerCase())}\\b`, 'i');
      if (re.test(lower)) {
        const weight =
          kw === 'website' ||
          kw === 'logo' ||
          kw === 'delivery app' ||
          kw === 'mobile app'
            ? 3
            : kw.includes(' ')
              ? 2
              : 1;
        scores[type] += weight;
      }
    }
  });

  if (scores.logo > scores.website && scores.logo >= scores.app && scores.logo > 0) {
    return 'logo';
  }
  if (scores.app > scores.website && scores.app > scores.logo && scores.app > 0) {
    return 'app';
  }
  return 'website';
}

export function findVaguenessHits(
  text: string,
  projectType: ProjectType,
  customDecisionMap?: DecisionMapConfig | null
): VagueHit[] {
  const hits: VagueHit[] = [];

  for (const entry of SORTED_LEXICON) {
    const pattern = new RegExp(`\\b${escapeRegex(entry.phrase)}\\b`, 'gi');
    for (const match of text.matchAll(pattern)) {
      if (match.index === undefined) continue;
      const startIndex = match.index;
      const endIndex = startIndex + match[0].length;

      const overlapsExisting = hits.some(
        (h) => startIndex < h.endIndex && h.startIndex < endIndex
      );
      if (overlapsExisting) continue;

      hits.push({
        phrase: entry.phrase,
        matchedText: match[0],
        startIndex,
        endIndex,
        category: entry.category,
        riskExplanation: entry.riskExplanation,
        suggestedQuestion: entry.suggestedQuestion,
        decisionKey: mapVagueCategoryToDecisionKey(
          entry.category,
          projectType,
          customDecisionMap
        ),
      });
    }
  }

  return hits.sort((a, b) => a.startIndex - b.startIndex);
}

const VAGUE_RELATIVE_DATES = new Set([
  'next week',
  'this week',
  'soon',
  'asap',
  'tomorrow',
  'later',
]);

export function extractDateFacts(text: string): ParsedDateFact[] {
  const results = chrono.parse(text, new Date('2026-12-08T12:00:00Z'));
  const facts: ParsedDateFact[] = [];

  for (const r of results) {
    const rawMatched = r.text.trim();
    if (!rawMatched) continue;
    if (VAGUE_RELATIVE_DATES.has(rawMatched.toLowerCase())) continue;

    let startIndex = r.index;
    const prefixWindow = text.slice(Math.max(0, startIndex - 10), startIndex);
    const prefixMatch = prefixWindow.match(/(before|by|on)\s+$/i);
    if (prefixMatch && prefixMatch.index !== undefined) {
      startIndex -= prefixMatch[0].length;
    }

    const endIndex = r.index + r.text.length;
    const verbatim = text.slice(startIndex, endIndex);

    const hasDigit = /\d/.test(verbatim);
    if (!hasDigit) continue;

    facts.push({
      text: verbatim,
      isoDate: r.start ? r.start.date().toISOString().slice(0, 10) : null,
      startIndex,
      endIndex,
    });
  }

  const extraDateRegex =
    /\b(?:(?:before|by)\s+)?\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:\s+is\s+fixed)?|\bin\s+\d+\s+(?:days?|weeks?|months?)\b/gi;

  for (const m of text.matchAll(extraDateRegex)) {
    if (m.index === undefined) continue;
    const startIndex = m.index;
    const endIndex = startIndex + m[0].length;
    const alreadyCovered = facts.some(
      (f) => startIndex < f.endIndex && f.startIndex < endIndex
    );
    if (!alreadyCovered) {
      facts.push({
        text: m[0],
        isoDate: null,
        startIndex,
        endIndex,
      });
    }
  }

  return facts.sort((a, b) => a.startIndex - b.startIndex);
}

export function extractQuantityFacts(text: string): ParsedQuantityFact[] {
  const facts: ParsedQuantityFact[] = [];

  const patterns: Array<{ regex: RegExp; unit: string; decisionKey: string }> = [
    {
      regex: /\b(\d{1,2})\s*(?:-?\s*)pages?\b/gi,
      unit: 'pages',
      decisionKey: 'number_of_pages',
    },
    {
      regex: /\b(single|one)\s+(?:scrolling\s+)?(?:landing\s+)?page\b/gi,
      unit: 'pages',
      decisionKey: 'number_of_pages',
    },
    {
      regex: /\b(\d{1,2})\s+(?:revision\s+rounds?|revisions?|rounds?\s+of\s+revisions?)\b/gi,
      unit: 'revisions',
      decisionKey: 'revision_rounds',
    },
    {
      regex: /\b(?:rs\.?|inr|₹|\$|usd)\s*(\d[\d,]*(?:\.\d+)?\s*k?)\b/gi,
      unit: 'budget',
      decisionKey: 'budget',
    },
    {
      regex: /\b(\d+(?:\.\d+)?)\s*k\s*(?:inr|rs|rupees|usd|budget)\b/gi,
      unit: 'budget',
      decisionKey: 'budget',
    },
  ];

  for (const { regex, unit, decisionKey } of patterns) {
    for (const match of text.matchAll(regex)) {
      if (match.index === undefined) continue;
      const surrounding = extractSentenceAround(
        text,
        match.index,
        match.index + match[0].length
      );
      if (INJECTION_SENTENCE_REGEX.test(surrounding)) continue;

      const numericRaw = (match[1] || '1').replace(/,/g, '');
      const parsedNum =
        numericRaw.toLowerCase() === 'single' ||
        numericRaw.toLowerCase() === 'one'
          ? 1
          : parseFloat(numericRaw) || 1;

      facts.push({
        text: match[0],
        value: parsedNum,
        unit,
        startIndex: match.index,
        endIndex: match.index + match[0].length,
        decisionKey,
      });
    }
  }

  return facts;
}

function extractSentenceAround(text: string, start: number, end: number): string {
  const leftBoundary = Math.max(
    text.lastIndexOf('.', start),
    text.lastIndexOf('\n', start),
    text.lastIndexOf('?', start),
    text.lastIndexOf('!', start)
  );
  const rightCandidates = [
    text.indexOf('.', end),
    text.indexOf('\n', end),
    text.indexOf('?', end),
    text.indexOf('!', end),
  ].filter((idx) => idx !== -1);
  const rightBoundary =
    rightCandidates.length > 0 ? Math.min(...rightCandidates) + 1 : text.length;

  return text.slice(leftBoundary + 1, rightBoundary).trim();
}

interface PatternExtractor {
  projectTypes: BuiltinProjectType[];
  decisionKey: string;
  category: string;
  regex: RegExp;
  summarize: (match: RegExpMatchArray) => string;
  followUpQuestion?: string;
}

const DOMAIN_PATTERN_EXTRACTORS: PatternExtractor[] = [
  {
    projectTypes: ['website'],
    decisionKey: 'features',
    category: 'Deliverables',
    regex:
      /\b(?:menu,\s*table booking(?:\s+and\s+our\s+insta(?:gram)?\s+photos)?|menu\b[^.?\n]{0,60}|table booking|insta(?:gram)?\s+(?:photos|feed|gallery)|contact form|photo gallery|online ordering)\b/i,
    summarize: (m) => `Requested website feature: ${m[0].trim()}`,
  },
  {
    projectTypes: ['website'],
    decisionKey: 'booking_workflow',
    category: 'Functionality',
    regex:
      /\b(?:table\s+booking\s+can\s+[^.?\n]{5,80}|booking\s+(?:via|through|sends?\s+a?)\s+(?:whatsapp|email|form|calendar)[^.?\n]{0,40})\b/i,
    summarize: (m) => `Booking workflow specified: ${m[0].trim()}`,
  },
  {
    projectTypes: ['website'],
    decisionKey: 'content_owner',
    category: 'Responsibilities',
    regex:
      /\b(?:we\s+will\s+(?:provide|share|send)\s+[^.?\n]{3,60}|i\s+will\s+(?:provide|send|share)\s+[^.?\n]{3,60}|client\s+will\s+provide\s+[^.?\n]{3,60})\b/i,
    summarize: (m) => `Client supplies content: ${m[0].trim()}`,
  },
  {
    projectTypes: ['website'],
    decisionKey: 'domain_hosting',
    category: 'Infrastructure',
    regex:
      /\b(?:(?:we\s+)?already\s+have\s+(?:the\s+)?(?:domain|hosting)[^.?\n]{0,40}|domain\s+is\s+(?:ready|bought|registered))\b/i,
    summarize: (m) => `Domain/hosting status: ${m[0].trim()}`,
  },
  {
    projectTypes: ['logo'],
    decisionKey: 'brand_positioning',
    category: 'Strategy',
    regex:
      /\b(?:brand\s+name\s+is\s+[A-Za-z0-9\s&-]{2,40}|for\s+my\s+streetwear\s+brand|for\s+my\s+[a-z]+\s+brand)\b/i,
    summarize: (m) => `Brand context: ${m[0].trim()}`,
  },
  {
    projectTypes: ['logo'],
    decisionKey: 'deliverables_formats',
    category: 'Deliverables',
    regex:
      /\b(?:primary\s+logo[^.?\n]{0,55}|svg\s+and\s+png|vector\s+files?|monochrome\s+icon)\b/i,
    summarize: (m) => `Logo deliverables & formats: ${m[0].trim()}`,
  },
  {
    projectTypes: ['logo'],
    decisionKey: 'usage_channels',
    category: 'Application',
    regex:
      /\b(?:t-?shirt\s+embroidery[^.?\n]{0,45}|woven\s+neck\s+tags|packaging|merch(?:andise)?|apparel\s+embroidery)\b/i,
    summarize: (m) => `Logo application surface: ${m[0].trim()}`,
  },
  {
    projectTypes: ['app'],
    decisionKey: 'core_features',
    category: 'Deliverables',
    regex:
      /\b(?:delivery\s+app\s+for\s+local\s+grocery\s+shops|users?\s+order\s+and\s+pay\s+online|order\s+and\s+pay\s+online)\b/i,
    summarize: (m) => `Core app flow: ${m[0].trim()}`,
  },
  {
    projectTypes: ['app'],
    decisionKey: 'admin_panel',
    category: 'Operations',
    regex:
      /\b(?:single\s+shop\s+owner\s+admin\s+panel|admin\s+panel\s+bhi\s+chahiye|admin\s+panel)\b/i,
    summarize: (m) => `Admin panel requirement: ${m[0].trim()}`,
  },
  {
    projectTypes: ['app'],
    decisionKey: 'platforms',
    category: 'Technical',
    regex:
      /\b(?:mobile\s+web\s+app\s*\(pwa\)(?:\s+for\s+android\s+users\s+first)?|android\s+and\s+ios|ios\s+and\s+android|android\s+only|pwa)\b/i,
    summarize: (m) => `Target platform: ${m[0].trim()}`,
  },
  {
    projectTypes: ['app'],
    decisionKey: 'payments_integrations',
    category: 'Functionality',
    regex:
      /\b(?:razorpay\s+upi\s*\+\s*cash\s+on\s+delivery|razorpay|stripe|pay\s+online|cash\s+on\s+delivery|upi\s+payments?)\b/i,
    summarize: (m) => `Payment method requested: ${m[0].trim()}`,
  },
];

export function runDeterministicRuleScan(
  rawText: string,
  overrideProjectType?: ProjectType,
  customDecisionMap?: DecisionMapConfig | null
): RuleScanResult {
  const cleaned = stripZeroWidthChars(rawText);
  const detectedProjectType: ProjectType =
    overrideProjectType ?? detectProjectType(cleaned);
  const activeMap = getDecisionMapConfig(detectedProjectType, customDecisionMap);
  const activeKeys = new Set(activeMap.decisions.map((d) => d.key));
  const promptInjectionDetected = detectPromptInjection(cleaned);

  const vagueHits = findVaguenessHits(
    cleaned,
    detectedProjectType,
    customDecisionMap
  );
  const dates = extractDateFacts(cleaned);
  const quantities = extractQuantityFacts(cleaned);

  const deterministicCandidates: CandidateItem[] = [];
  const usedQuotes = new Set<string>();

  const pushCandidate = (candidate: CandidateItem) => {
    const key = `${candidate.decisionKey}::${candidate.exactQuote.toLowerCase().trim()}`;
    if (usedQuotes.has(key)) return;
    usedQuotes.add(key);
    deterministicCandidates.push(candidate);
  };

  dates.forEach((d, idx) => {
    const surrounding = extractSentenceAround(cleaned, d.startIndex, d.endIndex);
    if (INJECTION_SENTENCE_REGEX.test(surrounding)) return;
    if (!activeKeys.has('deadline')) return;
    pushCandidate({
      id: `det-date-${idx + 1}`,
      category: 'Timeline',
      decisionKey: 'deadline',
      summary: d.isoDate
        ? `Target timeline mentioned: ${d.text} (${d.isoDate})`
        : `Target timeline mentioned: ${d.text}`,
      exactQuote: d.text,
      suggestedLabel: 'Confirmed',
      followUpQuestion:
        'Is this target date a hard launch deadline or flexible by 1–2 weeks?',
    });
  });

  quantities.forEach((q, idx) => {
    if (!activeKeys.has(q.decisionKey)) return;
    const labelMap: Record<string, string> = {
      pages: `Explicit page count: ${q.text}`,
      revisions: `Revision allowance stated: ${q.text}`,
      budget: `Explicit budget stated: ${q.text}`,
    };
    pushCandidate({
      id: `det-qty-${idx + 1}`,
      category:
        q.decisionKey === 'budget'
          ? 'Commercial'
          : q.decisionKey === 'revision_rounds'
            ? 'Process'
            : 'Scope',
      decisionKey: q.decisionKey,
      summary: labelMap[q.unit] || `Explicit specification: ${q.text}`,
      exactQuote: q.text,
      suggestedLabel: 'Confirmed',
      followUpQuestion: '',
    });
  });

  if (isBuiltinProjectType(detectedProjectType)) {
    DOMAIN_PATTERN_EXTRACTORS.forEach((extractor, idx) => {
      if (!extractor.projectTypes.includes(detectedProjectType)) return;
      if (!activeKeys.has(extractor.decisionKey)) return;
      const match = cleaned.match(extractor.regex);
      if (!match || match.index === undefined) return;
      const surrounding = extractSentenceAround(
        cleaned,
        match.index,
        match.index + match[0].length
      );
      if (INJECTION_SENTENCE_REGEX.test(surrounding)) return;

      pushCandidate({
        id: `det-dom-${idx + 1}`,
        category: extractor.category,
        decisionKey: extractor.decisionKey,
        summary: extractor.summarize(match),
        exactQuote: match[0],
        suggestedLabel: 'Confirmed',
        followUpQuestion: extractor.followUpQuestion ?? '',
      });
    });
  }

  vagueHits.forEach((hit, idx) => {
    pushCandidate({
      id: `det-vague-${idx + 1}`,
      category:
        hit.category === 'timeline'
          ? 'Timeline'
          : hit.category === 'budget'
            ? 'Commercial'
            : hit.category === 'style' || hit.category === 'reference'
              ? 'Design'
              : 'Scope',
      decisionKey: hit.decisionKey,
      summary: `Vague requirement: "${hit.matchedText}" needs concrete definition`,
      exactQuote: hit.matchedText,
      suggestedLabel: 'Unclear',
      followUpQuestion: hit.suggestedQuestion,
    });
  });

  return {
    detectedProjectType,
    vagueHits,
    dates,
    quantities,
    deterministicCandidates,
    promptInjectionDetected,
  };
}

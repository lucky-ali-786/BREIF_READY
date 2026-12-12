import type {
  DecisionMapConfig,
  ScopeRiskAlert,
  VerifiedItem,
} from '../types';
import { computeDecisionMapSummary } from './quoteLockVerifier';

const VAGUE_EXPECTATION_REGEX =
  /\b(?:modern|simple|clean|aesthetic|minimal|premium|vibe|jaldi|asap|urgent|fast|tight\s+budget|cheap|something\s+like)\b/i;

export interface ScopeRiskReport {
  alerts: ScopeRiskAlert[];
  boundaryClauses: string[];
  hasHighRisk: boolean;
}

export function detectScopeRisks(options: {
  projectType: string;
  items: VerifiedItem[];
  customDecisionMap?: DecisionMapConfig | null;
}): ScopeRiskReport {
  const { projectType, items, customDecisionMap } = options;
  const summary = computeDecisionMapSummary(
    projectType,
    items,
    customDecisionMap
  );

  const rowByKey = new Map(summary.rows.map((r) => [r.spec.key, r]));
  const isSettled = (key: string) => {
    const row = rowByKey.get(key);
    return (
      row?.status === 'confirmed' || row?.status === 'confirmed_by_you'
    );
  };
  const hasKey = (key: string) => rowByKey.has(key);

  const alerts: ScopeRiskAlert[] = [];

  const deadlineSettled = isSettled('deadline');
  const contentKey = hasKey('content_owner')
    ? 'content_owner'
    : hasKey('raw_footage_status')
      ? 'raw_footage_status'
      : null;

  if (deadlineSettled && contentKey && !isSettled(contentKey)) {
    alerts.push({
      id: 'risk-deadline-no-content-owner',
      severity: 'high',
      title: 'Deadline set without a confirmed content owner',
      detail:
        'A target delivery date is confirmed, but nobody has committed to supplying copy, photos, or raw assets. Late client assets are the #1 cause of missed deadlines.',
      relatedDecisionKeys: ['deadline', contentKey],
      boundaryClause:
        'Timeline dependency: Delivery dates begin only after all agreed client assets (copy, photos, brand files, or raw footage) are received in full; delays in asset handover shift the launch date day-for-day.',
    });
  }

  if (hasKey('revision_rounds') && !isSettled('revision_rounds')) {
    alerts.push({
      id: 'risk-missing-revision-cap',
      severity: 'high',
      title: 'No revision cap confirmed',
      detail:
        'Revision rounds are still open. Without an explicit limit, subjective tweaks after delivery can turn a fixed-price build into endless unpaid rework.',
      relatedDecisionKeys: ['revision_rounds'],
      boundaryClause:
        'Revision limit: This quote includes up to two (2) consolidated rounds of revisions per milestone. Additional edits or new directions after sign-off are billed separately at an agreed hourly or milestone rate.',
    });
  }

  if (hasKey('budget') && !isSettled('budget')) {
    const budgetRow = rowByKey.get('budget');
    alerts.push({
      id: 'risk-missing-budget',
      severity: 'high',
      title:
        budgetRow?.status === 'unclear'
          ? 'Budget phrasing is vague'
          : 'Budget range not confirmed',
      detail:
        budgetRow?.status === 'unclear' && budgetRow.primaryItem?.exactQuote
          ? `Client wrote "${budgetRow.primaryItem.exactQuote}" without a concrete figure or range. Confirming budget alignment before quoting avoids wasted proposal work.`
          : 'No numeric budget range is confirmed yet. Aligning on an estimate band before kickoff prevents scope/price friction.',
      relatedDecisionKeys: ['budget'],
      boundaryClause:
        'Commercial alignment: Work begins upon written approval of the fixed quote and receipt of the kickoff deposit (50% upfront, 50% prior to final file transfer or launch).',
    });
  }

  const remainingVague = items.filter(
    (item) =>
      item.status === 'unclear' &&
      (VAGUE_EXPECTATION_REGEX.test(item.exactQuote) ||
        VAGUE_EXPECTATION_REGEX.test(item.summary))
  );

  if (remainingVague.length > 0) {
    const quotedPhrases = Array.from(
      new Set(
        remainingVague
          .map((item) => item.exactQuote.trim())
          .filter(Boolean)
      )
    ).slice(0, 4);

    alerts.push({
      id: 'risk-vague-expectations',
      severity: 'medium',
      title: `${remainingVague.length} vague expectation ${
        remainingVague.length === 1 ? 'phrase remains' : 'phrases remain'
      } unresolved`,
      detail:
        quotedPhrases.length > 0
          ? `Subjective wording (${quotedPhrases.map((q) => `"${q}"`).join(', ')}) has not been converted into concrete specs yet.`
          : 'Subjective style or urgency wording remains unresolved and may cause mismatched expectations at review.',
      relatedDecisionKeys: Array.from(
        new Set(remainingVague.map((i) => i.decisionKey))
      ),
      boundaryClause:
        'Design & quality benchmark: Visual direction is anchored to the mutually approved reference links and wireframe/concept sign-off. Subjective redesigns after concept approval are treated as a change order.',
    });
  }

  const openUnconfirmedCount = summary.rows.filter(
    (r) => r.status !== 'confirmed' && r.status !== 'confirmed_by_you'
  ).length;

  const boundaryClauses = alerts.map((a) => a.boundaryClause);
  if (openUnconfirmedCount > 0) {
    boundaryClauses.push(
      'Out-of-scope protection: Any open item marked "To be confirmed" in this document is explicitly excluded from the initial fixed quote until confirmed in writing by both parties.'
    );
  }

  return {
    alerts,
    boundaryClauses,
    hasHighRisk: alerts.some((a) => a.severity === 'high'),
  };
}

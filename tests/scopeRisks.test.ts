import { describe, expect, it } from 'vitest';
import { detectScopeRisks } from '../lib/pipeline/scopeRisks';
import type { VerifiedItem } from '../lib/types';

function makeItem(overrides: Partial<VerifiedItem>): VerifiedItem {
  return {
    id: `item-${Math.random().toString(36).slice(2, 6)}`,
    category: 'Scope',
    decisionKey: 'number_of_pages',
    decisionTitle: 'Number of pages',
    urgency: 'blocks_quote',
    summary: 'Not mentioned yet.',
    exactQuote: '',
    status: 'missing',
    startIndex: null,
    endIndex: null,
    source: 'initial',
    followUpQuestion: '',
    ...overrides,
  };
}

describe('Deterministic scope-creep risk alerts', () => {
  it('flags deadline without content owner, missing revision cap, missing budget, and vague phrases', () => {
    const items: VerifiedItem[] = [
      makeItem({
        decisionKey: 'deadline',
        decisionTitle: 'Launch deadline',
        status: 'confirmed',
        summary: 'Launch before 1 Jan',
        exactQuote: 'before 1 Jan',
      }),
      makeItem({
        decisionKey: 'content_owner',
        decisionTitle: 'Copy & photos',
        status: 'missing',
      }),
      makeItem({
        decisionKey: 'budget',
        decisionTitle: 'Budget range',
        status: 'missing',
      }),
      makeItem({
        decisionKey: 'look_and_feel',
        decisionTitle: 'Visual references',
        status: 'unclear',
        exactQuote: 'modern and clean',
        summary: 'Needs clarity: modern and clean',
      }),
    ];

    const report = detectScopeRisks({
      projectType: 'website',
      items,
    });

    const alertIds = report.alerts.map((a) => a.id);
    expect(alertIds).toContain('risk-deadline-no-content-owner');
    expect(alertIds).toContain('risk-missing-revision-cap');
    expect(alertIds).toContain('risk-missing-budget');
    expect(alertIds).toContain('risk-vague-expectations');
    expect(report.boundaryClauses.length).toBeGreaterThanOrEqual(4);
  });

  it('clears alerts when deadline, content owner, budget, revisions, and vague items are confirmed', () => {
    const items: VerifiedItem[] = [
      makeItem({
        decisionKey: 'deadline',
        decisionTitle: 'Launch deadline',
        status: 'confirmed',
        summary: 'Launch 15 Jan',
      }),
      makeItem({
        decisionKey: 'content_owner',
        decisionTitle: 'Copy & photos',
        status: 'confirmed',
        summary: 'Client provides all copy & photos',
      }),
      makeItem({
        decisionKey: 'budget',
        decisionTitle: 'Budget range',
        status: 'confirmed',
        summary: 'Rs 35,000',
      }),
      makeItem({
        decisionKey: 'revision_rounds',
        decisionTitle: 'Revision rounds',
        status: 'confirmed',
        summary: '2 revision rounds included',
      }),
    ];

    const report = detectScopeRisks({
      projectType: 'website',
      items,
    });

    expect(report.alerts).toHaveLength(0);
    expect(report.boundaryClauses.length).toBeGreaterThanOrEqual(1);
  });
});

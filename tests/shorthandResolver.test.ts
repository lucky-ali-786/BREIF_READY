import { describe, expect, it } from 'vitest';
import {
  parseShortOptionReplies,
  resolveOptionReplyCandidates,
} from '../lib/pipeline/optionReplyResolver';
import type { SentQuestionItem } from '../lib/types';

const SAMPLE_QUESTIONS: SentQuestionItem[] = [
  {
    number: 1,
    decisionKey: 'number_of_pages',
    label: 'Number of pages',
    question: 'Roughly how many pages? a) 1–3 pages  b) 4–6 pages  c) 7+ pages',
    options: [
      { key: 'a', label: '1–3 pages' },
      { key: 'b', label: '4–6 pages' },
      { key: 'c', label: '7+ pages' },
    ],
  },
  {
    number: 2,
    decisionKey: 'budget',
    label: 'Budget range',
    question: 'Target budget range? a) Under Rs 20k  b) Rs 25k–40k  c) Rs 50k+',
    options: [
      { key: 'a', label: 'Under Rs 20k' },
      { key: 'b', label: 'Rs 25k–40k' },
      { key: 'c', label: 'Rs 50k+' },
    ],
  },
];

describe('Shorthand reply resolver (1a/2b)', () => {
  it('parses "1a 2b", "1a, 2b", "1-a 2-b", and "Q1: a" formats', () => {
    expect(parseShortOptionReplies('1a 2b')).toHaveLength(2);
    expect(parseShortOptionReplies('1a, 2b')).toHaveLength(2);
    expect(parseShortOptionReplies('1-a 2-b')).toHaveLength(2);

    const qFormat = parseShortOptionReplies('Q1: a\nQ2: b');
    expect(qFormat.map((m) => `${m.number}${m.optionKey}`)).toEqual([
      '1a',
      '2b',
    ]);
  });

  it('resolves exact Decision Map candidates with verbatim proof quotes', () => {
    const candidates = resolveOptionReplyCandidates(
      '1b, 2b thanks!',
      SAMPLE_QUESTIONS,
      'website'
    );
    expect(candidates).toHaveLength(2);
    expect(candidates[0].decisionKey).toBe('number_of_pages');
    expect(candidates[0].summary).toContain('4–6 pages');
    expect(candidates[1].decisionKey).toBe('budget');
    expect(candidates[1].summary).toContain('Rs 25k–40k');
  });

  it('does not falsely match URLs or hex codes as shorthand replies', () => {
    const matches = parseShortOptionReplies(
      'Check https://example.com/1a/2b and color #1a2b3c'
    );
    expect(matches).toHaveLength(0);
  });
});

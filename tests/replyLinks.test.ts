import { describe, expect, it } from 'vitest';
import {
  createReplyLinkSession,
  getReplyLinkSession,
  submitReplyLinkAnswers,
} from '../lib/replyLinksStore';

const SAMPLE_QUESTIONS = [
  {
    number: 1,
    decisionKey: 'number_of_pages',
    label: 'Number of pages',
    question: 'Roughly how many pages?',
    options: [
      { key: 'a', label: '1–3 pages' },
      { key: 'b', label: '4–6 pages' },
    ],
  },
  {
    number: 2,
    decisionKey: 'budget',
    label: 'Budget range',
    question: 'Target budget?',
    options: [
      { key: 'a', label: 'Under Rs 20k' },
      { key: 'b', label: 'Rs 25k–40k' },
    ],
  },
];

describe('Interactive client reply links store', () => {
  it('creates a session, scrubs PII from stored fields, submits answers once, and rejects double-submit (409)', async () => {
    const created = await createReplyLinkSession({
      projectTitle: 'Cafe Website for +91 9876543210 test@example.com',
      projectType: 'website',
      questions: SAMPLE_QUESTIONS,
    });

    expect(created.code).toMatch(/^BR-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(created.projectTitle).not.toContain('9876543210');
    expect(created.projectTitle).not.toContain('test@example.com');
    expect(created.status).toBe('pending');

    const fetched = await getReplyLinkSession(created.code);
    expect(fetched.state).toBe('ok');
    if (fetched.state === 'ok') {
      expect(fetched.session.questions).toHaveLength(2);
    }

    const firstSubmit = await submitReplyLinkAnswers({
      code: created.code,
      answers: [
        {
          number: 1,
          decisionKey: 'number_of_pages',
          selectedOptionKey: 'b',
          selectedOptionLabel: '4–6 pages',
          note: 'Home, Menu, Gallery, Booking',
        },
      ],
      extraNote: 'Can share menu photos Friday',
    });
    expect(firstSubmit.state).toBe('ok');
    if (firstSubmit.state === 'ok') {
      expect(firstSubmit.session.status).toBe('answered');
    }

    const secondSubmit = await submitReplyLinkAnswers({
      code: created.code,
      answers: [
        {
          number: 1,
          decisionKey: 'number_of_pages',
          selectedOptionKey: 'a',
          selectedOptionLabel: '1–3 pages',
          note: '',
        },
      ],
      extraNote: '',
    });
    expect(secondSubmit.state).toBe('already_answered');
  });

  it('returns not_found for invalid or non-existent codes and expired for past TTL', async () => {
    const missing = await getReplyLinkSession('BR-0000-ZZZZ');
    expect(missing.state).toBe('not_found');

    const expired = await createReplyLinkSession({
      projectTitle: 'Expired test',
      projectType: 'website',
      questions: SAMPLE_QUESTIONS,
      ttlMs: -5000,
    });

    const checkExpired = await getReplyLinkSession(expired.code);
    expect(checkExpired.state).toBe('expired');

    const submitExpired = await submitReplyLinkAnswers({
      code: expired.code,
      answers: [
        {
          number: 1,
          decisionKey: 'number_of_pages',
          selectedOptionKey: 'a',
          selectedOptionLabel: '1–3 pages',
          note: '',
        },
      ],
      extraNote: '',
    });
    expect(submitExpired.state).toBe('expired');
  });
});

import { describe, expect, it } from 'vitest';
import { enforceLengthLimit, MAX_CLIENT_MESSAGE_CHARS } from '../lib/guardrails';
import {
  applyReplyLinkAnswersPipeline,
  runInitialPipeline,
} from '../lib/pipeline/orchestrator';
import { parseStoredWorkspaceJson } from '../lib/storage';

describe('Reliability & edge-case guards', () => {
  it('self-heals corrupted or outdated localStorage JSON without throwing', () => {
    expect(parseStoredWorkspaceJson('{corrupted json')).toBeNull();
    expect(parseStoredWorkspaceJson('null')).toBeNull();
    expect(
      parseStoredWorkspaceJson(JSON.stringify({ version: 1, workspace: {} }))
    ).toBeNull();
    expect(
      parseStoredWorkspaceJson(
        JSON.stringify({ version: 3, workspace: { rawMessage: 12345 } })
      )
    ).toBeNull();
  });

  it('produces zero hallucinated confirmed items on nonsense input', async () => {
    const result = await runInitialPipeline({
      rawMessage: 'hello test 12345 random text',
      skipNetwork: true,
    });
    const confirmed = result.items.filter((i) => i.status === 'confirmed');
    expect(confirmed).toHaveLength(0);
  });

  it('enforces the 5,000-character message limit safely', () => {
    const longMsg = 'a'.repeat(MAX_CLIENT_MESSAGE_CHARS + 500);
    const { text, truncated } = enforceLengthLimit(
      longMsg,
      MAX_CLIENT_MESSAGE_CHARS
    );
    expect(truncated).toBe(true);
    expect(text.length).toBe(MAX_CLIENT_MESSAGE_CHARS);
  });

  it('merges reply link answers deterministically into Brief v2 with changelog proof', async () => {
    const initial = await runInitialPipeline({
      rawMessage: 'Need a cafe website with menu and table booking.',
      overrideProjectType: 'website',
      skipNetwork: true,
    });

    const v2 = await applyReplyLinkAnswersPipeline({
      projectType: 'website',
      v1Items: initial.items,
      questions: [
        {
          number: 1,
          decisionKey: 'number_of_pages',
          label: 'Number of pages',
          question: 'How many pages?',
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
      ],
      answers: [
        {
          number: 1,
          decisionKey: 'number_of_pages',
          selectedOptionKey: 'b',
          selectedOptionLabel: '4–6 pages',
          note: '',
        },
        {
          number: 2,
          decisionKey: 'budget',
          selectedOptionKey: 'b',
          selectedOptionLabel: 'Rs 25k–40k',
          note: '',
        },
      ],
      skipNetwork: true,
    });

    expect(v2.resolvedCount).toBe(2);
    expect(v2.changeLogEntries.length).toBe(2);
    expect(v2.changeLogEntries[0].resolvedVia).toBe('Reply Link');

    const pageItem = v2.mergedItems.find(
      (i) => i.decisionKey === 'number_of_pages'
    );
    expect(pageItem?.status).toBe('confirmed');
    expect(pageItem?.summary).toContain('4–6 pages');
  });

  it('round-trips a full WorkspaceState with activeReplyLink through storage schema', async () => {
    const initial = await runInitialPipeline({
      rawMessage: 'Need a cafe website with menu and table booking before 1 Jan.',
      overrideProjectType: 'website',
      skipNetwork: true,
    });
    const serialized = JSON.stringify({
      rawMessage: initial.cleanedMessage,
      replyV2Message: '',
      sourceChannel: 'whatsapp',
      projectType: initial.projectType,
      projectTypeOverridden: false,
      version: 'v1',
      pipelineMode: initial.pipelineMode,
      pipelineNotice: initial.pipelineNotice,
      items: initial.items,
      v1Snapshot: null,
      briefTitle: 'Cafe Website',
      briefNotes: '',
      piiCounts: initial.piiCounts,
      extractedContacts: initial.contacts,
      deliveryLog: [],
      activeEmailThread: null,
      activeReplyLink: {
        code: 'BR-4821-K9M2',
        threadRef: 'BR-4821',
        url: 'http://localhost:3000/reply/BR-4821-K9M2',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86400_000).toISOString(),
        applied: false,
        questionHash: '1:budget',
        status: 'pending',
        questions: [
          {
            number: 1,
            decisionKey: 'budget',
            label: 'Budget range',
            question: 'What budget range?',
            options: [{ key: 'a', label: 'Under Rs 20k' }],
          },
        ],
      },
      sentQuestions: [],
      changeLog: [],
      mediaSourceMeta: null,
      lastAnalyzedAt: new Date().toISOString(),
    });

    const restored = parseStoredWorkspaceJson(serialized);
    expect(restored).not.toBeNull();
    expect(restored?.activeReplyLink?.code).toBe('BR-4821-K9M2');
    expect(restored?.items.length).toBeGreaterThan(0);
    const ids = new Set(restored?.items.map((i) => i.id));
    expect(ids.size).toBe(restored?.items.length);
  });
});

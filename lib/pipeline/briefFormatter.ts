import type { ProjectType, UrgencyBucket, VerifiedItem } from '../types';
import { computeDecisionMapSummary } from './quoteLockVerifier';
import { DECISION_MAPS } from './ruleScan';

export interface GroupedQuestions {
  blocks_quote: VerifiedItem[];
  blocks_start: VerifiedItem[];
  can_wait: VerifiedItem[];
}

export function groupOpenQuestions(
  projectType: ProjectType,
  items: VerifiedItem[]
): GroupedQuestions {
  const summary = computeDecisionMapSummary(projectType, items);
  const buckets: GroupedQuestions = {
    blocks_quote: [],
    blocks_start: [],
    can_wait: [],
  };

  for (const row of summary.rows) {
    if (row.status === 'confirmed' || row.status === 'confirmed_by_you') {
      continue;
    }

    const questionItem: VerifiedItem = row.primaryItem ?? {
      id: `q-${row.spec.key}`,
      category: row.spec.category,
      decisionKey: row.spec.key,
      decisionTitle: row.spec.title,
      urgency: row.spec.urgency,
      summary: `${row.spec.title} not yet confirmed`,
      exactQuote: '',
      status: row.status,
      startIndex: null,
      endIndex: null,
      source: 'decision_map',
      followUpQuestion: row.spec.defaultQuestion,
    };

    buckets[row.spec.urgency].push(questionItem);
  }

  return buckets;
}

export const URGENCY_LABELS: Record<
  UrgencyBucket,
  { title: string; subtitle: string }
> = {
  blocks_quote: {
    title: 'Blocks the quote',
    subtitle: 'Must be confirmed before sending pricing or a firm timeline.',
  },
  blocks_start: {
    title: 'Blocks the start',
    subtitle: 'Needed before kickoff and design/build work begins.',
  },
  can_wait: {
    title: 'Can wait',
    subtitle: 'Safe to confirm during kickoff or in the proposal sign-off.',
  },
};

export function formatWhatsAppQuestions(
  projectType: ProjectType,
  items: VerifiedItem[],
  selectedIds?: Set<string>
): string {
  const grouped = groupOpenQuestions(projectType, items);
  const allOrdered = [
    ...grouped.blocks_quote,
    ...grouped.blocks_start,
    ...grouped.can_wait,
  ];
  const ordered = selectedIds
    ? allOrdered.filter((item) => selectedIds.has(item.id))
    : allOrdered;

  if (ordered.length === 0) {
    return 'Thanks for sharing all the details! Everything needed to quote and start is confirmed. I will send over the formal estimate shortly.';
  }

  const header = `Hi! Thanks for sharing the ${DECISION_MAPS[projectType].label.toLowerCase()} details. Quick clarifications before I send the exact quote & timeline:`;
  const footer =
    'Just reply with quick a/b answers and I will lock the brief right away.';

  const lines: string[] = [header, ''];
  let charBudget = header.length + footer.length + 10;

  for (let idx = 0; idx < ordered.length; idx++) {
    const line = `${idx + 1}. ${ordered[idx].followUpQuestion}`;
    if (charBudget + line.length + 1 > 980 && idx > 0) {
      break;
    }
    lines.push(line);
    charBudget += line.length + 1;
  }

  lines.push('', footer);
  return lines.join('\n');
}

export function formatEmailClarification(options: {
  briefTitle: string;
  projectType: ProjectType;
  items: VerifiedItem[];
  selectedIds?: Set<string>;
}): { subject: string; body: string } {
  const { briefTitle, projectType, items, selectedIds } = options;
  const projectName = briefTitle.trim() || DECISION_MAPS[projectType].label;
  const grouped = groupOpenQuestions(projectType, items);
  const allOrdered = [
    ...grouped.blocks_quote,
    ...grouped.blocks_start,
    ...grouped.can_wait,
  ];
  const ordered = selectedIds
    ? allOrdered.filter((item) => selectedIds.has(item.id))
    : allOrdered;

  const subject = `Quick clarifications before I quote — ${projectName}`;

  if (ordered.length === 0) {
    return {
      subject: `Brief confirmed — ${projectName}`,
      body: [
        'Hi there,',
        '',
        `Thanks for confirming all the details for the ${projectName}. Everything needed to prepare an accurate quote and schedule is now settled.`,
        '',
        'I will follow up shortly with the formal estimate.',
        '',
        'Best regards,',
      ].join('\n'),
    };
  }

  const lines: string[] = [
    'Hi there,',
    '',
    `Thanks for reaching out about the ${projectName}. To make sure the quote and timeline are accurate with no surprises later, could you quickly confirm the points below?`,
    '',
  ];

  ordered.forEach((item, idx) => {
    lines.push(`${idx + 1}. ${item.decisionTitle}: ${item.followUpQuestion}`);
  });

  lines.push(
    '',
    'Short a/b replies work great—once you confirm, I will finalize the project brief and send over the estimate.',
    '',
    'Best regards,'
  );

  return { subject, body: lines.join('\n') };
}

export function formatMarkdownBrief(options: {
  title: string;
  projectType: ProjectType;
  version: 'v1' | 'v2';
  items: VerifiedItem[];
  notes: string;
}): string {
  const { title, projectType, version, items, notes } = options;
  const summary = computeDecisionMapSummary(projectType, items);
  const grouped = groupOpenQuestions(projectType, items);

  const lines: string[] = [
    `# ${title || `${DECISION_MAPS[projectType].label} Brief`} (${version})`,
    '',
    `- **Project Type:** ${DECISION_MAPS[projectType].label}`,
    `- **Decision Coverage:** ${summary.settledCount}/${summary.totalCount} decisions settled`,
    `- **Open Quote Blockers:** ${summary.openQuoteBlockers}`,
    '',
    '## Scope & Decision Summary',
    '',
  ];

  for (const row of summary.rows) {
    const isSettled =
      row.status === 'confirmed' || row.status === 'confirmed_by_you';
    if (isSettled && row.primaryItem) {
      const proofSuffix =
        row.status === 'confirmed_by_you'
          ? ' _(Confirmed by you)_'
          : row.primaryItem.exactQuote
            ? ` — Proof: "${row.primaryItem.exactQuote}"`
            : '';
      const v2Tag = row.resolvedInV2 ? ' `[Resolved in v2]`' : '';
      lines.push(
        `- **${row.spec.title}:** ${row.primaryItem.summary}${proofSuffix}${v2Tag}`
      );
    } else {
      const note =
        row.status === 'unclear' && row.primaryItem?.exactQuote
          ? `To be confirmed (client wrote: "${row.primaryItem.exactQuote}")`
          : 'To be confirmed';
      lines.push(`- **${row.spec.title}:** ${note}`);
    }
  }

  const allOpen = [
    ...grouped.blocks_quote,
    ...grouped.blocks_start,
    ...grouped.can_wait,
  ];
  if (allOpen.length > 0) {
    lines.push('', '## Open Questions Before Sign-Off', '');
    if (grouped.blocks_quote.length > 0) {
      lines.push('### Blocks the quote');
      grouped.blocks_quote.forEach((q, idx) => {
        lines.push(`${idx + 1}. **${q.decisionTitle}:** ${q.followUpQuestion}`);
      });
      lines.push('');
    }
    if (grouped.blocks_start.length > 0) {
      lines.push('### Blocks the start');
      grouped.blocks_start.forEach((q, idx) => {
        lines.push(`${idx + 1}. **${q.decisionTitle}:** ${q.followUpQuestion}`);
      });
      lines.push('');
    }
    if (grouped.can_wait.length > 0) {
      lines.push('### Can wait');
      grouped.can_wait.forEach((q, idx) => {
        lines.push(`${idx + 1}. **${q.decisionTitle}:** ${q.followUpQuestion}`);
      });
      lines.push('');
    }
  }

  if (notes.trim()) {
    lines.push('## Additional Notes', '', notes.trim(), '');
  }

  return lines.join('\n').trim();
}

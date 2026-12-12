import { jsPDF } from 'jspdf';
import { computeDecisionMapSummary } from './pipeline/quoteLockVerifier';
import { getDecisionMapConfig } from './pipeline/ruleScan';
import type {
  DecisionMapConfig,
  ProjectType,
  UrgencyBucket,
  VerifiedItem,
} from './types';

export interface BriefPdfExportInput {
  title: string;
  projectType: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  version: 'v1' | 'v2';
  items: VerifiedItem[];
  notes: string;
  exportedAt?: Date;
}

export interface PdfConfirmedEntry {
  key: string;
  title: string;
  summary: string;
  exactQuote: string | null;
  sourceLabel: string | null;
}

export interface PdfOpenEntry {
  key: string;
  title: string;
  status: 'unclear' | 'missing';
  urgency: UrgencyBucket;
  urgencyLabel: string;
  exactQuote: string | null;
  followUpQuestion: string;
}

export interface BriefPdfDocumentModel {
  filename: string;
  title: string;
  projectLabel: string;
  draftLabel: string;
  dateLabel: string;
  settledCount: number;
  totalCount: number;
  openCount: number;
  openQuoteBlockers: number;
  confirmedItems: PdfConfirmedEntry[];
  openItems: PdfOpenEntry[];
  notes: string;
}

const URGENCY_ORDER: Record<UrgencyBucket, number> = {
  blocks_quote: 0,
  blocks_start: 1,
  can_wait: 2,
};

const URGENCY_LABELS: Record<UrgencyBucket, string> = {
  blocks_quote: 'Blocks the quote',
  blocks_start: 'Blocks the start',
  can_wait: 'Can wait',
};

export function toPdfSafeText(input: string): string {
  return (input || '')
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/…/g, '...')
    .replace(/→/g, '->')
    .replace(/₹/g, 'Rs ')
    .replace(/\r\n/g, '\n')
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, '');
}

export function sanitizePdfFilename(
  title: string,
  version: 'v1' | 'v2',
  projectType: ProjectType
): string {
  const base = (title || `${projectType}-project-brief`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const slug = base || `briefready-${projectType}`;
  const draftSlug = version === 'v2' ? 'draft-2' : 'draft-1';
  return `${slug}-${draftSlug}.pdf`;
}

function formatExportDate(date: Date): string {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function buildBriefPdfModel(
  input: BriefPdfExportInput
): BriefPdfDocumentModel {
  const summary = computeDecisionMapSummary(
    input.projectType,
    input.items,
    input.customDecisionMap
  );
  const projectLabel = getDecisionMapConfig(
    input.projectType,
    input.customDecisionMap
  ).label;
  const cleanTitle =
    input.title.trim() || `${projectLabel} Project Brief`;
  const exportedAt = input.exportedAt ?? new Date();

  const confirmedItems: PdfConfirmedEntry[] = [];
  const openItems: PdfOpenEntry[] = [];

  for (const row of summary.rows) {
    const primary = row.primaryItem;
    const isSettled =
      row.status === 'confirmed' || row.status === 'confirmed_by_you';

    if (isSettled && primary) {
      let sourceLabel: string | null = null;
      if (row.resolvedInV2) {
        sourceLabel = 'Updated in Draft 2';
      } else if (row.status === 'confirmed_by_you') {
        sourceLabel = 'Added by you';
      }

      confirmedItems.push({
        key: row.spec.key,
        title: row.spec.title,
        summary: primary.summary.trim(),
        exactQuote: primary.exactQuote.trim() || null,
        sourceLabel,
      });
    } else {
      openItems.push({
        key: row.spec.key,
        title: row.spec.title,
        status: row.status === 'unclear' ? 'unclear' : 'missing',
        urgency: row.spec.urgency,
        urgencyLabel: URGENCY_LABELS[row.spec.urgency],
        exactQuote: primary?.exactQuote.trim() || null,
        followUpQuestion:
          primary?.followUpQuestion.trim() || row.spec.defaultQuestion,
      });
    }
  }

  openItems.sort(
    (a, b) => URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency]
  );

  return {
    filename: sanitizePdfFilename(cleanTitle, input.version, input.projectType),
    title: cleanTitle,
    projectLabel,
    draftLabel: input.version === 'v2' ? 'Draft 2' : 'Draft 1',
    dateLabel: formatExportDate(exportedAt),
    settledCount: summary.settledCount,
    totalCount: summary.totalCount,
    openCount: openItems.length,
    openQuoteBlockers: summary.openQuoteBlockers,
    confirmedItems,
    openItems,
    notes: input.notes.trim(),
  };
}

export function renderBriefPdf(model: BriefPdfDocumentModel): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 22;
  const leftColWidth = 50;
  const colGap = 6;
  const rightColX = marginX + leftColWidth + colGap;
  const rightColWidth = contentWidth - leftColWidth - colGap;

  let y = 16;

  const ensureSpace = (requiredHeight: number) => {
    if (y + requiredHeight > bottomLimit) {
      doc.addPage();
      y = 20;
    }
  };

  const drawSectionHeader = (indexText: string, headingText: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(29, 78, 216);
    doc.text(indexText, marginX, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(toPdfSafeText(headingText), marginX + 8, y);

    y += 2.8;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5.5;
  };

  doc.setFillColor(29, 78, 216);
  doc.rect(marginX, y, contentWidth, 1.4, 'F');
  y += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(29, 78, 216);
  doc.text('BriefReady  ·  Project Specification', marginX, y);
  y += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(
    toPdfSafeText(model.title),
    contentWidth
  ) as string[];
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 7.5 + 1.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const metaLine = toPdfSafeText(
    `${model.projectLabel} Project  ·  ${model.draftLabel}  ·  ${model.dateLabel}`
  );
  doc.text(metaLine, marginX, y);
  y += 7;

  const boxHeight = 18;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, boxHeight, 2, 2, 'FD');

  const statColW = contentWidth / 3;
  const stats = [
    {
      label: 'Readiness',
      value: `${model.settledCount} / ${model.totalCount} settled`,
      color:
        model.settledCount === model.totalCount
          ? ([4, 120, 87] as const)
          : ([15, 23, 42] as const),
    },
    {
      label: 'Open Items',
      value: `${model.openCount} remaining`,
      color:
        model.openCount > 0
          ? ([180, 83, 9] as const)
          : ([4, 120, 87] as const),
    },
    {
      label: 'Quote Blockers',
      value:
        model.openQuoteBlockers > 0
          ? `${model.openQuoteBlockers} before quoting`
          : 'Ready to quote',
      color:
        model.openQuoteBlockers > 0
          ? ([180, 83, 9] as const)
          : ([4, 120, 87] as const),
    },
  ];

  stats.forEach((stat, idx) => {
    const colX = marginX + idx * statColW + 4.5;
    if (idx > 0) {
      doc.setDrawColor(226, 232, 240);
      doc.line(
        marginX + idx * statColW,
        y + 3.5,
        marginX + idx * statColW,
        y + boxHeight - 3.5
      );
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(stat.label, colX, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(stat.color[0], stat.color[1], stat.color[2]);
    doc.text(stat.value, colX, y + 13);
  });

  y += boxHeight + 10;

  drawSectionHeader('01', `Confirmed Scope (${model.confirmedItems.length})`);

  if (model.confirmedItems.length === 0) {
    ensureSpace(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'No requirements confirmed yet. Use the open items below to clarify scope with the client.',
      marginX,
      y
    );
    y += 10;
  } else {
    model.confirmedItems.forEach((item, idx) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const titleWrap = doc.splitTextToSize(
        toPdfSafeText(item.title),
        leftColWidth
      ) as string[];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const summaryWrap = doc.splitTextToSize(
        toPdfSafeText(item.summary),
        rightColWidth
      ) as string[];

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      const quoteWrap = item.exactQuote
        ? (doc.splitTextToSize(
            toPdfSafeText(`Client wrote: "${item.exactQuote}"`),
            rightColWidth
          ) as string[])
        : [];

      const leftHeight =
        titleWrap.length * 4.4 + (item.sourceLabel ? 4.2 : 0);
      const rightHeight =
        summaryWrap.length * 4.5 +
        (quoteWrap.length > 0 ? 1.5 + quoteWrap.length * 4.0 : 0);
      const rowHeight = Math.max(leftHeight, rightHeight) + 5.5;

      ensureSpace(rowHeight);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(titleWrap, marginX, y);

      if (item.sourceLabel) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        if (item.sourceLabel.includes('Draft 2')) {
          doc.setTextColor(4, 120, 87);
        } else {
          doc.setTextColor(29, 78, 216);
        }
        doc.text(
          toPdfSafeText(item.sourceLabel),
          marginX,
          y + titleWrap.length * 4.4 + 0.5
        );
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(summaryWrap, rightColX, y);

      if (quoteWrap.length > 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          quoteWrap,
          rightColX,
          y + summaryWrap.length * 4.5 + 1.2
        );
      }

      y += rowHeight - 2.2;

      if (idx < model.confirmedItems.length - 1) {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.line(marginX, y, pageWidth - marginX, y);
        y += 4.2;
      } else {
        y += 6;
      }
    });
  }

  drawSectionHeader('02', `Open & Unconfirmed Items (${model.openItems.length})`);

  if (model.openItems.length === 0) {
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(4, 120, 87);
    doc.text(
      'All checklist items are settled. No open clarifications remain.',
      marginX,
      y
    );
    y += 10;
  } else {
    model.openItems.forEach((item, idx) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const titleWrap = doc.splitTextToSize(
        toPdfSafeText(item.title),
        leftColWidth
      ) as string[];

      const statusText = item.exactQuote
        ? `Needs clarity - client wrote "${item.exactQuote}"`
        : 'To be confirmed - not mentioned yet';
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      const statusWrap = doc.splitTextToSize(
        toPdfSafeText(statusText),
        rightColWidth
      ) as string[];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      const questionWrap = doc.splitTextToSize(
        toPdfSafeText(`Question: ${item.followUpQuestion}`),
        rightColWidth
      ) as string[];

      const leftHeight = titleWrap.length * 4.4 + 4.4;
      const rightHeight =
        statusWrap.length * 4.0 + 1.5 + questionWrap.length * 4.4;
      const rowHeight = Math.max(leftHeight, rightHeight) + 5.5;

      ensureSpace(rowHeight);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(titleWrap, marginX, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      if (item.urgency === 'blocks_quote') {
        doc.setTextColor(180, 83, 9);
      } else if (item.urgency === 'blocks_start') {
        doc.setTextColor(29, 78, 216);
      } else {
        doc.setTextColor(100, 116, 139);
      }
      doc.text(
        toPdfSafeText(item.urgencyLabel),
        marginX,
        y + titleWrap.length * 4.4 + 0.5
      );

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(statusWrap, rightColX, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(15, 23, 42);
      doc.text(
        questionWrap,
        rightColX,
        y + statusWrap.length * 4.0 + 1.3
      );

      y += rowHeight - 2.2;

      if (idx < model.openItems.length - 1) {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.line(marginX, y, pageWidth - marginX, y);
        y += 4.2;
      } else {
        y += 6;
      }
    });
  }

  if (model.notes) {
    drawSectionHeader('03', 'Notes & Payment Milestones');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const noteLines = doc.splitTextToSize(
      toPdfSafeText(model.notes),
      contentWidth - 8
    ) as string[];

    const lineHeight = 4.6;
    let lineCursor = 0;

    while (lineCursor < noteLines.length) {
      const availableHeight = bottomLimit - y - 6;
      const maxLinesThisPage = Math.max(
        1,
        Math.floor(availableHeight / lineHeight)
      );
      const chunk = noteLines.slice(lineCursor, lineCursor + maxLinesThisPage);
      const boxH = chunk.length * lineHeight + 7;

      if (y + boxH > bottomLimit && lineCursor > 0) {
        doc.addPage();
        y = 20;
        continue;
      }
      if (y + boxH > bottomLimit) {
        doc.addPage();
        y = 20;
        continue;
      }

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(marginX, y - 1, contentWidth, boxH, 1.8, 1.8, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(chunk, marginX + 4, y + 4);

      y += boxH + 4;
      lineCursor += chunk.length;
    }
  }

  const totalPages = doc.getNumberOfPages();
  const safeFooterTitle = toPdfSafeText(model.title).slice(0, 64);

  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 15, pageWidth - marginX, pageHeight - 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `BriefReady  ·  ${safeFooterTitle}`,
      marginX,
      pageHeight - 10
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 10,
      { align: 'right' }
    );
  }

  return doc;
}

export function generateBriefPdfBytes(input: BriefPdfExportInput): {
  filename: string;
  bytes: Uint8Array<ArrayBuffer>;
  model: BriefPdfDocumentModel;
} {
  const model = buildBriefPdfModel(input);
  const doc = renderBriefPdf(model);
  const arrayBuffer = doc.output('arraybuffer');
  return {
    filename: model.filename,
    bytes: new Uint8Array(arrayBuffer),
    model,
  };
}

export function downloadBriefPdf(input: BriefPdfExportInput): {
  filename: string;
  model: BriefPdfDocumentModel;
} {
  const model = buildBriefPdfModel(input);
  const doc = renderBriefPdf(model);
  const arrayBuffer = doc.output('arraybuffer');
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = model.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { filename: model.filename, model };
}

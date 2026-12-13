'use client';

import { Fragment } from 'react';

interface EmailHtmlPreviewProps {
  to: string;
  subject: string;
  body: string;
  projectTitle?: string;
  replyLinkUrl?: string | null;
}

function renderWithOptionMarkers(text: string) {
  const parts = text.split(/(\b[a-d]\))/g);
  return parts.map((part, idx) => {
    if (/^[a-d]\)$/.test(part)) {
      return (
        <span
          key={idx}
          className="inline-block rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-px mx-0.5 font-mono text-[11px] font-bold text-[#1D4ED8]"
        >
          {part}
        </span>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function EmailHtmlPreview({
  to,
  subject,
  body,
  projectTitle,
  replyLinkUrl,
}: EmailHtmlPreviewProps) {
  const blocks = body
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  let totalQuestions = 0;
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l))) {
      totalQuestions += lines.length;
    }
  }

  return (
    <div
      data-testid="email-html-preview"
      className="rounded-xl border border-[#CBD5E1] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#09090B] p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
        <span className="font-medium">
          Formatted email preview{to.trim() ? ` · To: ${to.trim()}` : ''}
        </span>
        <span className="font-mono">HTML + Plain Text</span>
      </div>

      <div className="mx-auto max-w-[580px] overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white text-[#0F172A] shadow-[0_12px_32px_rgba(15,23,42,0.06)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)]">
        <div className="h-[5px] w-full bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#38BDF8]" />

        <div className="border-b border-[#DBEAFE] bg-gradient-to-b from-[#EFF6FF] to-[#F8FAFC] px-6 py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] bg-[#1D4ED8] text-xs font-bold text-white">
                B
              </span>
              <span className="text-[13px] font-bold tracking-[-0.01em] text-[#0F172A]">
                BriefReady
              </span>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1D4ED8]">
              Project Clarification
            </span>
          </div>

          <h4 className="mt-3.5 text-[18px] font-bold leading-snug tracking-[-0.02em] text-[#0F172A] break-words">
            {subject.trim() || 'Quick project clarifications'}
          </h4>

          {(projectTitle?.trim() || totalQuestions > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#475569] truncate">
                {projectTitle?.trim() || ''}
              </span>
              {totalQuestions > 0 && (
                <span className="inline-flex items-center rounded-md bg-[#DBEAFE] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
                  {totalQuestions}{' '}
                  {totalQuestions === 1 ? 'question' : 'questions'}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="space-y-3.5 px-6 py-5 text-[13.5px] leading-relaxed text-[#334155]">
          {blocks.map((block, blockIdx) => {
            const lines = block
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean);
            const isNumbered =
              lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l));

            if (isNumbered) {
              return (
                <div key={blockIdx} className="space-y-2.5 py-1">
                  {lines.map((line, lineIdx) => {
                    const match = line.match(/^(\d+)\.\s+(.*)$/);
                    const num = (match ? match[1] : String(lineIdx + 1)).padStart(
                      2,
                      '0'
                    );
                    const content = match ? match[2] : line;
                    return (
                      <div
                        key={lineIdx}
                        className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3"
                      >
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] font-mono text-[11px] font-bold text-[#1D4ED8] tabular-nums">
                          {num}
                        </span>
                        <span className="pt-0.5 text-[13px] leading-relaxed text-[#0F172A] break-words">
                          {renderWithOptionMarkers(content)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            }

            return (
              <p key={blockIdx} className="whitespace-pre-wrap break-words">
                {lines.join('\n')}
              </p>
            );
          })}

          {replyLinkUrl && (
            <div className="pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white">
                Answer in 30 Seconds &rarr;
              </span>
            </div>
          )}

          <div className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-3 text-[12px] leading-relaxed text-[#1E3A8A]">
            <strong className="text-[#1D4ED8]">Quick way to reply:</strong> Hit
            reply with short answers (like{' '}
            <span className="font-mono font-semibold">1a, 2b</span>) so we can
            finalize your project brief and timeline.
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3 text-[11px] text-[#64748B]">
          <span>
            Prepared with{' '}
            <strong className="font-semibold text-[#334155]">BriefReady</strong>
          </span>
          <span className="text-[#94A3B8]">
            Clear project scope before kickoff
          </span>
        </div>
      </div>
    </div>
  );
}

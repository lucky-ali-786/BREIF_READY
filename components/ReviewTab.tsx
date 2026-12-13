'use client';

import {
  ArrowRight,
  Check,
  Crosshair,
  Info,
  PencilSimple,
  ShieldCheck,
  X,
} from '@phosphor-icons/react';
import { useState } from 'react';
import type {
  PipelineMode,
  VerificationStatus,
  VerifiedItem,
} from '../lib/types';
import { AgenticSkeletonReveal } from './AgenticSkeletonReveal';

export type ReviewStatusFilter = 'all' | 'confirmed' | 'unclear' | 'missing';

interface ReviewTabProps {
  items: VerifiedItem[];
  loading: boolean;
  stepIndex: number;
  pipelineMode?: PipelineMode;
  pipelineNotice?: string | null;
  activeHighlightId: string | null;
  filter: ReviewStatusFilter;
  onChangeFilter: (filter: ReviewStatusFilter) => void;
  onSelectHighlight: (item: VerifiedItem) => void;
  onUpdateItemSummary: (itemId: string, nextSummary: string) => void;
  onNextTab?: () => void;
}

const URGENCY_TEXT = {
  blocks_quote: {
    label: 'Before quoting',
    className: 'text-[#B45309] dark:text-amber-400',
  },
  blocks_start: {
    label: 'Before starting',
    className: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  },
  can_wait: {
    label: 'Can wait',
    className: 'text-[#64748B] dark:text-[#9A9AA6]',
  },
};

const STATUS_META: Record<
  VerificationStatus,
  { label: string; className: string }
> = {
  confirmed: {
    label: 'Confirmed',
    className: 'text-[#047857] dark:text-emerald-400',
  },
  confirmed_by_you: {
    label: 'Confirmed by you',
    className: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  },
  unclear: {
    label: 'Needs clarity',
    className: 'text-[#B45309] dark:text-amber-400',
  },
  missing: {
    label: 'Missing',
    className: 'text-[#64748B] dark:text-[#9A9AA6]',
  },
};

export function ReviewTab({
  items,
  loading,
  stepIndex,
  pipelineMode,
  pipelineNotice,
  activeHighlightId,
  filter,
  onChangeFilter,
  onSelectHighlight,
  onUpdateItemSummary,
  onNextTab,
}: ReviewTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftSummary, setDraftSummary] = useState('');

  const counts = {
    all: items.length,
    confirmed: items.filter(
      (i) => i.status === 'confirmed' || i.status === 'confirmed_by_you'
    ).length,
    unclear: items.filter((i) => i.status === 'unclear').length,
    missing: items.filter((i) => i.status === 'missing').length,
  };

  const filtered = items.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'confirmed') {
      return item.status === 'confirmed' || item.status === 'confirmed_by_you';
    }
    return item.status === filter;
  });

  const startEditing = (item: VerifiedItem) => {
    setEditingId(item.id);
    setDraftSummary(
      item.status === 'missing' ? `${item.decisionTitle}: ` : item.summary
    );
  };

  const saveEdit = (itemId: string) => {
    const trimmed = draftSummary.trim();
    if (!trimmed) return;
    onUpdateItemSummary(itemId, trimmed);
    setEditingId(null);
    setDraftSummary('');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <AgenticSkeletonReveal
          loading={true}
          mode="skeleton-texts"
          variant="auto"
          stepIndex={stepIndex}
          minHeightClass="min-h-[124px]"
          rows={3}
        >
          <div />
        </AgenticSkeletonReveal>
        <AgenticSkeletonReveal
          loading={true}
          mode="skeleton"
          variant="ui"
          stepIndex={stepIndex}
          minHeightClass="min-h-[104px]"
          rows={2}
        >
          <div />
        </AgenticSkeletonReveal>
        <AgenticSkeletonReveal
          loading={true}
          mode="skeleton"
          variant="ui"
          stepIndex={stepIndex}
          minHeightClass="min-h-[104px]"
          rows={2}
        >
          <div />
        </AgenticSkeletonReveal>
      </div>
    );
  }

  const noSignalsDetected =
    items.length > 0 && counts.confirmed === 0 && counts.unclear === 0;

  return (
    <div className="space-y-6 min-w-0 t-panel-switch">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6]">
            Scope review
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#9A9AA6]">
            Click any quoted line to highlight the exact wording in the client
            thread.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter items by status"
          className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] p-0.5"
        >
          {(
            [
              { id: 'all', label: 'All', count: counts.all },
              { id: 'confirmed', label: 'Confirmed', count: counts.confirmed },
              { id: 'unclear', label: 'Needs clarity', count: counts.unclear },
              { id: 'missing', label: 'Missing', count: counts.missing },
            ] as const
          ).map((btn) => {
            const active = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => onChangeFilter(btn.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] ${
                  active
                    ? 'bg-white dark:bg-[#22222B] text-[#0F172A] dark:text-[#F4F4F6] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                }`}
              >
                <span>{btn.label}</span>
                <span className="font-mono text-[11px] opacity-70 tabular-nums">
                  {btn.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {pipelineMode === 'rules_only' && items.length > 0 && (
        <div
          data-testid="rules-only-banner"
          className="flex items-start gap-2.5 rounded-xl border border-[#DBEAFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/10 px-3.5 py-2.5 text-xs text-[#1E3A8A] dark:text-blue-200"
        >
          <ShieldCheck
            size={15}
            weight="duotone"
            className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0 mt-0.5"
          />
          <span className="leading-relaxed">
            {pipelineNotice ||
              'Offline rules mode — checking scope directly against the client message.'}
          </span>
        </div>
      )}

      {noSignalsDetected && (
        <div
          data-testid="no-requirements-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-500/10 px-4 py-3 text-xs text-[#92400E] dark:text-amber-300"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Info size={16} weight="duotone" className="shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                No project requirements found in this message
              </p>
              <p className="leading-relaxed opacity-90">
                Nothing in the message described deliverables, budget, or
                dates, so zero assumptions were added. Edit the client thread on
                the right or load a sample project to test.
              </p>
            </div>
          </div>
          {onNextTab && (
            <button
              type="button"
              onClick={onNextTab}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-white dark:bg-[#0E0E12] px-3 py-1.5 text-xs font-semibold text-[#92400E] dark:text-amber-300 hover:bg-amber-50 shrink-0"
            >
              <span>Open checklist</span>
              <ArrowRight size={12} weight="bold" />
            </button>
          )}
        </div>
      )}

      <div className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] border-t border-b border-[#E2E8F0] dark:border-[#23232C]">
        {filtered.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2.5">
            <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
              No items in this filter
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#9A9AA6]">
              There are currently zero requirements marked under this status.
            </p>
            <button
              type="button"
              onClick={() => onChangeFilter('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:border-[#2563EB]"
            >
              <span>Show all {counts.all} items</span>
            </button>
          </div>
        ) : (
          filtered.map((item) => {
            const isHighlighted = activeHighlightId === item.id;
            const isEditing = editingId === item.id;
            const hasQuoteSpan =
              item.exactQuote.length > 0 &&
              item.startIndex !== null &&
              item.endIndex !== null;
            const urgency = URGENCY_TEXT[item.urgency];
            const statusMeta = STATUS_META[item.status];

            return (
              <article
                key={item.id}
                className={`py-4 px-3 -mx-3 rounded-lg space-y-2 transition-colors min-w-0 ${
                  isHighlighted
                    ? 'bg-[#EFF6FF]/70 dark:bg-blue-500/15'
                    : 'hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1A1A22]/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                    <span className={`font-semibold ${statusMeta.className}`}>
                      {statusMeta.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-[#CBD5E1] dark:text-[#3A3A48]"
                    >
                      ·
                    </span>
                    <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6] truncate">
                      {item.decisionTitle}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-[#CBD5E1] dark:text-[#3A3A48]"
                    >
                      ·
                    </span>
                    <span className={`text-[11px] ${urgency.className}`}>
                      {urgency.label}
                    </span>
                    {item.resolvedInV2 && (
                      <>
                        <span
                          aria-hidden="true"
                          className="text-[#CBD5E1] dark:text-[#3A3A48]"
                        >
                          ·
                        </span>
                        <span
                          data-testid="resolved-v2-tag"
                          className="text-[11px] font-medium text-[#047857] dark:text-emerald-400 whitespace-nowrap"
                        >
                          Resolved in Draft 2
                          {item.resolvedVia ? ` · ${item.resolvedVia}` : ''}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {hasQuoteSpan && (
                      <button
                        type="button"
                        onClick={() => onSelectHighlight(item)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#475569] dark:text-[#9A9AA6] hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
                      >
                        <Crosshair size={12} weight="regular" />
                        <span>Locate</span>
                      </button>
                    )}

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        aria-label={`Edit ${item.decisionTitle}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#475569] dark:text-[#9A9AA6] hover:bg-[#F1F5F9] dark:hover:bg-[#22222B] hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
                      >
                        <PencilSimple size={12} weight="regular" />
                        <span>
                          {item.status === 'missing' ||
                          item.status === 'unclear'
                            ? 'Confirm'
                            : 'Edit'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-0.5">
                    <input
                      type="text"
                      value={draftSummary}
                      onChange={(e) => setDraftSummary(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit(item.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      aria-label={`Edit summary for ${item.decisionTitle}`}
                      className="flex-1 min-w-0 rounded-lg border border-[#2563EB] dark:border-[#60A5FA] bg-white dark:bg-[#131318] px-3 py-1.5 text-sm text-[#0F172A] dark:text-[#F4F4F6] focus:outline-none"
                      autoFocus
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white active:scale-[0.98]"
                      >
                        <Check size={13} weight="bold" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel edit"
                        className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2 py-1.5 text-xs text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]"
                      >
                        <X size={13} weight="regular" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#0F172A] dark:text-[#E4E4EA] leading-relaxed break-words">
                    {item.summary}
                  </p>
                )}

                {hasQuoteSpan && (
                  <button
                    type="button"
                    onClick={() => onSelectHighlight(item)}
                    className="inline-flex max-w-full items-baseline gap-2 text-left text-xs text-[#475569] dark:text-[#9A9AA6] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors group"
                  >
                    <span className="italic underline decoration-[#CBD5E1] dark:decoration-[#3A3A48] underline-offset-4 group-hover:decoration-[#2563EB] dark:group-hover:decoration-[#60A5FA] break-words">
                      &ldquo;{item.exactQuote}&rdquo;
                    </span>
                    <span className="text-[11px] text-[#94A3B8] dark:text-[#71717E] shrink-0">
                      {item.source === 'reply_v2' ? 'Reply' : 'Message'}
                    </span>
                  </button>
                )}

                {item.riskExplanation && (
                  <p className="text-xs text-[#64748B] dark:text-[#9A9AA6] leading-relaxed break-words">
                    {item.riskExplanation}
                  </p>
                )}
              </article>
            );
          })
        )}
      </div>

      {onNextTab && (
        <div
          data-testid="review-next-step-bar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] px-4 py-3"
        >
          <span className="text-xs text-[#475569] dark:text-[#9A9AA6]">
            {counts.unclear + counts.missing > 0
              ? `${counts.unclear + counts.missing} open ${
                  counts.unclear + counts.missing === 1 ? 'item' : 'items'
                } still need clarity before quoting.`
              : 'All extracted scope items are confirmed.'}
          </span>
          <button
            type="button"
            onClick={onNextTab}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white active:scale-[0.98] transition-colors whitespace-nowrap"
          >
            <span>
              {counts.unclear + counts.missing > 0
                ? `Next: Review ${counts.unclear + counts.missing} open items`
                : 'Next: Check 2. Checklist'}
            </span>
            <ArrowRight size={13} weight="bold" />
          </button>
        </div>
      )}
    </div>
  );
}

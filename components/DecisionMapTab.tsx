'use client';

import {
  ArrowRight,
  Check,
  Crosshair,
  PencilSimple,
  X,
} from '@phosphor-icons/react';
import { useState } from 'react';
import { computeDecisionMapSummary } from '../lib/pipeline/quoteLockVerifier';
import { getDecisionMapConfig } from '../lib/pipeline/ruleScan';
import type {
  DecisionMapConfig,
  ProjectType,
  VerifiedItem,
} from '../lib/types';

interface DecisionMapTabProps {
  projectType: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  items: VerifiedItem[];
  focusedDecisionKey: string | null;
  onSelectHighlight: (item: VerifiedItem) => void;
  onManualConfirmDecision: (decisionKey: string, summary: string) => void;
  onNextTab?: () => void;
}

const URGENCY_LABEL = {
  blocks_quote: {
    text: 'Before quoting',
    color: 'text-[#B45309] dark:text-amber-400',
  },
  blocks_start: {
    text: 'Before starting',
    color: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  },
  can_wait: {
    text: 'Can wait',
    color: 'text-[#64748B] dark:text-[#9A9AA6]',
  },
};

export function DecisionMapTab({
  projectType,
  customDecisionMap,
  items,
  focusedDecisionKey,
  onSelectHighlight,
  onManualConfirmDecision,
  onNextTab,
}: DecisionMapTabProps) {
  const mapConfig = getDecisionMapConfig(projectType, customDecisionMap);
  const summary = computeDecisionMapSummary(
    projectType,
    items,
    customDecisionMap
  );
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');

  const handleSave = (decisionKey: string) => {
    const trimmed = draftValue.trim();
    if (!trimmed) return;
    onManualConfirmDecision(decisionKey, trimmed);
    setEditingKey(null);
    setDraftValue('');
  };

  return (
    <div className="space-y-6 min-w-0 t-panel-switch">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6]">
            {mapConfig.label} checklist
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#9A9AA6]">
            Key scope decisions to lock down before quoting and starting work.
          </p>
        </div>

        <span className="font-mono text-xs font-medium tabular-nums text-[#0F172A] dark:text-[#F4F4F6] whitespace-nowrap">
          {summary.settledCount} / {summary.totalCount} settled
        </span>
      </div>

      <div className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] border-t border-b border-[#E2E8F0] dark:border-[#23232C]">
        {summary.rows.map((row, idx) => {
          const isFocused = focusedDecisionKey === row.spec.key;
          const isEditing = editingKey === row.spec.key;
          const urgency = URGENCY_LABEL[row.spec.urgency];
          const primary = row.primaryItem;
          const canLocate =
            primary &&
            primary.exactQuote &&
            primary.startIndex !== null &&
            primary.endIndex !== null;

          const statusText =
            row.status === 'confirmed'
              ? {
                  label: 'Confirmed',
                  className: 'text-[#047857] dark:text-emerald-400',
                }
              : row.status === 'confirmed_by_you'
                ? {
                    label: 'Confirmed by you',
                    className: 'text-[#1D4ED8] dark:text-[#60A5FA]',
                  }
                : row.status === 'unclear'
                  ? {
                      label: 'Needs clarity',
                      className: 'text-[#B45309] dark:text-amber-400',
                    }
                  : {
                      label: 'Open',
                      className: 'text-[#64748B] dark:text-[#9A9AA6]',
                    };

          return (
            <div
              key={row.spec.key}
              className={`py-4 px-3 -mx-3 rounded-lg space-y-2 transition-colors min-w-0 ${
                isFocused
                  ? 'bg-[#EFF6FF]/70 dark:bg-blue-500/15'
                  : 'hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1A1A22]/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                  <span className="font-mono text-[11px] text-[#94A3B8] dark:text-[#71717E] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                    {row.spec.title}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-[#CBD5E1] dark:text-[#3A3A48]"
                  >
                    ·
                  </span>
                  <span className={`text-[11px] ${urgency.color}`}>
                    {urgency.text}
                  </span>
                  {row.resolvedInV2 && (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-[#CBD5E1] dark:text-[#3A3A48]"
                      >
                        ·
                      </span>
                      <span className="text-[11px] font-medium text-[#047857] dark:text-emerald-400 whitespace-nowrap">
                        Resolved in Draft 2
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-medium ${statusText.className}`}>
                    {statusText.label}
                  </span>

                  {canLocate && primary && (
                    <button
                      type="button"
                      onClick={() => onSelectHighlight(primary)}
                      aria-label={`Locate quote for ${row.spec.title}`}
                      className="rounded-md p-1 text-[#64748B] dark:text-[#9A9AA6] hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors"
                    >
                      <Crosshair size={13} weight="regular" />
                    </button>
                  )}

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingKey(row.spec.key);
                        setDraftValue(
                          primary && row.status !== 'missing'
                            ? primary.summary
                            : ''
                        );
                      }}
                      aria-label={`Set ${row.spec.title}`}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#475569] dark:text-[#9A9AA6] hover:bg-[#F1F5F9] dark:hover:bg-[#22222B] hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
                    >
                      <PencilSimple size={12} weight="regular" />
                      <span>Set</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSave(row.spec.key);
                      if (e.key === 'Escape') setEditingKey(null);
                    }}
                    placeholder={`Enter confirmed ${row.spec.title.toLowerCase()}...`}
                    className="flex-1 min-w-0 rounded-lg border border-[#2563EB] dark:border-[#60A5FA] bg-white dark:bg-[#131318] px-3 py-1.5 text-xs text-[#0F172A] dark:text-[#F4F4F6] focus:outline-none"
                    autoFocus
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSave(row.spec.key)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white active:scale-[0.98]"
                    >
                      <Check size={13} weight="bold" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingKey(null)}
                      aria-label="Cancel"
                      className="rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2 py-1.5 text-xs text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]"
                    >
                      <X size={13} weight="regular" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1 pl-6">
                  <p className="text-[13px] text-[#334155] dark:text-[#D4D4DC] leading-relaxed break-words">
                    {primary && row.status !== 'missing'
                      ? primary.summary
                      : row.spec.description}
                  </p>
                  {primary?.exactQuote && (
                    <p className="text-xs italic text-[#64748B] dark:text-[#9A9AA6] break-words">
                      &ldquo;{primary.exactQuote}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {onNextTab && (
        <div
          data-testid="checklist-next-step-bar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] px-4 py-3"
        >
          <span className="text-xs text-[#475569] dark:text-[#9A9AA6]">
            {summary.totalCount - summary.settledCount > 0
              ? `${summary.totalCount - summary.settledCount} open ${
                  summary.totalCount - summary.settledCount === 1
                    ? 'decision'
                    : 'decisions'
                } left to confirm with your client.`
              : 'Every checklist item is locked in.'}
          </span>
          <button
            type="button"
            onClick={onNextTab}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white active:scale-[0.98] transition-colors whitespace-nowrap"
          >
            <span>
              {summary.totalCount - summary.settledCount > 0
                ? 'Next: Send 30s reply link'
                : 'Next: Go to 3. Reply & Send'}
            </span>
            <ArrowRight size={13} weight="bold" />
          </button>
        </div>
      )}
    </div>
  );
}

'use client';

import {
  ArrowLeft,
  ArrowRight,
  CaretDown,
  CaretUp,
  Check,
  Copy,
  DownloadSimple,
  FilePdf,
  GitDiff,
  PencilSimple,
  ShieldWarning,
  Sparkle,
  X,
} from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { formatMarkdownBrief } from '../lib/pipeline/briefFormatter';
import { computeDecisionMapSummary } from '../lib/pipeline/quoteLockVerifier';
import { getDecisionMapConfig } from '../lib/pipeline/ruleScan';
import { detectScopeRisks } from '../lib/pipeline/scopeRisks';
import type {
  BriefChangeLogEntry,
  BriefVersionSnapshot,
  DecisionMapConfig,
  ProjectType,
  VerifiedItem,
} from '../lib/types';

interface FinalBriefTabProps {
  briefTitle: string;
  briefNotes: string;
  projectType: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  version: 'v1' | 'v2';
  items: VerifiedItem[];
  v1Snapshot: BriefVersionSnapshot | null;
  changeLog?: BriefChangeLogEntry[];
  onChangeTitle: (title: string) => void;
  onChangeNotes: (notes: string) => void;
  onManualConfirmDecision: (decisionKey: string, summary: string) => void;
  onCopySuccess: (message: string) => void;
  onBackToReplySend?: () => void;
  onReset?: () => void;
}

export function FinalBriefTab({
  briefTitle,
  briefNotes,
  projectType,
  customDecisionMap,
  version,
  items,
  v1Snapshot,
  changeLog = [],
  onChangeTitle,
  onChangeNotes,
  onManualConfirmDecision,
  onCopySuccess,
  onBackToReplySend,
  onReset,
}: FinalBriefTabProps) {
  const [showDiff, setShowDiff] = useState(false);
  const [showChangeLog, setShowChangeLog] = useState(true);
  const [copied, setCopied] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftLine, setDraftLine] = useState('');

  const mapConfig = getDecisionMapConfig(projectType, customDecisionMap);

  const currentSummary = useMemo(
    () => computeDecisionMapSummary(projectType, items, customDecisionMap),
    [projectType, items, customDecisionMap]
  );

  const v1Summary = useMemo(
    () =>
      v1Snapshot
        ? computeDecisionMapSummary(
            projectType,
            v1Snapshot.items,
            customDecisionMap
          )
        : null,
    [projectType, v1Snapshot, customDecisionMap]
  );

  const riskReport = useMemo(
    () =>
      detectScopeRisks({
        projectType,
        items,
        customDecisionMap,
      }),
    [projectType, items, customDecisionMap]
  );

  const markdown = useMemo(
    () =>
      formatMarkdownBrief({
        title: briefTitle,
        projectType,
        customDecisionMap,
        version,
        items,
        notes: briefNotes,
        changeLog,
      }),
    [
      briefTitle,
      projectType,
      customDecisionMap,
      version,
      items,
      briefNotes,
      changeLog,
    ]
  );

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const el = document.createElement('textarea');
      el.value = markdown;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    onCopySuccess('Project brief copied as Markdown');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadMd = () => {
    const safeSlug = projectType.replace(/[^a-z0-9_-]/gi, '-');
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `briefready-${safeSlug}-${version}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onCopySuccess(`Downloaded briefready-${safeSlug}-${version}.md`);
  };

  const handleExportScopePdf = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      onCopySuccess('Opening clean A4 Scope Agreement PDF view...');
      window.print();
    }
  };

  const saveDecisionLine = (key: string) => {
    const trimmed = draftLine.trim();
    if (!trimmed) return;
    onManualConfirmDecision(key, trimmed);
    setEditingKey(null);
    setDraftLine('');
  };

  if (items.length === 0) {
    return (
      <div
        data-testid="empty-brief-state"
        className="rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] p-8 text-center space-y-3"
      >
        <h2 className="font-heading text-xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6]">
          No project brief ready yet
        </h2>
        <p className="text-xs text-[#64748B] dark:text-[#9A9AA6] max-w-md mx-auto leading-relaxed">
          No client message has been analyzed in this workspace yet. Paste a
          chat, upload a voice note, or load a sample project to build your
          sign-off brief.
        </p>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white transition-colors"
          >
            <span>Start a new brief</span>
            <ArrowRight size={13} weight="bold" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 t-panel-switch">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <label htmlFor="brief-title-input" className="sr-only">
              Brief title
            </label>
            <input
              id="brief-title-input"
              type="text"
              size={Math.min(Math.max(briefTitle.length + 1, 14), 34)}
              value={briefTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder={`${mapConfig.label} Project Brief`}
              className="w-auto min-w-[140px] max-w-full rounded-lg border border-transparent bg-transparent px-1 py-1 text-xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F4F4F6] hover:border-[#E2E8F0] dark:hover:border-[#3A3A48] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-[#F8FAFC] dark:focus:bg-[#16161D] focus:px-2.5 focus:outline-none transition-all"
            />
            <span className="inline-flex items-center rounded-md border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#475569] dark:text-[#D4D4DC] whitespace-nowrap shrink-0">
              {version === 'v2' ? 'Draft 2' : 'Draft 1'}
            </span>
          </div>

          <button
            type="button"
            data-testid="export-pdf-btn"
            onClick={handleExportScopePdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
          >
            <FilePdf size={14} weight="duotone" />
            <span>Export Scope PDF</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          {v1Snapshot && version === 'v2' && (
            <button
              type="button"
              onClick={() => setShowDiff((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] ${
                showDiff
                  ? 'border-[#A7F3D0] dark:border-emerald-500/40 bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-400'
                  : 'border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] text-[#334155] dark:text-[#D4D4DC] hover:border-[#CBD5E1] dark:hover:border-[#464656] hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <GitDiff size={14} weight="regular" />
              <span>{showDiff ? 'Showing diff' : 'Compare drafts'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="download-md-btn"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#D4D4DC] hover:border-[#CBD5E1] dark:hover:border-[#464656] hover:text-[#0F172A] dark:hover:text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
          >
            <DownloadSimple size={14} weight="regular" />
            <span>Download Markdown (.md)</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#D4D4DC] hover:border-[#CBD5E1] dark:hover:border-[#464656] hover:text-[#0F172A] dark:hover:text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
          >
            {copied ? (
              <Check size={14} weight="bold" />
            ) : (
              <Copy size={14} weight="regular" />
            )}
            <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
          </button>
        </div>
      </div>

      {changeLog.length > 0 && (
        <section
          data-testid="brief-changelog-card"
          className="rounded-2xl border border-[#A7F3D0] dark:border-emerald-500/30 bg-[#ECFDF5]/60 dark:bg-emerald-500/10 overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setShowChangeLog((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46] dark:text-emerald-300">
              <Sparkle size={14} weight="fill" />
              <span>
                What Changed (v1 → v2) · {changeLog.length}{' '}
                {changeLog.length === 1 ? 'item' : 'items'} resolved
              </span>
            </div>
            {showChangeLog ? (
              <CaretUp size={14} className="text-[#047857]" />
            ) : (
              <CaretDown size={14} className="text-[#047857]" />
            )}
          </button>

          {showChangeLog && (
            <div className="divide-y divide-[#A7F3D0]/70 dark:divide-emerald-500/20 border-t border-[#A7F3D0]/70 dark:border-emerald-500/20 bg-white/80 dark:bg-[#0E0E12]/70 px-4 py-2">
              {changeLog.map((entry, idx) => (
                <div
                  key={`${entry.decisionKey}-${idx}`}
                  className="py-2.5 space-y-1 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      {entry.label}:{' '}
                      <span className="text-[#64748B] font-normal">
                        {entry.previousStatus}
                      </span>{' '}
                      →{' '}
                      <span className="text-[#047857] dark:text-emerald-400">
                        {entry.newStatus}
                      </span>
                    </span>
                    <span className="rounded-md bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] font-medium text-[#047857] dark:text-emerald-300">
                      {entry.resolvedVia}
                    </span>
                  </div>
                  {entry.quoteProof && (
                    <p className="text-[11px] italic text-[#475569] dark:text-[#9A9AA6]">
                      &ldquo;{entry.quoteProof}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {riskReport.alerts.length > 0 && (
        <section
          data-testid="scope-risks-panel"
          className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB]/70 dark:bg-amber-500/10 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400E] dark:text-amber-300">
              <ShieldWarning size={16} weight="duotone" />
              <span>
                Scope-Creep Risk Alerts ({riskReport.alerts.length})
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#B45309] dark:text-amber-400">
              Scope checks
            </span>
          </div>

          <div className="space-y-2">
            {riskReport.alerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-white dark:bg-[#131318] px-3 py-2.5 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                    {alert.title}
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase font-semibold ${
                      alert.severity === 'high'
                        ? 'text-[#B45309] dark:text-amber-400'
                        : 'text-[#64748B] dark:text-[#9A9AA6]'
                    }`}
                  >
                    {alert.severity}
                  </span>
                </div>
                <p className="text-[11px] text-[#475569] dark:text-[#9A9AA6] leading-relaxed">
                  {alert.detail}
                </p>
                <p className="text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] leading-relaxed">
                  Boundary clause: {alert.boundaryClause}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {showDiff && v1Summary ? (
        <div
          data-testid="brief-v1-v2-diff"
          className="space-y-4 border-t border-[#E2E8F0] dark:border-[#23232C] pt-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
              Draft 1 → Draft 2 changes
            </span>
            <span className="font-mono font-medium text-[#047857] dark:text-emerald-400 tabular-nums">
              {v1Summary.settledCount}/{v1Summary.totalCount} →{' '}
              {currentSummary.settledCount}/{currentSummary.totalCount} settled
            </span>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] border-t border-b border-[#E2E8F0] dark:border-[#23232C]">
            {currentSummary.rows.map((row) => {
              const oldRow = v1Summary.rows.find(
                (r) => r.spec.key === row.spec.key
              );
              const becameConfirmed =
                (oldRow?.status === 'missing' ||
                  oldRow?.status === 'unclear') &&
                (row.status === 'confirmed' ||
                  row.status === 'confirmed_by_you');

              const oldText =
                oldRow?.primaryItem &&
                (oldRow.status === 'confirmed' ||
                  oldRow.status === 'confirmed_by_you')
                  ? oldRow.primaryItem.summary
                  : 'To be confirmed';

              const newText =
                row.primaryItem &&
                (row.status === 'confirmed' || row.status === 'confirmed_by_you')
                  ? row.primaryItem.summary
                  : 'To be confirmed';

              return (
                <div
                  key={row.spec.key}
                  className={`py-3.5 px-3 -mx-3 rounded-lg grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs ${
                    becameConfirmed
                      ? 'bg-[#ECFDF5]/60 dark:bg-emerald-500/10'
                      : ''
                  }`}
                >
                  <div className="md:col-span-3 flex flex-col items-start gap-0.5 min-w-0">
                    <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      {row.spec.title}
                    </span>
                    {becameConfirmed && (
                      <span className="text-[11px] font-medium text-[#047857] dark:text-emerald-400 whitespace-nowrap">
                        Resolved in Draft 2
                      </span>
                    )}
                  </div>
                  <div className="md:col-span-4 text-[#64748B] dark:text-[#9A9AA6] break-words">
                    <span className="font-mono text-[10px] mr-1.5 text-[#94A3B8] dark:text-[#71717E]">
                      D1
                    </span>
                    {oldText}
                  </div>
                  <div className="md:col-span-5 text-[#0F172A] dark:text-[#E4E4EA] break-words">
                    <span className="font-mono text-[10px] mr-1.5 text-[#047857] dark:text-emerald-400">
                      D2
                    </span>
                    {newText}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] border-t border-b border-[#E2E8F0] dark:border-[#23232C]">
          {currentSummary.rows.map((row) => {
            const primary = row.primaryItem;
            const isSettled =
              row.status === 'confirmed' || row.status === 'confirmed_by_you';
            const isEditing = editingKey === row.spec.key;

            return (
              <div
                key={row.spec.key}
                className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start min-w-0"
              >
                <div className="sm:col-span-4 space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      {row.spec.title}
                    </span>
                    {row.resolvedInV2 && (
                      <span className="text-[11px] font-medium text-[#047857] dark:text-emerald-400 whitespace-nowrap">
                        · Updated
                      </span>
                    )}
                  </div>
                  {row.status === 'confirmed_by_you' && (
                    <span className="block text-[11px] text-[#1D4ED8] dark:text-[#60A5FA]">
                      Added by you
                    </span>
                  )}
                </div>

                <div className="sm:col-span-8 min-w-0">
                  {isEditing ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={draftLine}
                        onChange={(e) => setDraftLine(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveDecisionLine(row.spec.key);
                          if (e.key === 'Escape') setEditingKey(null);
                        }}
                        className="flex-1 min-w-0 rounded-lg border border-[#2563EB] dark:border-[#60A5FA] bg-white dark:bg-[#131318] px-3 py-1.5 text-xs text-[#0F172A] dark:text-[#F4F4F6] focus:outline-none"
                        autoFocus
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => saveDecisionLine(row.spec.key)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Check size={13} weight="bold" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingKey(null)}
                          aria-label="Cancel"
                          className="rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2 py-1.5 text-xs text-[#64748B] dark:text-[#9A9AA6]"
                        >
                          <X size={13} weight="regular" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        {isSettled && primary ? (
                          <>
                            <p className="text-[13.5px] text-[#0F172A] dark:text-[#E4E4EA] leading-relaxed break-words">
                              {primary.summary}
                            </p>
                            {primary.exactQuote && (
                              <p className="text-xs italic text-[#64748B] dark:text-[#9A9AA6] break-words">
                                &ldquo;{primary.exactQuote}&rdquo;
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-[13px] text-[#64748B] dark:text-[#9A9AA6]">
                            To be confirmed
                            {primary?.exactQuote
                              ? ` — client wrote “${primary.exactQuote}”`
                              : ''}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingKey(row.spec.key);
                          setDraftLine(
                            isSettled && primary ? primary.summary : ''
                          );
                        }}
                        aria-label={`Edit brief field ${row.spec.title}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#64748B] dark:text-[#9A9AA6] hover:bg-[#F8FAFC] dark:hover:bg-[#22222B] hover:text-[#0F172A] dark:hover:text-[#F4F4F6] shrink-0"
                      >
                        <PencilSimple size={12} weight="regular" />
                        <span>Edit</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-2 pt-2">
        <label
          htmlFor="brief-notes-input"
          className="block text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]"
        >
          Notes &amp; payment milestones
        </label>
        <textarea
          id="brief-notes-input"
          value={briefNotes}
          onChange={(e) => onChangeNotes(e.target.value)}
          rows={3}
          placeholder="Add payment terms, milestones, or handover notes to include in your Scope PDF & Markdown export..."
          className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] p-3 text-xs leading-relaxed text-[#0F172A] dark:text-[#F4F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6E6E7B] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#1A1A22] focus:outline-none resize-y break-words"
        />
      </div>

      <div
        data-testid="brief-next-step-bar"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] px-4 py-3"
      >
        {onBackToReplySend ? (
          <button
            type="button"
            onClick={onBackToReplySend}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-white transition-colors"
          >
            <ArrowLeft size={13} weight="bold" />
            <span>Back to 3. Reply &amp; Send</span>
          </button>
        ) : (
          <span className="text-xs text-[#475569] dark:text-[#9A9AA6]">
            Ready to share with your client.
          </span>
        )}
        <button
          type="button"
          onClick={handleExportScopePdf}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white active:scale-[0.98] transition-colors whitespace-nowrap"
        >
          <FilePdf size={14} weight="duotone" />
          <span>Preview &amp; Export Scope PDF</span>
        </button>
      </div>
    </div>
  );
}

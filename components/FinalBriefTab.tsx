'use client';

import {
  Check,
  Copy,
  DownloadSimple,
  FilePdf,
  GitDiff,
  PencilSimple,
  X,
} from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { downloadBriefPdf } from '../lib/pdfBriefExport';
import { formatMarkdownBrief } from '../lib/pipeline/briefFormatter';
import { computeDecisionMapSummary } from '../lib/pipeline/quoteLockVerifier';
import { DECISION_MAPS } from '../lib/pipeline/ruleScan';
import type {
  BriefVersionSnapshot,
  ProjectType,
  VerifiedItem,
} from '../lib/types';

interface FinalBriefTabProps {
  briefTitle: string;
  briefNotes: string;
  projectType: ProjectType;
  version: 'v1' | 'v2';
  items: VerifiedItem[];
  v1Snapshot: BriefVersionSnapshot | null;
  onChangeTitle: (title: string) => void;
  onChangeNotes: (notes: string) => void;
  onManualConfirmDecision: (decisionKey: string, summary: string) => void;
  onCopySuccess: (message: string) => void;
}

export function FinalBriefTab({
  briefTitle,
  briefNotes,
  projectType,
  version,
  items,
  v1Snapshot,
  onChangeTitle,
  onChangeNotes,
  onManualConfirmDecision,
  onCopySuccess,
}: FinalBriefTabProps) {
  const [showDiff, setShowDiff] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftLine, setDraftLine] = useState('');

  const currentSummary = useMemo(
    () => computeDecisionMapSummary(projectType, items),
    [projectType, items]
  );

  const v1Summary = useMemo(
    () =>
      v1Snapshot
        ? computeDecisionMapSummary(projectType, v1Snapshot.items)
        : null,
    [projectType, v1Snapshot]
  );

  const markdown = useMemo(
    () =>
      formatMarkdownBrief({
        title: briefTitle,
        projectType,
        version,
        items,
        notes: briefNotes,
      }),
    [briefTitle, projectType, version, items, briefNotes]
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
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `briefready-${projectType}-${version}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onCopySuccess(`Downloaded briefready-${projectType}-${version}.md`);
  };

  const handleDownloadPdf = () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const { filename } = downloadBriefPdf({
        title: briefTitle,
        projectType,
        version,
        items,
        notes: briefNotes,
      });
      onCopySuccess(`Exported ${filename}`);
    } catch {
      onCopySuccess('Could not generate PDF — please try again');
    } finally {
      setExportingPdf(false);
    }
  };

  const saveDecisionLine = (key: string) => {
    const trimmed = draftLine.trim();
    if (!trimmed) return;
    onManualConfirmDecision(key, trimmed);
    setEditingKey(null);
    setDraftLine('');
  };

  return (
    <div className="space-y-6 min-w-0 t-panel-switch">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <label htmlFor="brief-title-input" className="sr-only">
            Brief title
          </label>
          <input
            id="brief-title-input"
            type="text"
            value={briefTitle}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder={`${DECISION_MAPS[projectType].label} Project Brief`}
            className="w-full max-w-xs rounded-lg border border-transparent bg-transparent px-1 py-1 text-xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#E2E8F0] dark:hover:border-[#334155] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-[#F8FAFC] dark:focus:bg-[#111C31] focus:px-2.5 focus:outline-none transition-all"
          />
          <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
            {version === 'v2' ? 'Draft 2' : 'Draft 1'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          {v1Snapshot && version === 'v2' && (
            <button
              type="button"
              onClick={() => setShowDiff((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] ${
                showDiff
                  ? 'border-[#A7F3D0] dark:border-emerald-500/40 bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-400'
                  : 'border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] text-[#334155] dark:text-[#CBD5E1] hover:border-[#CBD5E1] dark:hover:border-[#475569] hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <GitDiff size={14} weight="regular" />
              <span>{showDiff ? 'Showing diff' : 'Compare drafts'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#CBD5E1] dark:hover:border-[#475569] hover:text-[#0F172A] dark:hover:text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
          >
            <DownloadSimple size={14} weight="regular" />
            <span>Export .md</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#CBD5E1] dark:hover:border-[#475569] hover:text-[#0F172A] dark:hover:text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
          >
            {copied ? (
              <Check size={14} weight="bold" />
            ) : (
              <Copy size={14} weight="regular" />
            )}
            <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
          </button>

          <button
            type="button"
            data-testid="export-pdf-btn"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
          >
            <FilePdf size={14} weight="duotone" />
            <span>{exportingPdf ? 'Exporting...' : 'Export PDF'}</span>
          </button>
        </div>
      </div>

      {showDiff && v1Summary ? (
        <div
          data-testid="brief-v1-v2-diff"
          className="space-y-4 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Draft 1 → Draft 2 changes
            </span>
            <span className="font-mono font-medium text-[#047857] dark:text-emerald-400 tabular-nums">
              {v1Summary.settledCount}/{v1Summary.totalCount} →{' '}
              {currentSummary.settledCount}/{currentSummary.totalCount} settled
            </span>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] border-t border-b border-[#E2E8F0] dark:border-[#1E293B]">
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
                    <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {row.spec.title}
                    </span>
                    {becameConfirmed && (
                      <span className="text-[11px] font-medium text-[#047857] dark:text-emerald-400 whitespace-nowrap">
                        Resolved in Draft 2
                      </span>
                    )}
                  </div>
                  <div className="md:col-span-4 text-[#64748B] dark:text-[#94A3B8] break-words">
                    <span className="font-mono text-[10px] mr-1.5 text-[#94A3B8] dark:text-[#64748B]">
                      D1
                    </span>
                    {oldText}
                  </div>
                  <div className="md:col-span-5 text-[#0F172A] dark:text-[#E2E8F0] break-words">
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
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] border-t border-b border-[#E2E8F0] dark:border-[#1E293B]">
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
                    <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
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
                        className="flex-1 min-w-0 rounded-lg border border-[#2563EB] dark:border-[#60A5FA] bg-white dark:bg-[#111C31] px-3 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none"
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
                          className="rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] px-2 py-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]"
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
                            <p className="text-[13.5px] text-[#0F172A] dark:text-[#E2E8F0] leading-relaxed break-words">
                              {primary.summary}
                            </p>
                            {primary.exactQuote && (
                              <p className="text-xs italic text-[#64748B] dark:text-[#94A3B8] break-words">
                                &ldquo;{primary.exactQuote}&rdquo;
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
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
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] shrink-0"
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
          className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          Notes &amp; payment milestones
        </label>
        <textarea
          id="brief-notes-input"
          value={briefNotes}
          onChange={(e) => onChangeNotes(e.target.value)}
          rows={3}
          placeholder="Add payment terms, milestones, or handover notes to include in your export..."
          className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] p-3 text-xs leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#162033] focus:outline-none resize-y break-words"
        />
      </div>
    </div>
  );
}

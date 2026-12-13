'use client';

import { computeDecisionMapSummary } from '../lib/pipeline/quoteLockVerifier';
import { getDecisionMapConfig } from '../lib/pipeline/ruleScan';
import { detectScopeRisks } from '../lib/pipeline/scopeRisks';
import type {
  BriefChangeLogEntry,
  DecisionMapConfig,
  ProjectType,
  VerifiedItem,
} from '../lib/types';

interface ScopePdfViewProps {
  title: string;
  projectType: ProjectType;
  customDecisionMap?: DecisionMapConfig | null;
  version: 'v1' | 'v2';
  items: VerifiedItem[];
  notes: string;
  changeLog?: BriefChangeLogEntry[];
}

export function ScopePdfView({
  title,
  projectType,
  customDecisionMap,
  version,
  items,
  notes,
  changeLog = [],
}: ScopePdfViewProps) {
  const mapConfig = getDecisionMapConfig(projectType, customDecisionMap);
  const summary = computeDecisionMapSummary(
    projectType,
    items,
    customDecisionMap
  );
  const risks = detectScopeRisks({
    projectType,
    items,
    customDecisionMap,
  });

  const confirmedRows = summary.rows.filter(
    (r) => r.status === 'confirmed' || r.status === 'confirmed_by_you'
  );
  const openRows = summary.rows.filter(
    (r) => r.status !== 'confirmed' && r.status !== 'confirmed_by_you'
  );

  const dateLabel = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="print-only hidden bg-white text-[#0F172A] font-sans">
      <div className="h-1.5 w-full bg-[#1D4ED8] mb-5" />

      <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4 mb-5">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            BriefReady · Client Scope Agreement
          </p>
          <h1 className="mt-1 font-heading text-3xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A]">
            {title.trim() || `${mapConfig.label} Project Brief`}
          </h1>
          <p className="mt-1 text-xs text-[#475569]">
            {mapConfig.label} Project · {version === 'v2' ? 'Draft 2 (v2)' : 'Draft 1 (v1)'} · Generated {dateLabel}
          </p>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-right font-mono text-xs">
          <div className="font-bold text-[#0F172A]">
            {summary.settledCount}/{summary.totalCount} Settled
          </div>
          <div className="text-[11px] text-[#475569]">
            {summary.openQuoteBlockers === 0
              ? 'Ready to quote'
              : `${summary.openQuoteBlockers} quote blockers open`}
          </div>
        </div>
      </div>

      <section className="mb-6">
        <h2 className="font-heading text-base font-semibold tracking-[-0.015em] leading-[1.15] text-[#1D4ED8] border-b border-[#E2E8F0] pb-1.5 mb-3">
          01 · Confirmed Scope &amp; Verbatim Evidence ({confirmedRows.length})
        </h2>
        {confirmedRows.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No requirements confirmed yet.
          </p>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-left text-[10px] uppercase tracking-wider text-[#475569]">
                <th className="py-2 px-2.5 w-[26%]">Decision Item</th>
                <th className="py-2 px-2.5 w-[42%]">Confirmed Scope</th>
                <th className="py-2 px-2.5 w-[32%]">Verbatim Proof</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {confirmedRows.map((row) => (
                <tr key={row.spec.key} className="break-inside-avoid align-top">
                  <td className="py-2.5 px-2.5 font-semibold text-[#0F172A]">
                    <div>{row.spec.title}</div>
                    {row.resolvedInV2 && (
                      <div className="font-mono text-[10px] font-medium text-[#047857]">
                        Resolved in v2
                        {row.primaryItem?.resolvedVia
                          ? ` · ${row.primaryItem.resolvedVia}`
                          : ''}
                      </div>
                    )}
                    {row.status === 'confirmed_by_you' && (
                      <div className="font-mono text-[10px] font-medium text-[#1D4ED8]">
                        Confirmed by freelancer
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2.5 text-[#0F172A] leading-relaxed">
                    {row.primaryItem?.summary}
                  </td>
                  <td className="py-2.5 px-2.5 italic text-[#475569] leading-relaxed">
                    {row.primaryItem?.exactQuote
                      ? `"${row.primaryItem.exactQuote}"`
                      : 'Confirmed directly by freelancer'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {changeLog.length > 0 && (
        <section className="mb-6 break-inside-avoid">
          <h2 className="font-heading text-base font-semibold tracking-[-0.015em] leading-[1.15] text-[#047857] border-b border-[#E2E8F0] pb-1.5 mb-3">
            02 · Audit Trail — What Changed (v1 → v2)
          </h2>
          <div className="space-y-2">
            {changeLog.map((entry, idx) => (
              <div
                key={`${entry.decisionKey}-${idx}`}
                className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2 font-semibold text-[#065F46]">
                  <span>
                    {entry.label}: {entry.previousStatus} → {entry.newStatus}
                  </span>
                  <span className="font-mono text-[10px]">
                    {entry.resolvedVia}
                  </span>
                </div>
                {entry.quoteProof && (
                  <p className="mt-0.5 italic text-[#047857]">
                    Proof: &ldquo;{entry.quoteProof}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mb-6">
        <h2 className="font-heading text-base font-semibold tracking-[-0.015em] leading-[1.15] text-[#B45309] border-b border-[#E2E8F0] pb-1.5 mb-3">
          {changeLog.length > 0 ? '03' : '02'} · Open Items (Out of Scope Until Confirmed) ({openRows.length})
        </h2>
        {openRows.length === 0 ? (
          <p className="text-xs font-medium text-[#047857]">
            All checklist items are confirmed. No open assumptions remain.
          </p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] border-b border-[#E2E8F0]">
            {openRows.map((row) => (
              <div
                key={row.spec.key}
                className="py-2.5 text-xs break-inside-avoid flex items-start justify-between gap-4"
              >
                <div className="w-[30%] font-semibold text-[#0F172A]">
                  {row.spec.title}
                </div>
                <div className="w-[70%] text-[#334155]">
                  <span className="font-medium text-[#B45309]">
                    Out of scope until confirmed
                  </span>
                  {row.primaryItem?.exactQuote
                    ? ` (client wrote: "${row.primaryItem.exactQuote}")`
                    : ''}
                  <div className="mt-0.5 text-[#475569]">
                    Open question: {row.primaryItem?.followUpQuestion || row.spec.defaultQuestion}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {(risks.alerts.length > 0 || risks.boundaryClauses.length > 0) && (
        <section className="mb-6 break-inside-avoid">
          <h2 className="font-heading text-base font-semibold tracking-[-0.015em] leading-[1.15] text-[#1D4ED8] border-b border-[#E2E8F0] pb-1.5 mb-3">
            Scope-Creep Protection &amp; Boundary Clauses
          </h2>
          <ul className="space-y-1.5 text-xs text-[#334155] list-disc pl-4">
            {risks.boundaryClauses.map((clause, idx) => (
              <li key={idx} className="leading-relaxed">
                {clause}
              </li>
            ))}
          </ul>
        </section>
      )}

      {notes.trim() && (
        <section className="mb-6 break-inside-avoid">
          <h2 className="font-heading text-base font-semibold tracking-[-0.015em] leading-[1.15] text-[#1D4ED8] border-b border-[#E2E8F0] pb-1.5 mb-2.5">
            Notes &amp; Payment Milestones
          </h2>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#0F172A] whitespace-pre-wrap leading-relaxed">
            {notes.trim()}
          </div>
        </section>
      )}

      <section className="mt-8 break-inside-avoid rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
        <h2 className="font-heading text-base font-semibold tracking-[-0.015em] leading-[1.15] text-[#0F172A] mb-3">
          Client Scope Approval
        </h2>
        <p className="text-[11px] text-[#475569] mb-5">
          By signing or replying &ldquo;Approved&rdquo; in writing, both parties confirm the
          scope listed above and agree that unconfirmed items require a separate
          estimate before work begins.
        </p>
        <div className="grid grid-cols-2 gap-6 text-xs">
          <div className="space-y-4">
            <div className="border-b border-[#94A3B8] pb-1 text-[#64748B]">
              Client Name &amp; Signature
            </div>
            <div className="border-b border-[#94A3B8] pb-1 text-[#64748B]">
              Date
            </div>
          </div>
          <div className="space-y-4">
            <div className="border-b border-[#94A3B8] pb-1 text-[#64748B]">
              Freelancer / Studio Sign-off
            </div>
            <div className="border-b border-[#94A3B8] pb-1 text-[#64748B]">
              Date
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

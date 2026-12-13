'use client';

import {
  ArrowRight,
  Check,
  CheckCircle,
  FileAudio,
  FilePdf,
  ImageSquare,
  LinkSimple,
  LockSimple,
  ShieldCheck,
  WarningCircle,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { SamplePreset } from '../data/samplePresets';
import {
  WORKFLOW_STAGES,
  advanceWorkflowStage,
  createInitialWorkflowHoverState,
  enterWorkflowShowcase,
  hoverWorkflowStage,
  leaveWorkflowShowcase,
  unpinWorkflowStage,
  type WorkflowHoverState,
  type WorkflowStageId,
} from '../lib/workflowShowcase';

interface WorkflowHoverShowcaseProps {
  cafeSample: SamplePreset;
  loading: boolean;
  onSelectSample: (preset: SamplePreset) => void;
}

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function getStageAccentStroke(
  isHovered: boolean,
  tone: 'cobalt' | 'amber' | 'emerald'
): string {
  if (!isHovered) return 'rgba(148, 163, 184, 0.32)';
  if (tone === 'amber') return '#F59E0B';
  if (tone === 'emerald') return '#10B981';
  return '#3B82F6';
}

function StageRightVisual({
  isHovered,
  stageId,
}: {
  isHovered: boolean;
  stageId: WorkflowStageId;
}) {
  if (!isHovered) {
    return (
      <motion.div
        key="dormant"
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -5 }}
        transition={{ duration: 0.26, ease: EASE_SMOOTH }}
        className="flex h-full flex-col justify-between gap-3"
      >
        <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8] dark:text-[#71717E]">
          <span>BRIEFREADY PIPELINE</span>
          <span>5 STAGES</span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 my-auto">
          {[
            { code: '01', title: 'PII Mask', sub: 'Local shield' },
            { code: '02–03', title: 'Guard & Lock', sub: 'Exact quotes' },
            { code: '04–05', title: 'Reply & PDF', sub: 'Signed scope' },
          ].map((item) => (
            <div
              key={item.code}
              className="rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC]/80 dark:bg-[#0D0D11]/80 p-3 space-y-2"
            >
              <span className="font-mono text-[10px] text-[#94A3B8] dark:text-[#71717E]">
                {item.code}
              </span>
              <div>
                <p className="text-xs font-semibold text-[#64748B] dark:text-[#9A9AA6]">
                  {item.title}
                </p>
                <p className="text-[11px] text-[#94A3B8] dark:text-[#71717E]">
                  {item.sub}
                </p>
              </div>
              <div className="h-1 w-full rounded-full bg-[#E2E8F0] dark:bg-[#1E1E26]" />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#2E2E3A] bg-[#F8FAFC]/60 dark:bg-[#0D0D11]/60 px-3.5 py-2.5 text-xs text-[#64748B] dark:text-[#9A9AA6]">
          <span>Hover anywhere on this canvas to trace the live workflow</span>
          <span className="font-mono text-[11px] text-[#94A3B8] dark:text-[#71717E]">
            01 → 05
          </span>
        </div>
      </motion.div>
    );
  }

  if (stageId === 'intake') {
    return (
      <motion.div
        key="intake"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.28, ease: EASE_SMOOTH }}
        className="flex h-full flex-col justify-between gap-2.5"
      >
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#1D4ED8] dark:text-[#60A5FA]">
            01 · LOCAL PRIVACY SHIELD
          </span>
          <span className="text-[#047857] dark:text-emerald-400">
            0 PII sent to AI
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: WhatsappLogo, label: 'WhatsApp', active: true },
            { icon: FileAudio, label: 'Voice Note', active: false },
            { icon: ImageSquare, label: 'Screenshot', active: false },
          ].map((ch, idx) => {
            const Icon = ch.icon;
            return (
              <motion.div
                key={ch.label}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: idx * 0.1,
                  duration: 0.38,
                  ease: EASE_SMOOTH,
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                  ch.active
                    ? 'border-[#2563EB]/60 dark:border-[#3B82F6]/60 bg-[#EFF6FF] dark:bg-blue-500/12 text-[#1D4ED8] dark:text-[#93C5FD]'
                    : 'border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0D0D11] text-[#64748B] dark:text-[#9A9AA6]'
                }`}
              >
                <Icon size={14} weight="duotone" className="shrink-0" />
                <span className="truncate">{ch.label}</span>
              </motion.div>
            );
          })}
        </div>

        <div className="space-y-2">
          {[
            {
              raw: '+91 9876543210',
              token: '[PHONE_1]',
              type: 'Phone masked locally',
            },
            {
              raw: 'cafeowner@example.com',
              token: '[EMAIL_1]',
              type: 'Email masked locally',
            },
          ].map((item, idx) => (
            <motion.div
              key={item.token}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                delay: 0.22 + idx * 0.18,
                duration: 0.44,
                ease: EASE_SMOOTH,
              }}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] dark:border-blue-500/30 bg-[#EFF6FF]/70 dark:bg-blue-500/10 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck
                  size={15}
                  weight="duotone"
                  className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                />
                <span className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6] line-through truncate">
                  {item.raw}
                </span>
                <ArrowRight
                  size={11}
                  className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                />
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-[#93C5FD] shrink-0">
                  {item.token}
                </span>
              </div>
              <span className="text-[11px] text-[#475569] dark:text-[#9A9AA6] hidden sm:inline whitespace-nowrap">
                {item.type}
              </span>
            </motion.div>
          ))}
        </div>
      </motion.div>
    );
  }

  if (stageId === 'vagueness') {
    return (
      <motion.div
        key="vagueness"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.28, ease: EASE_SMOOTH }}
        className="flex h-full flex-col justify-between gap-2.5"
      >
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#B45309] dark:text-amber-400">
            02 · VAGUENESS GUARD
          </span>
          <span className="text-[#B45309] dark:text-amber-300">
            3 traps flagged
          </span>
        </div>

        <div className="space-y-2 my-auto">
          {[
            {
              phrase: '“modern”',
              risk: 'Visual style undefined',
              question: 'Ask for 2–3 reference sites',
            },
            {
              phrase: '“Keep it simple”',
              risk: 'Page count & CMS unclear',
              question: 'Confirm 1–4 static vs 5+ editable pages',
            },
            {
              phrase: '“Jaldi chahiye”',
              risk: 'Rush expectation (Hinglish)',
              question: 'Confirm hard launch date vs flexible',
            },
          ].map((trap, idx) => (
            <motion.div
              key={trap.phrase}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                delay: idx * 0.14,
                duration: 0.4,
                ease: EASE_SMOOTH,
              }}
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-500/25 bg-[#FFFBEB]/80 dark:bg-amber-500/10 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <WarningCircle
                  size={15}
                  weight="duotone"
                  className="text-[#D97706] dark:text-amber-400 shrink-0"
                />
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-[#92400E] dark:text-amber-300">
                    {trap.phrase}
                  </span>
                  <span className="text-[11px] text-[#64748B] dark:text-[#9A9AA6] ml-2">
                    {trap.risk}
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] text-right shrink-0 hidden sm:inline">
                {trap.question}
              </span>
            </motion.div>
          ))}
        </div>
      </motion.div>
    );
  }

  if (stageId === 'quotelock') {
    return (
      <motion.div
        key="quotelock"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.28, ease: EASE_SMOOTH }}
        className="flex h-full flex-col justify-between gap-2.5"
      >
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#1D4ED8] dark:text-[#60A5FA]">
            03 · QUOTE-LOCK VERIFIER
          </span>
          <span className="text-[#047857] dark:text-emerald-400">
            Exact span match
          </span>
        </div>

        <div className="space-y-2 my-auto">
          {[
            {
              title: 'Core deliverables',
              quote: '“Menu, table booking and our Insta photos”',
              span: 'chars 37–77',
              tone: 'cobalt' as const,
            },
            {
              title: 'Target launch window',
              quote: '“before 1 Jan”',
              span: 'chars 103–115',
              tone: 'emerald' as const,
            },
            {
              title: 'Hallucination guardrail',
              quote: 'No invented budget, pages, or hosting terms',
              span: '0 unverified',
              tone: 'neutral' as const,
            },
          ].map((row, idx) => (
            <motion.div
              key={row.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: idx * 0.14,
                duration: 0.4,
                ease: EASE_SMOOTH,
              }}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                row.tone === 'cobalt'
                  ? 'border-[#BFDBFE] dark:border-blue-500/30 bg-[#EFF6FF]/80 dark:bg-blue-500/10'
                  : row.tone === 'emerald'
                    ? 'border-emerald-200 dark:border-emerald-500/30 bg-[#ECFDF5]/80 dark:bg-emerald-500/10'
                    : 'border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0D0D11]'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <LockSimple
                  size={14}
                  weight="duotone"
                  className={`mt-0.5 shrink-0 ${
                    row.tone === 'emerald'
                      ? 'text-[#047857] dark:text-emerald-400'
                      : 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                    {row.title}
                  </p>
                  <p className="text-[11px] text-[#475569] dark:text-[#9A9AA6] truncate">
                    {row.quote}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10.5px] font-medium text-[#1D4ED8] dark:text-[#93C5FD] shrink-0 tabular-nums">
                {row.span}
              </span>
            </motion.div>
          ))}
        </div>
      </motion.div>
    );
  }

  if (stageId === 'replylink') {
    return (
      <motion.div
        key="replylink"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.28, ease: EASE_SMOOTH }}
        className="flex h-full flex-col justify-between gap-2.5"
      >
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#1D4ED8] dark:text-[#60A5FA]">
            04 · 30-SECOND CLIENT REPLY LINK
          </span>
          <span className="text-[#64748B] dark:text-[#9A9AA6]">
            Zero login needed
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0D0D11] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-mono text-[#1D4ED8] dark:text-[#60A5FA]">
              <LinkSimple size={12} weight="bold" />
              <span>briefready.app/reply/cafe-4821</span>
            </span>
            <span className="text-[#047857] dark:text-emerald-400 font-medium">
              Tapped live
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              {
                code: '1a',
                q: 'Page count',
                answer: '1–4 static info pages',
              },
              {
                code: '2b',
                q: 'Budget band',
                answer: 'Custom build · Rs 25,000',
              },
            ].map((choice, idx) => (
              <motion.div
                key={choice.code}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  delay: 0.13 + idx * 0.18,
                  duration: 0.36,
                  ease: EASE_SMOOTH,
                }}
                className="rounded-lg border border-[#2563EB] dark:border-[#3B82F6] bg-white dark:bg-[#131318] p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#64748B] dark:text-[#9A9AA6]">
                    {choice.q}
                  </span>
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      delay: 0.28 + idx * 0.18,
                      type: 'spring',
                      stiffness: 340,
                      damping: 24,
                    }}
                    className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] dark:bg-blue-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8] dark:text-[#93C5FD]"
                  >
                    <Check size={10} weight="bold" />
                    <span>{choice.code}</span>
                  </motion.span>
                </div>
                <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                  {choice.answer}
                </p>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC]/80 dark:bg-[#0D0D11]/80 px-3 py-1.5 text-[11px] text-[#475569] dark:text-[#9A9AA6]">
          <span>One-click WhatsApp or email send · short codes supported</span>
          <span className="font-mono text-[#1D4ED8] dark:text-[#60A5FA]">
            ~30s reply
          </span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      key="draft2"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: EASE_SMOOTH }}
      className="flex h-full flex-col justify-between gap-2.5"
    >
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-[#047857] dark:text-emerald-400">
          05 · DRAFT 2 LOCKED &amp; SCOPE PDF
        </span>
        <span className="font-semibold text-[#047857] dark:text-emerald-300 tabular-nums">
          10 / 10 settled
        </span>
      </div>

      <div className="space-y-3">
        <div className="rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0D0D11] p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#475569] dark:text-[#9A9AA6]">
              Scope readiness (Draft 1 → Draft 2)
            </span>
            <span className="font-mono font-semibold text-[#047857] dark:text-emerald-400 tabular-nums">
              100%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#E2E8F0] dark:bg-[#22222B] overflow-hidden">
            <motion.div
              initial={{ scaleX: 0.38 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.85, ease: EASE_SMOOTH }}
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#2563EB] to-[#10B981]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { label: 'v1 → v2 Diff Log', detail: '+4 static pages · Rs 25,000' },
            { label: 'Sign-Off PDF', detail: 'Cafe_Website_Scope_v2.pdf' },
          ].map((doc, idx) => (
            <motion.div
              key={doc.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.16 + idx * 0.16,
                duration: 0.36,
                ease: EASE_SMOOTH,
              }}
              className="flex items-center gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-[#ECFDF5]/80 dark:bg-emerald-500/10 px-3 py-2.5"
            >
              {idx === 0 ? (
                <CheckCircle
                  size={16}
                  weight="fill"
                  className="text-[#047857] dark:text-emerald-400 shrink-0"
                />
              ) : (
                <FilePdf
                  size={16}
                  weight="duotone"
                  className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                  {doc.label}
                </p>
                <p className="text-[11px] text-[#047857] dark:text-emerald-300 truncate">
                  {doc.detail}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-emerald-200/80 dark:border-emerald-500/25 bg-[#ECFDF5]/50 dark:bg-emerald-500/8 px-3 py-1.5 text-[11px] text-[#065F46] dark:text-emerald-300">
        <span>Zero scope gaps remaining · ready to quote &amp; sign</span>
        <span className="font-mono font-semibold">Verified</span>
      </div>
    </motion.div>
  );
}

export function WorkflowHoverShowcase({
  cafeSample,
  loading,
  onSelectSample,
}: WorkflowHoverShowcaseProps) {
  const [hoverState, setHoverState] = useState<WorkflowHoverState>(
    createInitialWorkflowHoverState
  );

  const activeStage = WORKFLOW_STAGES[hoverState.activeStageIndex];
  const isHovered = hoverState.isHovered;

  useEffect(() => {
    if (!hoverState.isHovered || hoverState.pinnedStageIndex !== null) {
      return;
    }
    const timer = window.setTimeout(() => {
      setHoverState((prev) => advanceWorkflowStage(prev));
    }, activeStage.durationMs);
    return () => window.clearTimeout(timer);
  }, [
    hoverState.isHovered,
    hoverState.pinnedStageIndex,
    hoverState.activeStageIndex,
    activeStage.durationMs,
  ]);

  const strokeColor = getStageAccentStroke(isHovered, activeStage.accentTone);
  const showMaskedPii =
    isHovered &&
    (activeStage.id === 'intake' ||
      activeStage.id === 'quotelock' ||
      activeStage.id === 'replylink' ||
      activeStage.id === 'draft2');
  const showVagueHighlights = isHovered && activeStage.id === 'vagueness';
  const showQuoteHighlights =
    isHovered &&
    (activeStage.id === 'quotelock' || activeStage.id === 'draft2');
  const showClientReply =
    isHovered &&
    (activeStage.id === 'replylink' || activeStage.id === 'draft2');

  return (
    <section
      id="how-it-works"
      aria-label="How BriefReady works"
      data-testid="workflow-hover-showcase"
      className="scroll-mt-14 mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 lg:py-12 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl sm:text-[28px] font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6] text-balance">
            From messy chat to signed scope.
          </h2>
          <p className="text-[13.5px] text-[#475569] dark:text-[#9A9AA6]">
            Hover over the workflow below to watch a client inquiry move through every stage automatically.
          </p>
        </div>
        <p className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6] tabular-nums shrink-0">
          Hover to animate · 5-stage pipeline
        </p>
      </div>

      <div
        data-testid="workflow-hover-stage"
        data-active={isHovered ? 'true' : 'false'}
        data-stage={isHovered ? activeStage.id : 'dormant'}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') {
            setHoverState((prev) => enterWorkflowShowcase(prev));
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            setHoverState(leaveWorkflowShowcase());
          }
        }}
        onFocus={() => setHoverState((prev) => enterWorkflowShowcase(prev))}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHoverState(leaveWorkflowShowcase());
          }
        }}
        className={`group relative overflow-hidden rounded-2xl border transition-colors duration-300 ${
          isHovered
            ? 'border-[#93C5FD] dark:border-[#3B82F6]/45 bg-white dark:bg-[#131318] shadow-[0_14px_40px_rgba(37,99,235,0.08)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.55)]'
            : 'border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318]'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-35"
          style={{
            backgroundImage:
              'radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        <div className="relative z-10 border-b border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC]/85 dark:bg-[#0E0E12]/90 px-4 sm:px-6 py-3.5">
          <div className="relative grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute left-[10%] right-[10%] top-1/2 -translate-y-1/2 h-[2px] bg-[#E2E8F0] dark:bg-[#23232C] overflow-hidden"
            >
              <motion.div
                initial={false}
                animate={{
                  scaleX: isHovered
                    ? activeStage.index / (WORKFLOW_STAGES.length - 1)
                    : 0,
                }}
                transition={{ duration: 0.72, ease: EASE_SMOOTH }}
                className="h-full w-full origin-left bg-gradient-to-r from-[#2563EB] via-[#3B82F6] to-[#10B981]"
              />
            </div>

            {WORKFLOW_STAGES.map((stage) => {
              const isCurrent = isHovered && stage.index === activeStage.index;
              const isCompleted = isHovered && stage.index < activeStage.index;

              return (
                <button
                  key={stage.id}
                  type="button"
                  data-testid={`workflow-node-${stage.id}`}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') {
                      setHoverState((prev) =>
                        hoverWorkflowStage(prev, stage.index)
                      );
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') {
                      setHoverState((prev) => unpinWorkflowStage(prev));
                    }
                  }}
                  onClick={() =>
                    setHoverState((prev) =>
                      hoverWorkflowStage(prev, stage.index)
                    )
                  }
                  aria-pressed={isCurrent}
                  className={`relative z-10 flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all duration-200 cursor-pointer ${
                    isCurrent
                      ? 'border-[#2563EB] dark:border-[#3B82F6] bg-white dark:bg-[#191922] shadow-[0_4px_14px_rgba(37,99,235,0.12)] dark:shadow-[0_4px_18px_rgba(59,130,246,0.18)]'
                      : isCompleted
                        ? 'border-[#BFDBFE] dark:border-[#263C68] bg-[#EFF6FF] dark:bg-[#131C31]'
                        : 'border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] hover:border-[#CBD5E1] dark:hover:border-[#3A3A48]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                      isCurrent
                        ? 'bg-[#2563EB] dark:bg-[#3B82F6] text-white'
                        : isCompleted
                          ? 'bg-[#10B981]/15 text-[#047857] dark:text-emerald-400'
                          : 'bg-[#F1F5F9] dark:bg-[#1E1E26] text-[#64748B] dark:text-[#9A9AA6]'
                    }`}
                  >
                    {isCompleted ? (
                      <Check size={10} weight="bold" />
                    ) : (
                      stage.stepCode
                    )}
                  </span>
                  <span
                    className={`text-xs font-semibold truncate transition-colors ${
                      isCurrent
                        ? 'text-[#0F172A] dark:text-[#F4F4F6]'
                        : isCompleted
                          ? 'text-[#1E3A8A] dark:text-[#93C5FD]'
                          : 'text-[#64748B] dark:text-[#9A9AA6]'
                    }`}
                  >
                    {stage.shortTitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch gap-4 lg:gap-0 p-4 sm:p-6">
          <div className="lg:col-span-5 flex flex-col">
            <div
              className={`relative overflow-hidden rounded-xl border p-4 sm:p-5 transition-all duration-300 min-h-[234px] lg:h-[234px] flex flex-col gap-3 ${
                isHovered && activeStage.id === 'draft2'
                  ? 'border-emerald-300 dark:border-emerald-500/40 bg-[#F8FAFC] dark:bg-[#0D0D11]'
                  : isHovered
                    ? 'border-[#CBD5E1] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#0D0D11]'
                    : 'border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC]/70 dark:bg-[#0D0D11]/80'
              }`}
            >
              <AnimatePresence>
                {isHovered && activeStage.id === 'intake' && (
                  <motion.div
                    key="scan-beam"
                    aria-hidden="true"
                    initial={{ top: '0%', opacity: 0 }}
                    animate={{ top: '100%', opacity: [0, 0.9, 0.9, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: 1.75,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    className="pointer-events-none absolute inset-x-0 z-20 h-[2px] bg-gradient-to-r from-transparent via-[#3B82F6] to-transparent shadow-[0_0_12px_rgba(59,130,246,0.7)]"
                  />
                )}
              </AnimatePresence>

              <div className="flex items-center justify-between gap-2 text-[11px] pb-2 border-b border-[#E2E8F0]/80 dark:border-[#1E1E26]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                  <WhatsappLogo
                    size={13}
                    weight="duotone"
                    className={
                      isHovered
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-[#94A3B8] dark:text-[#71717E]'
                    }
                  />
                  <span>Rohan · Cafe Website</span>
                </span>
                <span className="font-mono text-[10.5px] text-[#64748B] dark:text-[#9A9AA6]">
                  {isHovered ? activeStage.signalLabel : 'Raw client chat'}
                </span>
              </div>

              <p className="text-[13px] leading-[1.72] text-[#334155] dark:text-[#D4D4DC]">
                Need a{' '}
                <span
                  className={`rounded transition-all duration-300 ${
                    showVagueHighlights
                      ? 'px-1 -mx-0.5 py-0.5 bg-[#FEF3C7] dark:bg-amber-500/25 text-[#92400E] dark:text-amber-200 ring-1 ring-[#D97706]/60'
                      : ''
                  }`}
                >
                  modern
                </span>{' '}
                website for my cafe.{' '}
                <span
                  className={`rounded transition-all duration-300 ${
                    showQuoteHighlights
                      ? 'px-1 -mx-0.5 py-0.5 bg-[#DBEAFE] dark:bg-blue-500/25 text-[#1E3A8A] dark:text-blue-100 ring-1 ring-[#2563EB]/60'
                      : ''
                  }`}
                >
                  Menu, table booking and our Insta photos
                </span>
                .{' '}
                <span
                  className={`rounded transition-all duration-300 ${
                    showVagueHighlights
                      ? 'px-1 -mx-0.5 py-0.5 bg-[#FEF3C7] dark:bg-amber-500/25 text-[#92400E] dark:text-amber-200 ring-1 ring-[#D97706]/60'
                      : ''
                  }`}
                >
                  Keep it simple
                </span>
                .{' '}
                <span
                  className={`rounded transition-all duration-300 ${
                    showVagueHighlights
                      ? 'px-1 -mx-0.5 py-0.5 bg-[#FEF3C7] dark:bg-amber-500/25 text-[#92400E] dark:text-amber-200 ring-1 ring-[#D97706]/60'
                      : ''
                  }`}
                >
                  Jaldi chahiye
                </span>
                , go live{' '}
                <span
                  className={`rounded transition-all duration-300 ${
                    showQuoteHighlights
                      ? 'px-1 -mx-0.5 py-0.5 bg-[#D1FAE5] dark:bg-emerald-500/25 text-[#065F46] dark:text-emerald-200 ring-1 ring-[#059669]/60'
                      : ''
                  }`}
                >
                  before 1 Jan
                </span>
                ? Call{' '}
                <span
                  className={`inline-block rounded font-mono text-[11.5px] transition-all duration-300 ${
                    showMaskedPii
                      ? 'px-1.5 py-0.5 bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#93C5FD] ring-1 ring-[#2563EB]/40'
                      : 'text-[#64748B] dark:text-[#9A9AA6]'
                  }`}
                >
                  {showMaskedPii ? '[PHONE_1]' : '+91 9876543210'}
                </span>{' '}
                or{' '}
                <span
                  className={`inline-block rounded font-mono text-[11.5px] transition-all duration-300 ${
                    showMaskedPii
                      ? 'px-1.5 py-0.5 bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#93C5FD] ring-1 ring-[#2563EB]/40'
                      : 'text-[#64748B] dark:text-[#9A9AA6]'
                  }`}
                >
                  {showMaskedPii ? '[EMAIL_1]' : 'cafeowner@example.com'}
                </span>
              </p>

              <div className="mt-auto pt-1">
                <AnimatePresence mode="wait" initial={false}>
                  {showClientReply ? (
                    <motion.div
                      key="client-reply-chip"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EASE_SMOOTH }}
                      className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-[#ECFDF5] dark:bg-emerald-500/12 px-3 py-1.5 text-[11.5px]"
                    >
                      <span className="font-medium text-[#065F46] dark:text-emerald-200 truncate">
                        Client replied: &ldquo;1a, 2b · 4 pages, Rs 25,000&rdquo;
                      </span>
                      <CheckCircle
                        size={13}
                        weight="fill"
                        className="text-[#059669] dark:text-emerald-400 shrink-0"
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="chat-meta-strip"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E1E26] bg-white/80 dark:bg-[#131318] px-3 py-1.5 text-[11px] font-mono text-[#64748B] dark:text-[#9A9AA6]"
                    >
                      <span>WhatsApp · English + Hinglish</span>
                      <span>142 chars</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden lg:flex lg:col-span-1 items-center justify-center px-1"
          >
            <svg
              viewBox="0 0 64 180"
              fill="none"
              className="h-[180px] w-full overflow-visible"
            >
              <path
                d="M 0 42 C 26 42, 38 90, 64 90"
                stroke={strokeColor}
                strokeWidth="1.5"
                strokeOpacity={isHovered ? 0.45 : 0.35}
              />
              <path
                d="M 0 90 L 64 90"
                stroke={strokeColor}
                strokeWidth="1.75"
                strokeOpacity={isHovered ? 0.6 : 0.35}
              />
              <path
                d="M 0 138 C 26 138, 38 90, 64 90"
                stroke={strokeColor}
                strokeWidth="1.5"
                strokeOpacity={isHovered ? 0.45 : 0.35}
              />

              {isHovered && (
                <>
                  <motion.path
                    key={`pulse-main-${activeStage.id}`}
                    d="M 0 90 L 64 90"
                    stroke={strokeColor}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray="16 64"
                    initial={{ strokeDashoffset: 64 }}
                    animate={{ strokeDashoffset: -16 }}
                    transition={{
                      duration: 1.35,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                  />
                  <motion.path
                    key={`pulse-top-${activeStage.id}`}
                    d="M 0 42 C 26 42, 38 90, 64 90"
                    stroke={strokeColor}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray="12 72"
                    initial={{ strokeDashoffset: 72 }}
                    animate={{ strokeDashoffset: -12 }}
                    transition={{
                      duration: 1.6,
                      repeat: Infinity,
                      ease: 'linear',
                      delay: 0.3,
                    }}
                  />
                  <motion.circle
                    cx="32"
                    cy="90"
                    r="4"
                    fill={strokeColor}
                    initial={{ scale: 0.85, opacity: 0.7 }}
                    animate={{ scale: [0.85, 1.25, 0.85], opacity: [0.7, 1, 0.7] }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                </>
              )}
            </svg>
          </div>

          <div className="lg:col-span-6 min-h-[234px] lg:h-[234px] flex flex-col justify-between rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#101015] p-4 sm:p-5">
            <AnimatePresence mode="wait" initial={false}>
              <StageRightVisual
                key={isHovered ? activeStage.id : 'dormant'}
                isHovered={isHovered}
                stageId={activeStage.id}
              />
            </AnimatePresence>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC]/85 dark:bg-[#0E0E12]/90 px-4 sm:px-6 py-3">
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={isHovered ? activeStage.id : 'dormant-caption'}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.26, ease: EASE_SMOOTH }}
                data-testid="workflow-stage-caption"
                className="text-xs text-[#475569] dark:text-[#9A9AA6] truncate"
              >
                {isHovered ? (
                  <>
                    <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      {activeStage.stepCode}. {activeStage.headline}:
                    </span>{' '}
                    {activeStage.summary}
                  </>
                ) : (
                  'Move your cursor over the pipeline to watch intake, PII masking, Quote-Lock, reply links, and Draft 2 play out live.'
                )}
              </motion.p>
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => onSelectSample(cafeSample)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <span>Open Cafe Website example</span>
            <ArrowRight size={12} weight="bold" />
          </button>
        </div>
      </div>
    </section>
  );
}

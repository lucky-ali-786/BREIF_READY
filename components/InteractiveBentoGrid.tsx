'use client';

import {
  ArrowCounterClockwise,
  ArrowRight,
  Check,
  Copy,
  EnvelopeSimple,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import type { SamplePreset } from '../data/samplePresets';

interface InteractiveBentoGridProps {
  cafeSample: SamplePreset;
  loading: boolean;
  onSelectSample: (preset: SamplePreset) => void;
  onToast?: (text: string, tone?: 'success' | 'info') => void;
}

interface EvidenceItem {
  id: 'features' | 'deadline' | 'pages' | 'style';
  label: string;
  status: 'Confirmed' | 'Needs clarity';
  quote: string;
  offsets: string;
  note: string;
}

const EVIDENCE_ITEMS: EvidenceItem[] = [
  {
    id: 'features',
    label: 'Menu, booking & Insta',
    status: 'Confirmed',
    quote: 'Menu, table booking and our Insta photos',
    offsets: 'chars 37–77',
    note: 'Verified directly against the client message. Locked into v1 deliverables.',
  },
  {
    id: 'deadline',
    label: 'Target launch: 1 Jan',
    status: 'Confirmed',
    quote: 'before 1 Jan',
    offsets: 'chars 103–115',
    note: 'Concrete date detected. Flagged to confirm whether launch is hard or flexible.',
  },
  {
    id: 'pages',
    label: 'Number of pages',
    status: 'Needs clarity',
    quote: 'Keep it simple',
    offsets: 'chars 79–93',
    note: 'Subjective phrase cannot size build effort. Follow-up asks exact page count.',
  },
  {
    id: 'style',
    label: 'Visual direction',
    status: 'Needs clarity',
    quote: 'modern',
    offsets: 'chars 7–13',
    note: 'Style word needs 2–3 reference links before design starts.',
  },
];

interface VagueRule {
  id: string;
  phrase: string;
  category: string;
  risk: string;
  followUp: string;
}

const VAGUE_RULES: VagueRule[] = [
  {
    id: 'simple',
    phrase: '“Keep it simple”',
    category: 'Scope',
    risk: 'Often hides 5+ pages, a CMS, or custom forms that double build time.',
    followUp:
      'How many pages do you need? a) 1–4 static info pages, or b) Editable CMS with multiple sections?',
  },
  {
    id: 'jaldi',
    phrase: '“Jaldi chahiye”',
    category: 'Timeline',
    risk: 'Creates mismatched rush expectations without a real review window.',
    followUp:
      'Is your target launch date fixed or flexible? a) Hard go-live date, or b) Flexible by 1–2 weeks?',
  },
  {
    id: 'nike',
    phrase: '“Something like Nike vibe”',
    category: 'Design',
    risk: 'Leads to endless revision loops when taste is not anchored visually.',
    followUp:
      'Can you share 2–3 websites or logos whose exact look and layout you want us to match?',
  },
  {
    id: 'budget',
    phrase: '“Budget tight hai”',
    category: 'Commercial',
    risk: 'Risks quoting custom architecture when a lean starter build fits better.',
    followUp:
      'What budget band should we plan around? a) Starter template build, or b) Fully custom design & build?',
  },
];

interface FollowUpOption {
  id: string;
  label: string;
  priority: string;
  question: string;
}

const FOLLOW_UP_OPTIONS: FollowUpOption[] = [
  {
    id: 'pages',
    label: 'Page count',
    priority: 'Blocks quote',
    question:
      'How many pages do you need? a) 1–4 static info pages, or b) 5+ editable CMS pages?',
  },
  {
    id: 'budget',
    label: 'Budget range',
    priority: 'Blocks quote',
    question:
      'What budget range works best? a) Starter template build, or b) Fully custom design & build?',
  },
  {
    id: 'booking',
    label: 'Booking flow',
    priority: 'Blocks quote',
    question:
      'How should table booking work? a) Simple WhatsApp/form request, or b) Live calendar slots?',
  },
];

interface ReplyChip {
  id: string;
  replyText: string;
  resolves: Array<{
    title: string;
    value: string;
    quote: string;
  }>;
}

const REPLY_CHIPS: ReplyChip[] = [
  {
    id: 'short-code',
    replyText: '1a, 2b',
    resolves: [
      {
        title: 'Number of Pages',
        value: '1–4 static info pages (option 1a)',
        quote: '1a',
      },
      {
        title: 'Budget Range',
        value: 'Fully custom design & build (option 2b)',
        quote: '2b',
      },
    ],
  },
  {
    id: 'plain-reply',
    replyText: '4 pages, Rs 25,000',
    resolves: [
      {
        title: 'Number of Pages',
        value: '4 pages confirmed',
        quote: '4 pages',
      },
      {
        title: 'Budget Range',
        value: 'Budget capped at Rs 25,000',
        quote: 'Rs 25,000',
      },
    ],
  },
  {
    id: 'booking-reply',
    replyText: 'Table booking via WhatsApp form',
    resolves: [
      {
        title: 'Booking Workflow',
        value: 'Booking sends WhatsApp request',
        quote: 'WhatsApp form',
      },
      {
        title: 'Content Owner',
        value: 'Client shares menu & photos',
        quote: 'WhatsApp form',
      },
    ],
  },
];

export function InteractiveBentoGrid({
  cafeSample,
  loading,
  onSelectSample,
  onToast,
}: InteractiveBentoGridProps) {
  const [activeEvidenceId, setActiveEvidenceId] =
    useState<EvidenceItem['id']>('features');
  const [activeVagueId, setActiveVagueId] = useState<string>('simple');
  const [followUpChannel, setFollowUpChannel] = useState<'whatsapp' | 'email'>(
    'whatsapp'
  );
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([
    'pages',
    'budget',
    'booking',
  ]);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [activeReplyIds, setActiveReplyIds] = useState<string[]>(['short-code']);

  const activeEvidence =
    EVIDENCE_ITEMS.find((item) => item.id === activeEvidenceId) ??
    EVIDENCE_ITEMS[0];

  const activeVague =
    VAGUE_RULES.find((rule) => rule.id === activeVagueId) ?? VAGUE_RULES[0];

  const activeQuestions = useMemo(
    () =>
      FOLLOW_UP_OPTIONS.filter((opt) => selectedQuestionIds.includes(opt.id)),
    [selectedQuestionIds]
  );

  const formattedPreview = useMemo(() => {
    if (activeQuestions.length === 0) {
      return 'Select at least one open gap above to preview your follow-up message.';
    }
    const lines = activeQuestions.map(
      (q, idx) => `${idx + 1}. ${q.question}`
    );
    if (followUpChannel === 'whatsapp') {
      return `Hi! Quick questions so I can share an accurate quote:\n\n${lines.join('\n')}\n\nFeel free to reply with short codes like "1a, 2b".`;
    }
    return `Subject: Quick clarifications before quoting [BR-4821]\n\nHi,\n\nBefore I send your estimate, could you confirm:\n${lines.join('\n')}\n\nJust reply directly with "1a, 2b" to update the brief.`;
  }, [activeQuestions, followUpChannel]);

  const toggleQuestionId = (id: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleCopyPreview = async () => {
    try {
      await navigator.clipboard.writeText(formattedPreview);
      setCopiedPreview(true);
      onToast?.('Copied interactive follow-up preview', 'success');
      window.setTimeout(() => setCopiedPreview(false), 1800);
    } catch {
      onToast?.('Unable to access clipboard in this browser', 'info');
    }
  };

  const toggleReplyChip = (id: string) => {
    setActiveReplyIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (id === 'short-code') {
        return [...prev.filter((item) => item !== 'plain-reply'), id];
      }
      if (id === 'plain-reply') {
        return [...prev.filter((item) => item !== 'short-code'), id];
      }
      return [...prev, id];
    });
  };

  const resolvedMap = useMemo(() => {
    const entries: Array<{ title: string; value: string; quote: string }> = [];
    const seen = new Set<string>();
    for (const chip of REPLY_CHIPS) {
      if (!activeReplyIds.includes(chip.id)) continue;
      for (const res of chip.resolves) {
        if (!seen.has(res.title)) {
          seen.add(res.title);
          entries.push(res);
        }
      }
    }
    return entries;
  }, [activeReplyIds]);

  const settledCount = Math.min(10, 2 + resolvedMap.length);
  const progressPercent = (settledCount / 10) * 100;
  const isReadyToQuote = settledCount >= 4;

  const getSpanClass = (id: EvidenceItem['id']) => {
    const isActive = activeEvidenceId === id;
    if (id === 'features') {
      return isActive
        ? 'rounded px-1.5 py-0.5 bg-[#DBEAFE] dark:bg-blue-500/30 text-[#0F172A] dark:text-white ring-2 ring-[#2563EB] dark:ring-blue-400 transition-all duration-150 cursor-pointer'
        : 'rounded px-1 py-0.5 bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1E3A8A] dark:text-blue-200 hover:bg-[#DBEAFE] dark:hover:bg-blue-500/25 transition-all duration-150 cursor-pointer';
    }
    if (id === 'deadline') {
      return isActive
        ? 'rounded px-1.5 py-0.5 bg-[#D1FAE5] dark:bg-emerald-500/30 text-[#065F46] dark:text-emerald-100 ring-2 ring-[#059669] dark:ring-emerald-400 transition-all duration-150 cursor-pointer'
        : 'rounded px-1 py-0.5 bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 transition-all duration-150 cursor-pointer';
    }
    return isActive
      ? 'rounded px-1.5 py-0.5 bg-[#FEF3C7] dark:bg-amber-500/30 text-[#92400E] dark:text-amber-100 ring-2 ring-[#D97706] dark:ring-amber-400 transition-all duration-150 cursor-pointer'
      : 'rounded px-1 py-0.5 bg-[#FFFBEB] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-300 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25 transition-all duration-150 cursor-pointer';
  };

  return (
    <section
      id="how-it-works"
      aria-label="How BriefReady works"
      data-testid="interactive-bento-grid"
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-2xl sm:text-[30px] font-bold tracking-[-0.025em] text-[#0F172A] dark:text-[#F1F5F9] text-balance">
            Everything you need before sending a quote.
          </h2>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] max-w-xl">
            Click through each stage below to see how raw chats become verified
            scope without guesswork.
          </p>
        </div>
        <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
          4 interactive stages · live preview
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          data-testid="bento-card-quote-lock"
          className="lg:col-span-12 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-6 sm:p-7 transition-colors"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-4 space-y-2.5">
              <p className="font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                01. Quote-Lock Verification
              </p>
              <h3 className="text-xl font-semibold tracking-[-0.02em] text-[#0F172A] dark:text-[#F1F5F9] text-balance">
                Every confirmed item points to the client&apos;s exact words
              </h3>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                Click any requirement or highlighted phrase to trace its exact
                character span inside the original message.
              </p>

              <div
                data-testid="bento-quote-detail"
                className="pt-4 mt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeEvidence.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                    {activeEvidence.offsets}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                  {activeEvidence.note}
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
              <div className="md:col-span-7 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111C31] p-5 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                  <span className="font-medium text-[#334155] dark:text-[#CBD5E1]">
                    Client message
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    Click any highlight
                  </span>
                </div>

                <p className="text-[14px] leading-8 text-[#334155] dark:text-[#CBD5E1]">
                  Need a{' '}
                  <button
                    type="button"
                    onClick={() => setActiveEvidenceId('style')}
                    className={getSpanClass('style')}
                  >
                    modern
                  </button>{' '}
                  website for my cafe.{' '}
                  <button
                    type="button"
                    onClick={() => setActiveEvidenceId('features')}
                    className={getSpanClass('features')}
                  >
                    Menu, table booking and our Insta photos
                  </button>
                  .{' '}
                  <button
                    type="button"
                    onClick={() => setActiveEvidenceId('pages')}
                    className={getSpanClass('pages')}
                  >
                    Keep it simple
                  </button>
                  . Go live{' '}
                  <button
                    type="button"
                    onClick={() => setActiveEvidenceId('deadline')}
                    className={getSpanClass('deadline')}
                  >
                    before 1 Jan
                  </button>
                  ?
                </p>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#64748B] dark:text-[#94A3B8] truncate">
                    Exact quote:{' '}
                    <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                      &ldquo;{activeEvidence.quote}&rdquo;
                    </span>
                  </span>
                  <span
                    className={`font-medium shrink-0 ${
                      activeEvidence.status === 'Confirmed'
                        ? 'text-[#047857] dark:text-emerald-400'
                        : 'text-[#B45309] dark:text-amber-400'
                    }`}
                  >
                    {activeEvidence.status}
                  </span>
                </div>
              </div>

              <div className="md:col-span-5 divide-y divide-[#E2E8F0] dark:divide-[#1E293B] rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111C31] overflow-hidden flex flex-col justify-between">
                {EVIDENCE_ITEMS.map((item) => {
                  const selected = item.id === activeEvidenceId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveEvidenceId(item.id)}
                      aria-pressed={selected}
                      className={`w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 transition-colors duration-150 ${
                        selected
                          ? 'bg-[#EFF6FF] dark:bg-blue-500/15'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-[#162033]'
                      }`}
                    >
                      <span
                        className={`text-xs font-medium truncate ${
                          selected
                            ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-[#0F172A] dark:text-[#F1F5F9]'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span
                        className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          item.status === 'Confirmed'
                            ? 'text-[#047857] dark:text-emerald-400'
                            : 'text-[#B45309] dark:text-amber-400'
                        }`}
                      >
                        {item.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div
          data-testid="bento-card-vague"
          className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A] p-6 flex flex-col justify-between gap-6"
        >
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
              02. Vagueness Guard
            </p>
            <h3 className="text-lg font-semibold tracking-[-0.015em] text-[#0F172A] dark:text-[#F1F5F9]">
              Spot vague phrasing before it becomes scope creep
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
              Select a common client phrase to inspect the risk and exact
              clarification question.
            </p>
          </div>

          <div className="space-y-4">
            <div
              role="group"
              aria-label="Select vague client phrase"
              className="grid grid-cols-2 gap-2"
            >
              {VAGUE_RULES.map((rule) => {
                const selected = rule.id === activeVagueId;
                return (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => setActiveVagueId(rule.id)}
                    aria-pressed={selected}
                    className={`rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                      selected
                        ? 'border-[#2563EB] dark:border-[#60A5FA] bg-white dark:bg-[#111C31] text-[#1D4ED8] dark:text-[#60A5FA]'
                        : 'border-[#E2E8F0] dark:border-[#1E293B] bg-white/70 dark:bg-[#111C31]/60 text-[#334155] dark:text-[#CBD5E1] hover:border-[#94A3B8] dark:hover:border-[#334155]'
                    }`}
                  >
                    <span className="block truncate">{rule.phrase}</span>
                  </button>
                );
              })}
            </div>

            <div
              data-testid="bento-vague-output"
              className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111C31] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#B45309] dark:text-amber-400">
                  {activeVague.phrase}
                </span>
                <span className="text-[#64748B] dark:text-[#94A3B8]">
                  {activeVague.category}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                {activeVague.risk}
              </p>
              <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-1">
                <p className="text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                  Auto-drafted follow-up
                </p>
                <p className="text-xs leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                  {activeVague.followUp}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div
          data-testid="bento-card-followup"
          className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-6 flex flex-col justify-between gap-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                03. Follow-Up Composer
              </p>
              <h3 className="text-lg font-semibold tracking-[-0.015em] text-[#0F172A] dark:text-[#F1F5F9]">
                Follow up on WhatsApp or email in one click
              </h3>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                Toggle which open gaps to include and switch channels to see the
                exact message format.
              </p>
            </div>

            <div
              role="group"
              aria-label="Preview follow-up channel"
              className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] p-0.5 self-start shrink-0"
            >
              <button
                type="button"
                onClick={() => setFollowUpChannel('whatsapp')}
                aria-pressed={followUpChannel === 'whatsapp'}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  followUpChannel === 'whatsapp'
                    ? 'bg-white dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <WhatsappLogo size={13} weight="regular" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => setFollowUpChannel('email')}
                aria-pressed={followUpChannel === 'email'}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  followUpChannel === 'email'
                    ? 'bg-white dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <EnvelopeSimple size={13} weight="regular" />
                <span>Email</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {FOLLOW_UP_OPTIONS.map((opt) => {
                const checked = selectedQuestionIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleQuestionId(opt.id)}
                    aria-pressed={checked}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-150 whitespace-nowrap active:scale-[0.98] ${
                      checked
                        ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1D4ED8] dark:text-[#60A5FA]'
                        : 'border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    <Check
                      size={12}
                      weight="bold"
                      className={checked ? 'opacity-100' : 'opacity-25'}
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111C31] overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white/80 dark:bg-[#0F172A]/80 text-xs">
                <span className="font-medium text-[#334155] dark:text-[#CBD5E1]">
                  {followUpChannel === 'whatsapp'
                    ? 'WhatsApp draft'
                    : 'Cobalt email draft'}
                  {' · '}
                  <span className="font-mono text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {activeQuestions.length} selected
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyPreview}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15 transition-colors whitespace-nowrap"
                >
                  {copiedPreview ? (
                    <>
                      <Check size={12} weight="bold" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} weight="regular" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre
                data-testid="bento-followup-preview"
                className="p-4 text-xs leading-relaxed text-[#334155] dark:text-[#CBD5E1] whitespace-pre-wrap font-sans min-h-[126px]"
              >
                {formattedPreview}
              </pre>
            </div>
          </div>
        </div>

        <div
          data-testid="bento-card-v2-sim"
          className="lg:col-span-12 rounded-2xl border border-[#1E293B] bg-[#0F172A] dark:bg-[#111C31] p-6 sm:p-7 text-white"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-5 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <p className="font-mono text-xs text-[#60A5FA] tabular-nums">
                  04. Draft 1 → Draft 2 Loop
                </p>
                <h3 className="text-xl font-semibold tracking-[-0.02em] text-white text-balance">
                  Test how client replies finalize the brief
                </h3>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  Click one or more reply styles below—even short codes like
                  &ldquo;1a, 2b&rdquo;—and watch open gaps lock into confirmed
                  scope.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <span>Simulate a client reply</span>
                  {activeReplyIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveReplyIds([])}
                      className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-white transition-colors"
                    >
                      <ArrowCounterClockwise size={12} weight="regular" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {REPLY_CHIPS.map((chip) => {
                    const active = activeReplyIds.includes(chip.id);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => toggleReplyChip(chip.id)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                          active
                            ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                            : 'border-white/15 bg-white/5 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                        }`}
                      >
                        <Check
                          size={12}
                          weight="bold"
                          className={active ? 'text-emerald-300' : 'opacity-30'}
                        />
                        <span>&ldquo;{chip.replyText}&rdquo;</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs text-[#94A3B8]">
                      {activeReplyIds.length === 0
                        ? 'Draft 1 · Waiting for reply'
                        : 'Draft 2 · Updated from client reply'}
                    </p>
                    <div
                      data-testid="bento-sim-settled"
                      className="font-mono text-lg font-semibold text-white tabular-nums"
                    >
                      {settledCount} / 10 settled
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      isReadyToQuote ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {isReadyToQuote
                      ? 'Ready to quote'
                      : 'Needs client answers'}
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#3B82F6] origin-left transition-transform duration-300 ease-out"
                    style={{
                      transform: `scaleX(${progressPercent / 100})`,
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {resolvedMap.length === 0 ? (
                    <div className="sm:col-span-2 rounded-lg border border-dashed border-white/15 px-3.5 py-3 text-xs text-[#94A3B8]">
                      No reply applied yet. Click any reply chip on the left to
                      watch gaps resolve into verified scope.
                    </div>
                  ) : (
                    resolvedMap.map((entry) => (
                      <div
                        key={entry.title}
                        className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-white">
                            {entry.title}
                          </span>
                          <span className="font-mono text-emerald-300">
                            &ldquo;{entry.quote}&rdquo;
                          </span>
                        </div>
                        <p className="text-xs text-emerald-100/90">
                          {entry.value}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-[#94A3B8]">
                  Try the complete workflow with a real client inquiry
                </span>
                <button
                  type="button"
                  onClick={() => onSelectSample(cafeSample)}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-[#0F172A] dark:text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <span>Open Cafe Website example</span>
                  <ArrowRight size={13} weight="bold" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

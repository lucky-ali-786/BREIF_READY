'use client';

import {
  ArrowRight,
  Blueprint,
  Check,
  CheckCircle,
  ClockCountdown,
  LockSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReplyLinkAnswer, ReplyLinkSession } from '@/lib/types';

type PageState =
  | { status: 'loading' }
  | { status: 'ready'; session: ReplyLinkSession }
  | { status: 'submitted'; session: ReplyLinkSession; justSubmitted: boolean }
  | { status: 'expired'; message: string }
  | { status: 'not_found'; message: string }
  | { status: 'error'; message: string };

export default function ClientReplyPage() {
  const params = useParams<{ code: string }>();
  const code = typeof params?.code === 'string' ? params.code : '';

  const [pageState, setPageState] = useState<PageState>({ status: 'loading' });
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, { key: string; label: string }>
  >({});
  const [notesByKey, setNotesByKey] = useState<Record<string, string>>({});
  const [extraNote, setExtraNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    if (!code) {
      setPageState({
        status: 'not_found',
        message: 'This reply link is missing a valid code.',
      });
      return;
    }

    setPageState({ status: 'loading' });
    try {
      const res = await fetch(`/api/reply-links/${encodeURIComponent(code)}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        ok?: boolean;
        session?: ReplyLinkSession;
        error?: string;
      };

      if (res.status === 410) {
        setPageState({
          status: 'expired',
          message:
            data.error ||
            'This reply link expired after 24 hours. Please ask your freelancer for a fresh link.',
        });
        return;
      }

      if (res.status === 404 || !res.ok || !data.session) {
        setPageState({
          status: 'not_found',
          message:
            data.error ||
            'We could not find an active clarification session for this link.',
        });
        return;
      }

      if (data.session.status === 'answered') {
        setPageState({
          status: 'submitted',
          session: data.session,
          justSubmitted: false,
        });
        return;
      }

      setPageState({ status: 'ready', session: data.session });
    } catch {
      setPageState({
        status: 'error',
        message:
          'Could not load this page right now. Check your connection and try again.',
      });
    }
  }, [code]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const answeredCount = useMemo(() => {
    if (pageState.status !== 'ready') return 0;
    return pageState.session.questions.filter((q) => {
      const picked = selectedOptions[q.decisionKey]?.key;
      const note = (notesByKey[q.decisionKey] || '').trim();
      return Boolean(picked || note);
    }).length;
  }, [pageState, selectedOptions, notesByKey]);

  const totalQuestions =
    pageState.status === 'ready' ? pageState.session.questions.length : 0;

  const progressPct =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const handleSelectOption = (
    decisionKey: string,
    optionKey: string,
    optionLabel: string
  ) => {
    setFormError(null);
    setSelectedOptions((prev) => {
      const current = prev[decisionKey];
      if (current && current.key === optionKey) {
        const next = { ...prev };
        delete next[decisionKey];
        return next;
      }
      return {
        ...prev,
        [decisionKey]: { key: optionKey, label: optionLabel },
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pageState.status !== 'ready' || submitting) return;
    setFormError(null);

    const answers: ReplyLinkAnswer[] = pageState.session.questions
      .map((q) => {
        const picked = selectedOptions[q.decisionKey];
        const note = (notesByKey[q.decisionKey] || '').trim();
        return {
          number: q.number,
          decisionKey: q.decisionKey,
          selectedOptionKey: picked?.key ?? '',
          selectedOptionLabel: picked?.label ?? '',
          note,
        };
      })
      .filter((a) => Boolean(a.selectedOptionKey || a.note));

    const trimmedExtra = extraNote.trim();

    if (answers.length === 0 && !trimmedExtra) {
      setFormError(
        'Tap at least one answer option or add a short note before submitting.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/reply-links/${encodeURIComponent(code)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers,
          extraNote: trimmedExtra,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        session?: ReplyLinkSession;
        error?: string;
      };

      if (res.status === 409 && data.session) {
        setPageState({
          status: 'submitted',
          session: data.session,
          justSubmitted: false,
        });
        return;
      }

      if (res.status === 410) {
        setPageState({
          status: 'expired',
          message:
            data.error || 'This link expired before your reply was saved.',
        });
        return;
      }

      if (!res.ok || !data.session) {
        setFormError(
          data.error ||
            'Could not send your answers right now. Please try again.'
        );
        return;
      }

      setPageState({
        status: 'submitted',
        session: data.session,
        justSubmitted: true,
      });
    } catch {
      setFormError(
        'Network error while sending your answers. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-[#0F172A] dark:text-[#F4F4F6] flex flex-col">
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] dark:border-[#23232C] bg-white/95 dark:bg-[#09090B]/92 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-[640px] items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shrink-0">
              <Blueprint size={15} weight="duotone" />
            </span>
            <span className="text-sm font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F4F4F6] truncate">
              BriefReady
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6] shrink-0">
            <LockSimple
              size={12}
              weight="duotone"
              className="text-[#1D4ED8] dark:text-[#60A5FA]"
            />
            <span>30s Reply Link</span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6 sm:py-8">
        {pageState.status === 'loading' && (
          <div
            data-testid="reply-link-loading"
            className="space-y-4 animate-pulse"
          >
            <div className="h-24 rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-5 space-y-3">
              <div className="h-4 w-40 rounded bg-[#E2E8F0] dark:bg-[#22222B]" />
              <div className="h-3 w-64 rounded bg-[#F1F5F9] dark:bg-[#22222B]" />
            </div>
            <div className="h-40 rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318]" />
            <div className="h-40 rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318]" />
          </div>
        )}

        {(pageState.status === 'not_found' ||
          pageState.status === 'expired' ||
          pageState.status === 'error') && (
          <div
            data-testid={`reply-link-${pageState.status}`}
            className="rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-6 sm:p-8 text-center space-y-4 shadow-[0_6px_24px_rgba(15,23,42,0.04)]"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFFBEB] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-400">
              {pageState.status === 'expired' ? (
                <ClockCountdown size={24} weight="duotone" />
              ) : (
                <WarningCircle size={24} weight="duotone" />
              )}
            </div>
            <div className="space-y-1.5">
              <h1 className="font-heading text-xl font-medium tracking-[-0.02em] leading-[1.12]">
                {pageState.status === 'expired'
                  ? 'Reply link expired'
                  : pageState.status === 'not_found'
                    ? 'Link not found'
                    : 'Unable to load questions'}
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#9A9AA6] leading-relaxed max-w-md mx-auto">
                {pageState.message}
              </p>
            </div>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              {pageState.status === 'error' ? (
                <button
                  type="button"
                  onClick={() => void loadSession()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
                >
                  Try again
                </button>
              ) : (
                <a
                  href="/"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#0E0E12] px-4 py-2 text-xs font-semibold text-[#334155] dark:text-[#E4E4EA] hover:border-[#2563EB] hover:text-[#1D4ED8]"
                >
                  Open BriefReady
                </a>
              )}
            </div>
          </div>
        )}

        {pageState.status === 'submitted' && (
          <div
            data-testid="reply-link-submitted"
            className="rounded-2xl border border-[#A7F3D0] dark:border-emerald-500/30 bg-white dark:bg-[#131318] p-6 sm:p-8 space-y-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-400 shrink-0">
                <CheckCircle size={22} weight="duotone" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="font-heading text-xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6]">
                  {pageState.justSubmitted
                    ? 'Answers sent — thank you'
                    : 'Already answered'}
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-[#9A9AA6] leading-relaxed">
                  {pageState.justSubmitted
                    ? `Your clarifications for ${pageState.session.projectTitle} are ready for your freelancer to apply to Draft 2.`
                    : `Clarifications for ${pageState.session.projectTitle} were already submitted on this link.`}
                </p>
              </div>
            </div>

            {pageState.session.answers.length > 0 && (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] px-4">
                {pageState.session.answers.map((ans) => {
                  const q = pageState.session.questions.find(
                    (item) => item.decisionKey === ans.decisionKey
                  );
                  return (
                    <div
                      key={`${ans.number}-${ans.decisionKey}`}
                      className="py-3 space-y-1"
                    >
                      <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                        {String(ans.number).padStart(2, '0')} ·{' '}
                        {q?.label || ans.decisionKey}
                      </p>
                      {ans.selectedOptionLabel && (
                        <p className="text-xs text-[#047857] dark:text-emerald-400 font-medium">
                          Option {ans.selectedOptionKey}:{' '}
                          {ans.selectedOptionLabel}
                        </p>
                      )}
                      {ans.note && (
                        <p className="text-xs text-[#475569] dark:text-[#D4D4DC] break-words">
                          Note: {ans.note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {pageState.session.extraNote && (
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] p-3.5 text-xs space-y-1">
                <p className="font-semibold text-[#334155] dark:text-[#D4D4DC]">
                  Additional note
                </p>
                <p className="text-[#475569] dark:text-[#9A9AA6] whitespace-pre-wrap break-words">
                  {pageState.session.extraNote}
                </p>
              </div>
            )}

            <p className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
              Ref [{pageState.session.threadRef}] · Link expires automatically
              after 24 hours.
            </p>
          </div>
        )}

        {pageState.status === 'ready' && (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-5 space-y-4 shadow-[0_6px_24px_rgba(15,23,42,0.04)]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                    Quick project check · [{pageState.session.threadRef}]
                  </span>
                  <span
                    data-testid="reply-progress-counter"
                    className="font-mono text-[11px] font-semibold text-[#475569] dark:text-[#D4D4DC] tabular-nums"
                  >
                    {answeredCount} of {totalQuestions} answered
                  </span>
                </div>
                <h1 className="font-heading text-2xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6] break-words">
                  {pageState.session.projectTitle}
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-[#9A9AA6] leading-relaxed">
                  Tap the options that fit best so we can lock down an accurate
                  quote and timeline.
                </p>
              </div>

              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#22222B]"
                role="progressbar"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-3.5">
              {pageState.session.questions.map((q) => {
                const picked = selectedOptions[q.decisionKey];
                const noteVal = notesByKey[q.decisionKey] || '';
                const isAnswered = Boolean(picked?.key || noteVal.trim());

                return (
                  <section
                    key={`${q.number}-${q.decisionKey}`}
                    data-testid={`reply-question-${q.number}`}
                    className={`rounded-2xl border bg-white dark:bg-[#131318] p-4 sm:p-5 space-y-3.5 transition-colors ${
                      isAnswered
                        ? 'border-[#BFDBFE] dark:border-blue-500/40'
                        : 'border-[#E2E8F0] dark:border-[#23232C]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#BFDBFE] dark:border-blue-500/40 bg-[#EFF6FF] dark:bg-blue-500/15 font-mono text-[11px] font-bold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                        {String(q.number).padStart(2, '0')}
                      </span>
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                          {q.label}
                        </p>
                        <p className="text-sm font-medium text-[#0F172A] dark:text-[#F4F4F6] leading-snug break-words">
                          {q.question}
                        </p>
                      </div>
                    </div>

                    {q.options.length > 0 && (
                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt) => {
                          const isSelected = picked?.key === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              data-testid={`reply-opt-${q.number}-${opt.key}`}
                              aria-pressed={isSelected}
                              onClick={() =>
                                handleSelectOption(
                                  q.decisionKey,
                                  opt.key,
                                  opt.label
                                )
                              }
                              className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-[13px] font-medium transition-all active:scale-[0.99] ${
                                isSelected
                                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-[0_2px_8px_rgba(29,78,216,0.22)]'
                                  : 'border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#0E0E12] text-[#0F172A] dark:text-[#E4E4EA] hover:border-[#2563EB] dark:hover:border-[#60A5FA]'
                              }`}
                            >
                              <span className="flex items-start gap-2.5 min-w-0">
                                <span
                                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold uppercase ${
                                    isSelected
                                      ? 'bg-white/20 text-white'
                                      : 'bg-white dark:bg-[#1A1A22] border border-[#CBD5E1] dark:border-[#2E2E3A] text-[#1D4ED8] dark:text-[#60A5FA]'
                                  }`}
                                >
                                  {opt.key}
                                </span>
                                <span className="leading-snug break-words">
                                  {opt.label}
                                </span>
                              </span>
                              {isSelected && (
                                <Check
                                  size={15}
                                  weight="bold"
                                  className="shrink-0 text-white"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor={`note-${q.decisionKey}`}
                        className="sr-only"
                      >
                        Optional note for {q.label}
                      </label>
                      <input
                        id={`note-${q.decisionKey}`}
                        type="text"
                        value={noteVal}
                        onChange={(e) => {
                          setFormError(null);
                          setNotesByKey((prev) => ({
                            ...prev,
                            [q.decisionKey]: e.target.value.slice(0, 300),
                          }));
                        }}
                        placeholder={
                          q.options.length > 0
                            ? 'Optional 1-line note (e.g. exact date, budget, or preference)...'
                            : 'Type your short answer here...'
                        }
                        className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#0E0E12] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F4F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6E6E7B] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#1A1A22] focus:outline-none"
                      />
                    </div>
                  </section>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="reply-extra-note"
                  className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]"
                >
                  Anything else to add?{' '}
                  <span className="font-normal text-[#64748B] dark:text-[#9A9AA6]">
                    (Optional)
                  </span>
                </label>
                <span className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6] tabular-nums">
                  {extraNote.length} / 600
                </span>
              </div>
              <textarea
                id="reply-extra-note"
                value={extraNote}
                onChange={(e) => {
                  setFormError(null);
                  setExtraNote(e.target.value.slice(0, 600));
                }}
                rows={3}
                placeholder="Share any reference links, fixed launch dates, or budget notes..."
                className="w-full resize-none rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#0E0E12] p-3 text-xs leading-relaxed text-[#0F172A] dark:text-[#F4F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6E6E7B] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#1A1A22] focus:outline-none"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-500/10 px-4 py-3 text-xs text-[#92400E] dark:text-amber-300"
              >
                {formError}
              </div>
            )}

            <div className="sticky bottom-3 z-10">
              <button
                type="submit"
                data-testid="submit-reply-link-btn"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(29,78,216,0.28)] disabled:opacity-50 active:scale-[0.99] transition-all"
              >
                <span>
                  {submitting
                    ? 'Sending your answers...'
                    : 'Send answers to freelancer'}
                </span>
                <ArrowRight size={15} weight="bold" />
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="border-t border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#09090B] py-4 text-center text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
        Powered by BriefReady · Ephemeral link expires automatically in 24 hours
      </footer>
    </div>
  );
}

'use client';

import {
  ArrowRight,
  ArrowsClockwise,
  CheckCircle,
  EnvelopeSimple,
  EnvelopeSimpleOpen,
  PaperPlaneTilt,
  PencilSimple,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_PRESETS } from '../data/samplePresets';
import { MAX_CLIENT_MESSAGE_CHARS } from '../lib/guardrails';
import { sanitizePastedPlainText } from '../lib/sanitize';
import type {
  ActiveEmailThread,
  DeliveryLogEntry,
  IncomingEmailReply,
  MediaSourceMeta,
  ProjectType,
  SourceChannel,
  VerifiedItem,
} from '../lib/types';

export interface IncomingWhatsAppReply {
  body: string;
  senderName?: string;
  timestamp: number;
  count: number;
}

interface ClientMessagePaneProps {
  rawMessage: string;
  replyV2Message: string;
  sourceChannel: SourceChannel;
  projectType: ProjectType;
  mediaSourceMeta?: MediaSourceMeta | null;
  items: VerifiedItem[];
  deliveryLog: DeliveryLogEntry[];
  activeHighlightId: string | null;
  loading: boolean;
  lastAnalyzedAt: string | null;
  version: 'v1' | 'v2';
  incomingWhatsAppReply?: IncomingWhatsAppReply | null;
  canCheckWhatsAppReply?: boolean;
  checkingWhatsAppReply?: boolean;
  onCheckWhatsAppReply?: () => void;
  onApplyIncomingReply?: () => void;
  onDismissIncomingReply?: () => void;
  activeEmailThread?: ActiveEmailThread | null;
  incomingEmailReply?: IncomingEmailReply | null;
  checkingEmailReply?: boolean;
  autoCheckEmail?: boolean;
  lastEmailCheckedAt?: number | null;
  onCheckEmailReply?: () => void;
  onToggleAutoCheckEmail?: () => void;
  onApplyIncomingEmailReply?: (editedText: string) => void;
  onDismissIncomingEmailReply?: () => void;
  onChangeRawMessage: (text: string) => void;
  onAnalyze: () => void;
  onHighlightClick: (itemId: string) => void;
  onSubmitV2Reply: (replyText: string) => void;
}

interface HighlightSegment {
  text: string;
  item?: VerifiedItem;
}

function buildHighlightedSegments(
  sourceText: string,
  items: VerifiedItem[],
  sourceFilter: 'initial' | 'reply_v2'
): HighlightSegment[] {
  const spans = items
    .filter(
      (item) =>
        item.source === sourceFilter &&
        item.startIndex !== null &&
        item.endIndex !== null &&
        item.startIndex >= 0 &&
        item.endIndex <= sourceText.length &&
        item.startIndex < item.endIndex
    )
    .sort((a, b) => {
      const startDiff = (a.startIndex ?? 0) - (b.startIndex ?? 0);
      if (startDiff !== 0) return startDiff;
      return (b.endIndex ?? 0) - (a.endIndex ?? 0);
    });

  const nonOverlapping: VerifiedItem[] = [];
  let lastEnd = 0;
  for (const span of spans) {
    if ((span.startIndex ?? 0) >= lastEnd) {
      nonOverlapping.push(span);
      lastEnd = span.endIndex ?? lastEnd;
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const span of nonOverlapping) {
    const start = span.startIndex!;
    const end = span.endIndex!;
    if (start > cursor) {
      segments.push({ text: sourceText.slice(cursor, start) });
    }
    segments.push({
      text: sourceText.slice(start, end),
      item: span,
    });
    cursor = end;
  }

  if (cursor < sourceText.length) {
    segments.push({ text: sourceText.slice(cursor) });
  }

  return segments;
}

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatCheckedStatus(
  checkedAt: number | null | undefined,
  clientEmail: string
): string {
  if (!checkedAt) {
    return `Waiting for reply from ${clientEmail}`;
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - checkedAt) / 1000));
  if (diffSec < 45) {
    return 'Checked just now';
  }
  return `Checked at ${formatShortTime(new Date(checkedAt).toISOString())}`;
}

export function ClientMessagePane({
  rawMessage,
  replyV2Message,
  sourceChannel,
  projectType,
  mediaSourceMeta,
  items,
  deliveryLog,
  activeHighlightId,
  loading,
  lastAnalyzedAt,
  version,
  incomingWhatsAppReply,
  canCheckWhatsAppReply,
  checkingWhatsAppReply,
  onCheckWhatsAppReply,
  onApplyIncomingReply,
  onDismissIncomingReply,
  activeEmailThread,
  incomingEmailReply,
  checkingEmailReply,
  autoCheckEmail,
  lastEmailCheckedAt,
  onCheckEmailReply,
  onToggleAutoCheckEmail,
  onApplyIncomingEmailReply,
  onDismissIncomingEmailReply,
  onChangeRawMessage,
  onAnalyze,
  onHighlightClick,
  onSubmitV2Reply,
}: ClientMessagePaneProps) {
  const [isEditingSource, setIsEditingSource] = useState(false);
  const [replyDraft, setReplyDraft] = useState(replyV2Message);
  const [emailReplyPreview, setEmailReplyPreview] = useState(
    incomingEmailReply?.cleanText ?? ''
  );
  const [pulsingId, setPulsingId] = useState<string | null>(null);
  const spanRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setIsEditingSource(false);
  }, [lastAnalyzedAt]);

  useEffect(() => {
    setReplyDraft(replyV2Message);
  }, [replyV2Message]);

  useEffect(() => {
    setEmailReplyPreview(incomingEmailReply?.cleanText ?? '');
  }, [incomingEmailReply?.messageId, incomingEmailReply?.cleanText]);

  useEffect(() => {
    if (!activeHighlightId) return;
    const node = spanRefs.current[activeHighlightId];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setPulsingId(activeHighlightId);
    const timer = window.setTimeout(() => {
      setPulsingId((curr) => (curr === activeHighlightId ? null : curr));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [activeHighlightId]);

  const initialSegments = useMemo(
    () => buildHighlightedSegments(rawMessage, items, 'initial'),
    [rawMessage, items]
  );
  const replySegments = useMemo(
    () => buildHighlightedSegments(replyV2Message, items, 'reply_v2'),
    [replyV2Message, items]
  );

  const matchingPreset = SAMPLE_PRESETS.find((p) => p.projectType === projectType);

  const handlePasteSanitize = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData('text/html');
    if (html) {
      e.preventDefault();
      const plain = sanitizePastedPlainText(html);
      const target = e.currentTarget;
      const start = target.selectionStart ?? rawMessage.length;
      const end = target.selectionEnd ?? rawMessage.length;
      const next = (
        rawMessage.slice(0, start) +
        plain +
        rawMessage.slice(end)
      ).slice(0, MAX_CLIENT_MESSAGE_CHARS);
      onChangeRawMessage(next);
    }
  };

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = replyDraft.trim();
    if (!cleaned || loading) return;
    onSubmitV2Reply(cleaned);
  };

  return (
    <aside
      aria-label="Client conversation thread"
      className="flex h-full flex-col bg-[#F8FAFC] dark:bg-[#0E0E12] min-w-0 transition-colors"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#23232C] px-5 py-3.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {sourceChannel === 'email' ? (
            <EnvelopeSimple
              size={15}
              weight="regular"
              className="text-[#475569] dark:text-[#9A9AA6] shrink-0"
            />
          ) : (
            <WhatsappLogo
              size={15}
              weight="regular"
              className="text-[#475569] dark:text-[#9A9AA6] shrink-0"
            />
          )}
          <h2 className="font-sans text-[13px] font-semibold tracking-normal leading-snug text-[#0F172A] dark:text-[#F4F4F6] truncate">
            Client thread
          </h2>
          <span
            aria-hidden="true"
            className="text-[#CBD5E1] dark:text-[#3A3A48]"
          >
            ·
          </span>
          <span className="text-xs text-[#64748B] dark:text-[#9A9AA6] whitespace-nowrap">
            {sourceChannel === 'email' ? 'Email' : 'WhatsApp'}
          </span>
        </div>

        {!isEditingSource && (
          <button
            type="button"
            onClick={() => setIsEditingSource(true)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#475569] dark:text-[#9A9AA6] hover:bg-white dark:hover:bg-[#1A1A22] hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
          >
            <PencilSimple size={13} weight="regular" />
            <span>Edit</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 min-w-0">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
            <span className="font-medium text-[#334155] dark:text-[#D4D4DC]">
              Initial message
            </span>
            <span>Click any highlight to inspect</span>
          </div>

          {mediaSourceMeta && (
            <div className="rounded-lg border border-[#DBEAFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/10 px-2.5 py-1.5 font-mono text-[10px] text-[#1D4ED8] dark:text-[#60A5FA] truncate">
              Source:{' '}
              {mediaSourceMeta.kind === 'voice'
                ? 'Voice Note'
                : 'Chat Screenshot'}{' '}
              · {mediaSourceMeta.detectedLanguage}
            </div>
          )}

          {isEditingSource ? (
            <div className="space-y-3 rounded-xl border border-[#CBD5E1] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] p-3.5">
              <label htmlFor="client-message-input" className="sr-only">
                Edit client message
              </label>
              <textarea
                id="client-message-input"
                value={rawMessage}
                onChange={(e) =>
                  onChangeRawMessage(
                    e.target.value.slice(0, MAX_CLIENT_MESSAGE_CHARS)
                  )
                }
                onPaste={handlePasteSanitize}
                rows={6}
                placeholder="Paste the client's message here..."
                className="w-full resize-y bg-transparent text-[13px] leading-relaxed text-[#0F172A] dark:text-[#F4F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6E6E7B] focus:outline-none focus-visible:shadow-none break-words"
              />

              <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] dark:border-[#23232C] pt-2.5">
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    rawMessage.length >= 4500
                      ? 'text-[#B45309] dark:text-amber-400 font-semibold'
                      : 'text-[#64748B] dark:text-[#9A9AA6]'
                  }`}
                >
                  {rawMessage.length.toLocaleString()} / 5,000
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsEditingSource(false)}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onAnalyze}
                    disabled={!rawMessage.trim() || loading}
                    className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 active:scale-[0.98]"
                  >
                    <span>{loading ? 'Updating...' : 'Re-analyze'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div
                data-testid="pinned-client-message"
                className="rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-4 text-[13.5px] leading-7 text-[#0F172A] dark:text-[#E4E4EA] whitespace-pre-wrap break-words"
              >
                {initialSegments.map((seg, idx) => {
                  if (!seg.item) {
                    return <span key={`init-txt-${idx}`}>{seg.text}</span>;
                  }
                  const isSelected = activeHighlightId === seg.item.id;
                  const isPulsing = pulsingId === seg.item.id;
                  const isConfirmed =
                    seg.item.status === 'confirmed' ||
                    seg.item.status === 'confirmed_by_you';

                  const colorClasses = isSelected
                    ? 'bg-[#DBEAFE] dark:bg-blue-500/25 text-[#0F172A] dark:text-blue-100 border-b-2 border-[#2563EB] dark:border-blue-400'
                    : isConfirmed
                      ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25'
                      : 'bg-[#FFFBEB] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-300 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25';

                  return (
                    <button
                      key={`init-hl-${seg.item.id}-${idx}`}
                      ref={(el) => {
                        spanRefs.current[seg.item!.id] = el;
                      }}
                      type="button"
                      onClick={() => onHighlightClick(seg.item!.id)}
                      title={seg.item.decisionTitle}
                      className={`inline rounded px-1 py-0 text-left font-normal transition-colors break-words ${colorClasses} ${
                        isPulsing ? 'animate-quote-pulse' : ''
                      }`}
                    >
                      {seg.text}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-4 text-[11px] text-[#64748B] dark:text-[#9A9AA6] px-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-xs bg-[#059669] dark:bg-emerald-400" />
                  <span>Confirmed</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-xs bg-[#D97706] dark:bg-amber-400" />
                  <span>Needs clarity</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-xs bg-[#2563EB] dark:bg-blue-400" />
                  <span>Selected</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {deliveryLog.length > 0 && (
          <div
            data-testid="delivery-log-list"
            className="space-y-2 border-t border-[#E2E8F0] dark:border-[#23232C] pt-4"
            aria-label="Follow-up history"
          >
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#9A9AA6]">
              Follow-ups shared
            </p>
            {deliveryLog.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] px-3 py-2 text-xs text-[#334155] dark:text-[#D4D4DC]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {entry.method === 'reply_received' ? (
                    <EnvelopeSimpleOpen
                      size={13}
                      weight="duotone"
                      className="text-[#047857] dark:text-emerald-400 shrink-0"
                    />
                  ) : (
                    <PaperPlaneTilt
                      size={13}
                      weight="regular"
                      className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                    />
                  )}
                  <span className="truncate">
                    {entry.method === 'reply_received' ? (
                      <>
                        <strong className="font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                          {entry.channel === 'reply_link'
                            ? 'Client answered via Reply Link'
                            : 'Client replied via Email'}
                        </strong>
                        {entry.recipient ? ` · ${entry.recipient}` : ''}
                      </>
                    ) : entry.channel === 'whatsapp' &&
                      entry.method === 'fallback_link' ? (
                      <>
                        <strong className="font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                          Draft opened in WhatsApp
                        </strong>
                        {` · ${entry.questionCount} ${
                          entry.questionCount === 1 ? 'question' : 'questions'
                        }`}
                      </>
                    ) : (
                      <>
                        {entry.method === 'clipboard'
                          ? 'Copied for'
                          : 'Clarification sent via'}{' '}
                        <strong className="font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                          {entry.channel === 'email' ? 'Email' : 'WhatsApp'}
                        </strong>
                        {entry.channel === 'email' &&
                        entry.method === 'api' &&
                        entry.recipient
                          ? ` to ${entry.recipient}`
                          : ` · ${entry.questionCount} ${
                              entry.questionCount === 1
                                ? 'question'
                                : 'questions'
                            }`}
                      </>
                    )}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6] tabular-nums shrink-0">
                  {formatShortTime(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeEmailThread && onCheckEmailReply && (
          <div
            data-testid="email-reply-sync-bar"
            className="rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] px-3 py-2.5 space-y-2 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                data-testid="check-email-reply-btn"
                onClick={onCheckEmailReply}
                disabled={checkingEmailReply || loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#1A1A22] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                {checkingEmailReply ? (
                  <ArrowsClockwise
                    size={13}
                    weight="bold"
                    className="animate-spin text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                  />
                ) : (
                  <EnvelopeSimpleOpen
                    size={13}
                    weight="duotone"
                    className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                  />
                )}
                <span>
                  {checkingEmailReply ? 'Checking...' : 'Check Email Reply'}
                </span>
              </button>

              {onToggleAutoCheckEmail && (
                <button
                  type="button"
                  data-testid="auto-check-email-toggle"
                  aria-pressed={Boolean(autoCheckEmail)}
                  onClick={onToggleAutoCheckEmail}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    autoCheckEmail
                      ? 'border-[#BFDBFE] dark:border-blue-500/40 bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                      : 'border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#0E0E12] text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                  }`}
                >
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      autoCheckEmail
                        ? 'bg-[#2563EB] dark:bg-[#60A5FA]'
                        : 'bg-[#CBD5E1] dark:bg-[#3A3A48]'
                    }`}
                  />
                  <span>Auto-check (30s)</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] dark:text-[#9A9AA6] tabular-nums min-w-0">
              <span className="truncate">
                {formatCheckedStatus(
                  lastEmailCheckedAt,
                  activeEmailThread.clientEmail
                )}
              </span>
              <span className="shrink-0 text-[#475569] dark:text-[#D4D4DC]">
                [{activeEmailThread.threadRef}]
              </span>
            </div>
          </div>
        )}

        {replyV2Message && version === 'v2' && (
          <div className="space-y-2 border-t border-[#E2E8F0] dark:border-[#23232C] pt-4">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#047857] dark:text-emerald-400">
                <CheckCircle size={13} weight="duotone" />
                <span>Client reply</span>
              </span>
              <span className="text-[#047857] dark:text-emerald-400 font-medium">
                Draft 2
              </span>
            </div>
            <div
              data-testid="pinned-reply-v2"
              className="rounded-xl border border-[#A7F3D0] dark:border-emerald-500/30 bg-white dark:bg-[#131318] p-4 text-[13px] leading-6 text-[#0F172A] dark:text-[#E4E4EA] whitespace-pre-wrap break-words"
            >
              {replySegments.map((seg, idx) => {
                if (!seg.item) return <span key={`reply-txt-${idx}`}>{seg.text}</span>;
                const isSelected = activeHighlightId === seg.item.id;
                const isPulsing = pulsingId === seg.item.id;
                return (
                  <button
                    key={`reply-hl-${seg.item.id}-${idx}`}
                    ref={(el) => {
                      spanRefs.current[seg.item!.id] = el;
                    }}
                    type="button"
                    onClick={() => onHighlightClick(seg.item!.id)}
                    className={`inline rounded px-1 py-0 text-left transition-colors break-words ${
                      isSelected
                        ? 'bg-[#DBEAFE] dark:bg-blue-500/25 text-[#0F172A] dark:text-blue-100 border-b-2 border-[#2563EB] dark:border-blue-400'
                        : 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#047857] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25'
                    } ${isPulsing ? 'animate-quote-pulse' : ''}`}
                  >
                    {seg.text}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {incomingEmailReply && (
        <div
          data-testid="incoming-email-reply-banner"
          className="border-t border-[#BFDBFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/15 px-4 py-3 space-y-2.5 shrink-0 t-panel-switch min-w-0"
        >
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] min-w-0">
              <EnvelopeSimpleOpen
                size={14}
                weight="duotone"
                className="shrink-0"
              />
              <span className="truncate">
                Email reply received from {incomingEmailReply.from}
              </span>
            </div>
            {onDismissIncomingEmailReply && (
              <button
                type="button"
                onClick={onDismissIncomingEmailReply}
                aria-label="Dismiss incoming email reply"
                className="rounded p-0.5 text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-white shrink-0"
              >
                <X size={13} weight="regular" />
              </button>
            )}
          </div>

          <label htmlFor="incoming-email-reply-textarea" className="sr-only">
            Edit cleaned email reply before applying to Brief v2
          </label>
          <textarea
            id="incoming-email-reply-textarea"
            data-testid="incoming-email-reply-preview"
            value={emailReplyPreview}
            onChange={(e) =>
              setEmailReplyPreview(
                e.target.value.slice(0, MAX_CLIENT_MESSAGE_CHARS)
              )
            }
            rows={3}
            className="w-full min-w-0 rounded-lg border border-[#BFDBFE] dark:border-blue-500/30 bg-white dark:bg-[#0E0E12] p-2.5 text-xs leading-relaxed text-[#0F172A] dark:text-[#F4F4F6] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:outline-none resize-y break-words"
          />

          <div className="flex flex-wrap items-center justify-end gap-2">
            {onDismissIncomingEmailReply && (
              <button
                type="button"
                data-testid="dismiss-email-reply-btn"
                onClick={onDismissIncomingEmailReply}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-[#D4D4DC] hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                Dismiss
              </button>
            )}
            {onApplyIncomingEmailReply && (
              <button
                type="button"
                data-testid="apply-email-reply-btn"
                onClick={() =>
                  onApplyIncomingEmailReply(emailReplyPreview.trim())
                }
                disabled={loading || !emailReplyPreview.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 active:scale-[0.98] transition-colors whitespace-nowrap"
              >
                <span>Apply to Brief v2</span>
                <ArrowRight size={12} weight="bold" />
              </button>
            )}
          </div>
        </div>
      )}

      {incomingWhatsAppReply && (
        <div
          data-testid="live-whatsapp-reply-banner"
          className="border-t border-[#BFDBFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/15 px-4 py-3 space-y-2 shrink-0 t-panel-switch"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] min-w-0">
              <WhatsappLogo size={14} weight="duotone" className="shrink-0" />
              <span className="truncate">
                New reply from{' '}
                {incomingWhatsAppReply.senderName || 'client'} on WhatsApp
              </span>
            </div>
            {onDismissIncomingReply && (
              <button
                type="button"
                onClick={onDismissIncomingReply}
                aria-label="Dismiss incoming WhatsApp reply"
                className="rounded p-0.5 text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-white shrink-0"
              >
                <X size={13} weight="regular" />
              </button>
            )}
          </div>
          <p className="text-xs text-[#1E3A8A] dark:text-blue-100 line-clamp-2 break-words">
            &ldquo;{incomingWhatsAppReply.body}&rdquo;
          </p>
          {onApplyIncomingReply && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={onApplyIncomingReply}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 active:scale-[0.98] transition-colors whitespace-nowrap"
              >
                <span>Apply to Brief v2</span>
                <ArrowRight size={12} weight="bold" />
              </button>
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={handleReplySubmit}
        className="border-t border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#09090B] p-4 space-y-2.5 shrink-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="client-reply-v2-input"
            className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]"
          >
            Paste Client Reply (v2)
          </label>
          <div className="flex items-center gap-3">
            {canCheckWhatsAppReply && onCheckWhatsAppReply && (
              <button
                type="button"
                onClick={onCheckWhatsAppReply}
                disabled={checkingWhatsAppReply || loading}
                className="text-[11px] font-medium text-[#475569] dark:text-[#D4D4DC] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {checkingWhatsAppReply ? 'Checking...' : 'Check for Reply'}
              </button>
            )}
            {matchingPreset && (
              <button
                type="button"
                onClick={() => setReplyDraft(matchingPreset.sampleReplyV2)}
                className="text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:text-[#1E40AF] dark:hover:text-blue-300 transition-colors whitespace-nowrap"
              >
                Fill sample reply
              </button>
            )}
          </div>
        </div>

        <textarea
          id="client-reply-v2-input"
          value={replyDraft}
          onChange={(e) =>
            setReplyDraft(e.target.value.slice(0, MAX_CLIENT_MESSAGE_CHARS))
          }
          rows={3}
          placeholder="Paste the client's WhatsApp or email reply here to update open items to Brief v2..."
          className="w-full resize-none rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] p-2.5 text-xs leading-relaxed text-[#0F172A] dark:text-[#F4F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6E6E7B] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#1A1A22] focus:outline-none break-words"
        />

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={!replyDraft.trim() || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
          >
            <span>{loading ? 'Updating...' : 'Update brief'}</span>
            <ArrowRight size={13} weight="bold" />
          </button>
        </div>
      </form>
    </aside>
  );
}

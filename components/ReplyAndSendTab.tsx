'use client';

import {
  ArrowSquareOut,
  Check,
  Copy,
  EnvelopeSimple,
  Eye,
  PaperPlaneTilt,
  PencilSimple,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildWhatsAppLink,
  MAX_SAFE_WHATSAPP_URL_CHARS,
} from '../lib/whatsappLink';
import {
  formatEmailClarification,
  formatMarkdownBrief,
  formatWhatsAppQuestions,
  groupOpenQuestions,
} from '../lib/pipeline/briefFormatter';
import { buildSentQuestionsSnapshot } from '../lib/pipeline/optionReplyResolver';
import type {
  ActiveEmailThread,
  DeliveryLogEntry,
  ExtractedLocalContacts,
  ProjectType,
  SentQuestionItem,
  SourceChannel,
  UrgencyBucket,
  VerifiedItem,
} from '../lib/types';
import { EmailHtmlPreview } from './EmailHtmlPreview';

interface ReplyAndSendTabProps {
  projectType: ProjectType;
  sourceChannel: SourceChannel;
  version: 'v1' | 'v2';
  briefTitle: string;
  briefNotes: string;
  items: VerifiedItem[];
  extractedContacts: ExtractedLocalContacts;
  activeClientPhone: string;
  whatsAppCloudOptIn: boolean;
  channelStatus: {
    emailConfigured: boolean;
    whatsappConfigured: boolean;
  };
  onOpenWhatsAppModal: () => void;
  onChangeClientPhone: (phone: string) => void;
  onUpdateQuestion: (itemId: string, nextQuestion: string) => void;
  onLogDelivery: (entry: DeliveryLogEntry) => void;
  onEmailSent?: (thread: ActiveEmailThread) => void;
  onSyncSentQuestions?: (questions: SentQuestionItem[]) => void;
  onToast: (message: string, tone?: 'success' | 'info') => void;
}

type ReplyChannelTab = 'whatsapp' | 'email' | 'copy';

interface WhatsAppErrorState {
  message: string;
  code?: 'NOT_WHITELISTED' | 'WINDOW_CLOSED' | 'META_API_ERROR';
  canSendTemplate?: boolean;
  fallbackUrl?: string;
}

const BUCKET_ORDER: UrgencyBucket[] = [
  'blocks_quote',
  'blocks_start',
  'can_wait',
];

const BUCKET_META: Record<
  UrgencyBucket,
  { title: string; subtitle: string; accent: string }
> = {
  blocks_quote: {
    title: 'Blocks the quote',
    subtitle: 'Confirm these before sending your price or timeline.',
    accent: 'text-[#B45309] dark:text-amber-400',
  },
  blocks_start: {
    title: 'Blocks the start',
    subtitle: 'Confirm these before kickoff and design work begins.',
    accent: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  },
  can_wait: {
    title: 'Can wait',
    subtitle: 'Safe to settle during kickoff or proposal sign-off.',
    accent: 'text-[#64748B] dark:text-[#94A3B8]',
  },
};

export function ReplyAndSendTab({
  projectType,
  sourceChannel,
  version,
  briefTitle,
  briefNotes,
  items,
  extractedContacts,
  activeClientPhone,
  whatsAppCloudOptIn,
  channelStatus,
  onOpenWhatsAppModal,
  onChangeClientPhone,
  onUpdateQuestion,
  onLogDelivery,
  onEmailSent,
  onSyncSentQuestions,
  onToast,
}: ReplyAndSendTabProps) {
  const whatsAppCloudActive =
    whatsAppCloudOptIn && channelStatus.whatsappConfigured;
  const [activeChannel, setActiveChannel] = useState<ReplyChannelTab>(
    sourceChannel === 'email' ? 'email' : 'whatsapp'
  );
  const [copyMode, setCopyMode] = useState<'whatsapp' | 'markdown'>('whatsapp');
  const [previewEmailHtml, setPreviewEmailHtml] = useState(false);

  const grouped = useMemo(
    () => groupOpenQuestions(projectType, items),
    [projectType, items]
  );

  const allOpenItems = useMemo(
    () => [
      ...grouped.blocks_quote,
      ...grouped.blocks_start,
      ...grouped.can_wait,
    ],
    [grouped]
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(allOpenItems.map((i) => i.id))
  );

  const openIdsSignature = allOpenItems.map((i) => i.id).join('|');
  useEffect(() => {
    setSelectedIds(new Set(allOpenItems.map((i) => i.id)));
  }, [openIdsSignature]);

  const detectedPhone = extractedContacts.normalizedWhatsAppPhones[0] || '';
  const [whatsAppPhone, setWhatsAppPhone] = useState(
    activeClientPhone || detectedPhone
  );
  const [emailTo, setEmailTo] = useState(extractedContacts.emails[0] ?? '');
  const prevDetectedPhoneRef = useRef(detectedPhone);

  useEffect(() => {
    if (detectedPhone !== prevDetectedPhoneRef.current) {
      prevDetectedPhoneRef.current = detectedPhone;
      if (detectedPhone) {
        setWhatsAppPhone(detectedPhone);
      }
    }
  }, [detectedPhone]);

  useEffect(() => {
    if (extractedContacts.emails[0]) {
      setEmailTo(extractedContacts.emails[0]);
    }
  }, [extractedContacts.emails]);

  const currentSentQuestions = useMemo(
    () => buildSentQuestionsSnapshot(projectType, items, selectedIds),
    [projectType, items, selectedIds]
  );

  const sentQuestionsSigRef = useRef<string>('');
  useEffect(() => {
    if (
      version !== 'v1' ||
      !onSyncSentQuestions ||
      currentSentQuestions.length === 0
    ) {
      return;
    }
    const sig = JSON.stringify(currentSentQuestions);
    if (sig !== sentQuestionsSigRef.current) {
      sentQuestionsSigRef.current = sig;
      onSyncSentQuestions(currentSentQuestions);
    }
  }, [version, currentSentQuestions, onSyncSentQuestions]);

  const generatedWhatsApp = useMemo(
    () => formatWhatsAppQuestions(projectType, items, selectedIds),
    [projectType, items, selectedIds]
  );

  const generatedEmail = useMemo(
    () =>
      formatEmailClarification({
        briefTitle,
        projectType,
        items,
        selectedIds,
      }),
    [briefTitle, projectType, items, selectedIds]
  );

  const [whatsAppBody, setWhatsAppBody] = useState(generatedWhatsApp);
  const [emailSubject, setEmailSubject] = useState(generatedEmail.subject);
  const [emailBody, setEmailBody] = useState(generatedEmail.body);

  useEffect(() => {
    setWhatsAppBody(generatedWhatsApp);
  }, [generatedWhatsApp]);

  useEffect(() => {
    setEmailSubject(generatedEmail.subject);
    setEmailBody(generatedEmail.body);
  }, [generatedEmail.subject, generatedEmail.body]);

  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [sendingTemplate, setSendingTemplate] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [whatsAppError, setWhatsAppError] = useState<WhatsAppErrorState | null>(
    null
  );
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const [justCopied, setJustCopied] = useState(false);

  const waAbortRef = useRef<AbortController | null>(null);
  const emailAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      waAbortRef.current?.abort();
      emailAbortRef.current?.abort();
    };
  }, []);

  const toggleQuestion = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedCount = allOpenItems.filter((i) => selectedIds.has(i.id)).length;

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setJustCopied(true);
    onToast(label, 'success');
    setTimeout(() => setJustCopied(false), 1800);
  };

  const waLinkInfo = useMemo(
    () => buildWhatsAppLink(whatsAppPhone, whatsAppBody),
    [whatsAppPhone, whatsAppBody]
  );
  const normalizedPhone = waLinkInfo.normalizedPhone || '';
  const waMeHref = waLinkInfo.url;
  const mailtoHref = `mailto:${encodeURIComponent(
    emailTo.trim()
  )}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(
    emailBody
  )}`;

  const handleSendWhatsAppApi = async (mode: 'text' | 'template' = 'text') => {
    if (sendingWhatsApp || sendingTemplate) return;
    setWhatsAppError(null);

    if (!normalizedPhone) {
      setWhatsAppError({
        message:
          'Enter a valid client phone number with country code (10–15 digits, e.g. 919876543210).',
      });
      return;
    }

    onChangeClientPhone(normalizedPhone);
    waAbortRef.current?.abort();
    const controller = new AbortController();
    waAbortRef.current = controller;

    if (mode === 'template') {
      setSendingTemplate(true);
    } else {
      setSendingWhatsApp(true);
    }

    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalizedPhone,
          message: whatsAppBody,
          mode,
        }),
        signal: controller.signal,
      });

      const data = (await res.json()) as {
        ok?: boolean;
        sent?: boolean;
        code?: 'NOT_WHITELISTED' | 'WINDOW_CLOSED' | 'META_API_ERROR';
        canSendTemplate?: boolean;
        fallbackUrl?: string;
        error?: string;
      };

      if (res.ok && (data.ok || data.sent)) {
        onSyncSentQuestions?.(currentSentQuestions);
        onLogDelivery({
          id: `del-${Date.now().toString(36)}`,
          channel: 'whatsapp',
          method: 'api',
          recipient: normalizedPhone,
          questionCount: selectedCount,
          timestamp: new Date().toISOString(),
        });
        onToast(
          mode === 'template'
            ? `Starter WhatsApp template sent to +${normalizedPhone}`
            : `Clarification sent via WhatsApp to +${normalizedPhone}`,
          'success'
        );
      } else {
        setWhatsAppError({
          message:
            data.error ||
            'Direct WhatsApp send unavailable right now. Use Open in WhatsApp below.',
          code: data.code,
          canSendTemplate: Boolean(data.canSendTemplate),
          fallbackUrl: data.fallbackUrl || waMeHref,
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setWhatsAppError({
        message:
          'Could not reach WhatsApp API. Use Open in WhatsApp or Copy message below.',
        fallbackUrl: waMeHref,
      });
    } finally {
      setSendingWhatsApp(false);
      setSendingTemplate(false);
    }
  };

  const handleSendEmailApi = async () => {
    if (sendingEmail) return;
    setEmailFeedback(null);

    const trimmedTo = emailTo.trim();
    if (!trimmedTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedTo)) {
      setEmailFeedback('Enter a valid client email address before sending.');
      return;
    }
    if (emailSubject.trim().length < 3) {
      setEmailFeedback('Subject must be at least 3 characters.');
      return;
    }
    if (emailBody.trim().length < 10) {
      setEmailFeedback('Email message must be at least 10 characters.');
      return;
    }

    emailAbortRef.current?.abort();
    const controller = new AbortController();
    emailAbortRef.current = controller;

    setSendingEmail(true);
    try {
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: trimmedTo,
          subject: emailSubject.trim(),
          text: emailBody.trim(),
          projectTitle: briefTitle,
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sent?: boolean;
        configured?: boolean;
        messageId?: string;
        threadRef?: string;
        to?: string;
        subject?: string;
        sentAt?: string;
        error?: string;
      };

      if (res.ok && (data.ok || data.sent)) {
        onSyncSentQuestions?.(currentSentQuestions);
        const sentTimestamp = data.sentAt
          ? Date.parse(data.sentAt) || Date.now()
          : Date.now();
        onLogDelivery({
          id: `del-${Date.now().toString(36)}`,
          channel: 'email',
          method: 'api',
          recipient: data.to || trimmedTo,
          questionCount: selectedCount,
          timestamp: data.sentAt || new Date(sentTimestamp).toISOString(),
        });
        if (onEmailSent && data.threadRef) {
          onEmailSent({
            clientEmail: data.to || trimmedTo,
            threadRef: data.threadRef,
            originalMessageId: data.messageId,
            sentAt: sentTimestamp,
            appliedReplyIds: [],
          });
        }
        onToast(
          `Clarification sent via Email to ${data.to || trimmedTo}`,
          'success'
        );
      } else {
        setEmailFeedback(
          data.error ||
            'Direct email send is unavailable right now. Use Open in Mail App or Copy Email below.'
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setEmailFeedback(
        'Could not send email directly. Use Open in Mail App or Copy Email below.'
      );
    } finally {
      setSendingEmail(false);
    }
  };

  const markdownOutput = useMemo(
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

  return (
    <div className="space-y-8 min-w-0 t-panel-switch">
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F1F5F9]">
              Reply &amp; Send
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Send formatted clarifications via WhatsApp or Email, or copy them
              in one click.
            </p>
          </div>

          <span className="font-mono text-xs text-[#475569] dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
            {selectedCount} of {allOpenItems.length} selected
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="flex items-center gap-6">
            {(
              [
                { id: 'whatsapp', label: 'WhatsApp', icon: WhatsappLogo },
                { id: 'email', label: 'Email', icon: EnvelopeSimple },
                { id: 'copy', label: 'Copy text', icon: Copy },
              ] as const
            ).map((ch) => {
              const Icon = ch.icon;
              const active = activeChannel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setActiveChannel(ch.id);
                    setWhatsAppError(null);
                    setEmailFeedback(null);
                  }}
                  className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-semibold transition-colors whitespace-nowrap -mb-px ${
                    active
                      ? 'border-[#1D4ED8] dark:border-[#60A5FA] text-[#1D4ED8] dark:text-[#60A5FA]'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <Icon size={14} weight="regular" />
                  <span>{ch.label}</span>
                </button>
              );
            })}
          </div>

          {activeChannel === 'whatsapp' && (
            <button
              type="button"
              onClick={onOpenWhatsAppModal}
              data-testid="workspace-whatsapp-status"
              className="hidden sm:inline-flex items-center gap-1.5 mb-2 rounded-md border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] px-2 py-0.5 text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
            >
              <WhatsappLogo
                size={12}
                weight="duotone"
                className={
                  whatsAppCloudActive
                    ? 'text-[#059669] dark:text-emerald-400 shrink-0'
                    : 'text-[#1D4ED8] dark:text-[#60A5FA] shrink-0'
                }
              />
              <span>
                {whatsAppCloudActive
                  ? 'WhatsApp: Cloud API (Optional)'
                  : 'WhatsApp: Manual (Optional)'}
              </span>
            </button>
          )}
        </div>

        {activeChannel === 'whatsapp' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="wa-recipient-input"
                  className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                >
                  Client Phone Number{' '}
                  <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                    (Optional)
                  </span>
                </label>
                {normalizedPhone ? (
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    +{normalizedPhone}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Leave blank to pick contact in WhatsApp
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  id="wa-recipient-input"
                  type="tel"
                  value={whatsAppPhone}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setWhatsAppPhone(nextVal);
                    const nextInfo = buildWhatsAppLink(nextVal, '');
                    onChangeClientPhone(nextInfo.normalizedPhone || '');
                  }}
                  placeholder="+91 98765 43210 (optional)"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] px-3 py-2 pr-8 font-mono text-xs text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#162033] focus:outline-none"
                />
                {whatsAppPhone && (
                  <button
                    type="button"
                    onClick={() => {
                      setWhatsAppPhone('');
                      onChangeClientPhone('');
                    }}
                    aria-label="Clear client phone number"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white transition-colors"
                  >
                    <X size={13} weight="regular" />
                  </button>
                )}
              </div>
              {waLinkInfo.isInvalidPhone && (
                <p className="text-[11px] text-[#B45309] dark:text-amber-400">
                  Number looks incomplete — Open in WhatsApp will open the
                  contact picker instead.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="wa-body-input"
                  className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                >
                  Message draft
                </label>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    waLinkInfo.isTooLong
                      ? 'text-[#B45309] dark:text-amber-400 font-medium'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {whatsAppBody.length} / 2,000
                </span>
              </div>
              <textarea
                id="wa-body-input"
                value={whatsAppBody}
                onChange={(e) => setWhatsAppBody(e.target.value.slice(0, 2000))}
                rows={7}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] p-3.5 text-[13px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#162033] focus:outline-none resize-y break-words"
              />
              {waLinkInfo.isTooLong && (
                <p
                  data-testid="whatsapp-length-warning"
                  className="text-[11px] text-[#B45309] dark:text-amber-400"
                >
                  Over {MAX_SAFE_WHATSAPP_URL_CHARS.toLocaleString()} characters
                  — very long WhatsApp links may truncate on some devices. Trim
                  a question or use Copy for WhatsApp.
                </p>
              )}
            </div>

            {whatsAppCloudActive && whatsAppError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-500/10 px-3.5 py-3 space-y-2.5 text-xs"
              >
                <p className="text-[#92400E] dark:text-amber-300 leading-relaxed break-words">
                  {whatsAppError.message}
                </p>
                {whatsAppError.canSendTemplate && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSendWhatsAppApi('template')}
                      disabled={sendingTemplate}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 active:scale-[0.98] whitespace-nowrap"
                    >
                      <PaperPlaneTilt size={13} weight="regular" />
                      <span>
                        {sendingTemplate ? 'Sending...' : 'Send Starter Ping'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={waMeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="open-in-whatsapp-btn"
                  onClick={() => {
                    onSyncSentQuestions?.(currentSentQuestions);
                    onLogDelivery({
                      id: `del-${Date.now().toString(36)}`,
                      channel: 'whatsapp',
                      method: 'fallback_link',
                      recipient: normalizedPhone || 'WhatsApp',
                      questionCount: selectedCount,
                      timestamp: new Date().toISOString(),
                    });
                    onToast('Draft opened in WhatsApp', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
                >
                  <WhatsappLogo size={14} weight="duotone" />
                  <span>Open in WhatsApp</span>
                  <ArrowSquareOut size={13} weight="regular" />
                </a>

                <button
                  type="button"
                  data-testid="copy-for-whatsapp-btn"
                  onClick={() => {
                    onSyncSentQuestions?.(currentSentQuestions);
                    void copyToClipboard(whatsAppBody, 'Copied for WhatsApp');
                    onLogDelivery({
                      id: `del-${Date.now().toString(36)}`,
                      channel: 'whatsapp',
                      method: 'clipboard',
                      recipient: normalizedPhone || 'Clipboard',
                      questionCount: selectedCount,
                      timestamp: new Date().toISOString(),
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#111C31] px-3.5 py-2 text-xs font-medium text-[#334155] dark:text-[#E2E8F0] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] active:scale-[0.98] transition-colors whitespace-nowrap"
                >
                  {justCopied ? (
                    <Check
                      size={14}
                      weight="bold"
                      className="text-[#047857] dark:text-emerald-400"
                    />
                  ) : (
                    <Copy size={14} weight="regular" />
                  )}
                  <span>Copy for WhatsApp</span>
                </button>
              </div>

              {whatsAppCloudActive && (
                <button
                  type="button"
                  data-testid="send-via-cloud-api-btn"
                  onClick={() => void handleSendWhatsAppApi('text')}
                  disabled={
                    sendingWhatsApp || sendingTemplate || !whatsAppBody.trim()
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#162033] px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-[#E2E8F0] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] disabled:opacity-40 active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
                >
                  <PaperPlaneTilt size={14} weight="regular" />
                  <span>
                    {sendingWhatsApp ? 'Sending...' : 'Send via Cloud API'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {activeChannel === 'email' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="email-to-input"
                  className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                >
                  To (Client Email)
                </label>
                <input
                  id="email-to-input"
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#162033] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="email-subject-input"
                  className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                >
                  Subject
                </label>
                <input
                  id="email-subject-input"
                  type="text"
                  value={emailSubject}
                  onChange={(e) =>
                    setEmailSubject(e.target.value.slice(0, 160))
                  }
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#162033] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="email-body-input"
                  className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                >
                  {previewEmailHtml ? 'Formatted HTML email' : 'Email body'}
                </label>

                <button
                  type="button"
                  onClick={() => setPreviewEmailHtml((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    previewEmailHtml
                      ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#162033] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  {previewEmailHtml ? (
                    <>
                      <PencilSimple size={12} weight="regular" />
                      <span>Edit text</span>
                    </>
                  ) : (
                    <>
                      <Eye size={12} weight="regular" />
                      <span>Preview HTML</span>
                    </>
                  )}
                </button>
              </div>

              {previewEmailHtml ? (
                <EmailHtmlPreview
                  to={emailTo}
                  subject={emailSubject}
                  body={emailBody}
                  projectTitle={briefTitle}
                />
              ) : (
                <textarea
                  id="email-body-input"
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value.slice(0, 5000))}
                  rows={7}
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] p-3.5 text-[13px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#162033] focus:outline-none resize-y break-words"
                />
              )}
            </div>

            {!channelStatus.emailConfigured && !emailFeedback && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Direct email sending isn&apos;t connected yet. Use Open in Mail
                App or Copy Email below.
              </p>
            )}

            {emailFeedback && (
              <p
                role="alert"
                className="text-xs text-[#B45309] dark:text-amber-400 break-words"
              >
                {emailFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onSyncSentQuestions?.(currentSentQuestions);
                  void copyToClipboard(
                    `Subject: ${emailSubject}\n\n${emailBody}`,
                    'Email copied to clipboard'
                  );
                  onLogDelivery({
                    id: `del-${Date.now().toString(36)}`,
                    channel: 'email',
                    method: 'clipboard',
                    recipient: emailTo.trim() || 'Clipboard',
                    questionCount: selectedCount,
                    timestamp: new Date().toISOString(),
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] px-3 py-2 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:border-[#CBD5E1] dark:hover:border-[#475569] hover:text-[#0F172A] dark:hover:text-white active:scale-[0.98] whitespace-nowrap"
              >
                <Copy size={14} weight="regular" />
                <span>Copy Email</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={mailtoHref}
                  onClick={() => {
                    onSyncSentQuestions?.(currentSentQuestions);
                    onLogDelivery({
                      id: `del-${Date.now().toString(36)}`,
                      channel: 'email',
                      method: 'fallback_link',
                      recipient: emailTo.trim() || 'Mail App',
                      questionCount: selectedCount,
                      timestamp: new Date().toISOString(),
                    });
                    onToast('Opened draft in Mail App', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#111C31] px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB] dark:hover:border-[#60A5FA] active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
                >
                  <EnvelopeSimple size={14} weight="duotone" />
                  <span>Open in Mail App</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleSendEmailApi()}
                  disabled={sendingEmail || !emailBody.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
                >
                  <PaperPlaneTilt size={14} weight="regular" />
                  <span>{sendingEmail ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeChannel === 'copy' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] p-0.5">
                <button
                  type="button"
                  onClick={() => setCopyMode('whatsapp')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    copyMode === 'whatsapp'
                      ? 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Follow-up questions
                </button>
                <button
                  type="button"
                  onClick={() => setCopyMode('markdown')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    copyMode === 'markdown'
                      ? 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Markdown brief
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (copyMode === 'whatsapp') {
                    onSyncSentQuestions?.(currentSentQuestions);
                  }
                  void copyToClipboard(
                    copyMode === 'whatsapp' ? whatsAppBody : markdownOutput,
                    copyMode === 'whatsapp'
                      ? 'Follow-up questions copied'
                      : 'Markdown brief copied'
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-1.5 text-xs font-semibold text-white active:scale-[0.98]"
              >
                {justCopied ? (
                  <Check size={14} weight="bold" />
                ) : (
                  <Copy size={14} weight="regular" />
                )}
                <span>{justCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <pre
              data-testid="questions-copy-preview"
              className="max-h-[240px] overflow-y-auto rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] p-4 text-[13px] leading-relaxed text-[#0F172A] dark:text-[#E2E8F0] whitespace-pre-wrap break-words font-sans"
            >
              {copyMode === 'whatsapp' ? whatsAppBody : markdownOutput}
            </pre>
          </div>
        )}
      </div>

      {allOpenItems.length === 0 ? (
        <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] pt-8 text-center space-y-1">
          <p className="text-sm font-semibold text-[#047857] dark:text-emerald-400">
            All key questions are settled
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Your brief is ready to review and export.
          </p>
        </div>
      ) : (
        <div className="space-y-6 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-6">
          {BUCKET_ORDER.map((bucket) => {
            const bucketItems = grouped[bucket];
            if (bucketItems.length === 0) return null;
            const meta = BUCKET_META[bucket];

            return (
              <section
                key={bucket}
                aria-label={meta.title}
                className="space-y-3 min-w-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className={`text-xs font-semibold ${meta.accent}`}>
                      {meta.title}
                    </h3>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {meta.subtitle}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {bucketItems.length} open
                  </span>
                </div>

                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] border-t border-b border-[#E2E8F0] dark:border-[#1E293B]">
                  {bucketItems.map((item) => {
                    const checked = selectedIds.has(item.id);
                    return (
                      <div key={item.id} className="py-3.5 space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <label className="inline-flex items-center gap-2.5 font-medium text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleQuestion(item.id)}
                              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-[#1D4ED8] focus:ring-[#2563EB]"
                            />
                            <span>{item.decisionTitle}</span>
                          </label>
                          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {item.status === 'unclear' && item.exactQuote
                              ? `From “${item.exactQuote}”`
                              : 'Not mentioned yet'}
                          </span>
                        </div>
                        <label htmlFor={`q-input-${item.id}`} className="sr-only">
                          Edit question for {item.decisionTitle}
                        </label>
                        <textarea
                          id={`q-input-${item.id}`}
                          value={item.followUpQuestion}
                          onChange={(e) =>
                            onUpdateQuestion(item.id, e.target.value)
                          }
                          rows={2}
                          className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111C31] px-3 py-2 text-xs leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:bg-white dark:focus:bg-[#162033] focus:outline-none resize-y break-words"
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

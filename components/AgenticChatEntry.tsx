'use client';

import {
  ArrowRight,
  ArrowUpRight,
  EnvelopeSimple,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { useMemo } from 'react';
import { SAMPLE_PRESETS, type SamplePreset } from '../data/samplePresets';
import { MAX_CLIENT_MESSAGE_CHARS } from '../lib/guardrails';
import { sanitizePastedPlainText } from '../lib/sanitize';
import type { ProjectType, SourceChannel } from '../lib/types';
import {
  combineParsedWhatsAppMessages,
  parseWhatsAppExport,
} from '../lib/whatsappParser';
import { ChatboxWireframeReveal } from './ChatboxWireframeReveal';
import { InteractiveBentoGrid } from './InteractiveBentoGrid';
import { WhatsAppImportBar } from './WhatsAppImportBar';

interface AgenticChatEntryProps {
  draftMessage: string;
  sourceChannel: SourceChannel;
  selectedProjectType: 'auto' | ProjectType;
  loading: boolean;
  whatsAppCloudActive: boolean;
  onOpenWhatsAppModal: () => void;
  onChangeDraft: (text: string) => void;
  onChangeChannel: (channel: SourceChannel) => void;
  onChangeProjectType: (type: 'auto' | ProjectType) => void;
  onSubmit: () => void;
  onSelectSample: (preset: SamplePreset) => void;
  onToast?: (text: string, tone?: 'success' | 'info') => void;
}

export function AgenticChatEntry({
  draftMessage,
  sourceChannel,
  selectedProjectType,
  loading,
  whatsAppCloudActive,
  onOpenWhatsAppModal,
  onChangeDraft,
  onChangeChannel,
  onChangeProjectType,
  onSubmit,
  onSelectSample,
  onToast,
}: AgenticChatEntryProps) {
  const pastedExportPreview = useMemo(() => {
    if (!draftMessage || draftMessage.length < 24) return null;
    const parsed = parseWhatsAppExport(draftMessage);
    if (!parsed.isStructuredExport || parsed.messages.length === 0) return null;
    return parsed;
  }, [draftMessage]);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData('text/html');
    if (html) {
      e.preventDefault();
      const plain = sanitizePastedPlainText(html);
      const target = e.currentTarget;
      const start = target.selectionStart ?? draftMessage.length;
      const end = target.selectionEnd ?? draftMessage.length;
      const next = (
        draftMessage.slice(0, start) +
        plain +
        draftMessage.slice(end)
      ).slice(0, MAX_CLIENT_MESSAGE_CHARS);
      onChangeDraft(next);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftMessage.trim() || loading) return;
    onSubmit();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (draftMessage.trim() && !loading) {
        onSubmit();
      }
    }
  };

  const cafeSample = SAMPLE_PRESETS[0];

  return (
    <div className="flex-1 bg-white dark:bg-[#0B1120] transition-colors">
      <section
        id="composer"
        aria-label="Start a new project brief"
        className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] tracking-[-0.01em]">
                  Client intake workspace for studios &amp; freelancers
                </p>
                <h1 className="text-[36px] sm:text-[44px] lg:text-[48px] font-bold tracking-[-0.03em] leading-[1.06] text-[#0F172A] dark:text-[#F1F5F9] text-balance">
                  Turn messy client chats into a clear brief.
                </h1>
                <p className="text-[15px] leading-[1.65] text-[#475569] dark:text-[#94A3B8] max-w-[46ch]">
                  Paste a WhatsApp message or email, or import a chat directly.
                  BriefReady separates what the client actually confirmed from
                  what still needs an answer, then drafts your follow-up
                  questions.
                </p>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Or load a real client message
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {SAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectSample(preset)}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E2E8F0] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] active:scale-[0.98] transition-all duration-150 whitespace-nowrap disabled:opacity-50"
                    >
                      <span>{preset.shortLabel}</span>
                      <ArrowUpRight size={12} weight="regular" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-2.5 min-w-0">
              <WhatsAppImportBar
                onImportMessages={(combinedText) => {
                  onChangeDraft(combinedText);
                  onChangeChannel('whatsapp');
                }}
                onToast={onToast}
              />

              <ChatboxWireframeReveal>
                <div
                  data-testid="home-chatbox-beam"
                  className="chatbox-beam-shell flex flex-1 flex-col"
                >
                  <form
                    onSubmit={handleFormSubmit}
                    className="flex flex-1 flex-col justify-between rounded-[16px] bg-white dark:bg-[#111C31] shadow-[0_12px_36px_rgba(15,23,42,0.06)] dark:shadow-[0_14px_38px_rgba(2,6,23,0.5)] transition-colors duration-150 overflow-hidden"
                  >
                  <div className="flex-1 p-5 sm:p-6 space-y-3">
                    <label htmlFor="front-agentic-composer" className="sr-only">
                      Paste client message
                    </label>
                    <textarea
                      id="front-agentic-composer"
                      data-wireframe-part="textarea"
                      value={draftMessage}
                      onChange={(e) =>
                        onChangeDraft(
                          e.target.value.slice(0, MAX_CLIENT_MESSAGE_CHARS)
                        )
                      }
                      onPaste={handlePaste}
                      onKeyDown={handleKeyDown}
                      rows={6}
                      placeholder="Paste a client's WhatsApp message, copied WhatsApp thread, or email here (English or Hinglish)..."
                      className="h-full min-h-[152px] w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:outline-none focus-visible:shadow-none break-words"
                    />

                  {pastedExportPreview && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DBEAFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/10 px-3 py-2 text-xs">
                      <span className="text-[#1E3A8A] dark:text-blue-200">
                        WhatsApp chat timestamps detected (
                        {pastedExportPreview.messages.length} messages
                        {pastedExportPreview.filteredSystemCount > 0
                          ? `, ${pastedExportPreview.filteredSystemCount} system lines`
                          : ''}
                        )
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {pastedExportPreview.suggestedClientSender && (
                          <button
                            type="button"
                            onClick={() => {
                              const cleaned = sanitizePastedPlainText(
                                combineParsedWhatsAppMessages(
                                  pastedExportPreview.messages,
                                  {
                                    mode: 'client_only',
                                    clientSender:
                                      pastedExportPreview.suggestedClientSender,
                                    maxChars: MAX_CLIENT_MESSAGE_CHARS,
                                  }
                                )
                              ).trim();
                              if (cleaned) {
                                onChangeDraft(cleaned);
                                onToast?.(
                                  `Kept messages from ${pastedExportPreview.suggestedClientSender}`,
                                  'success'
                                );
                              }
                            }}
                            className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                          >
                            Keep {pastedExportPreview.suggestedClientSender}{' '}
                            only
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const cleaned = sanitizePastedPlainText(
                              combineParsedWhatsAppMessages(
                                pastedExportPreview.messages,
                                {
                                  mode: 'all',
                                  maxChars: MAX_CLIENT_MESSAGE_CHARS,
                                }
                              )
                            ).trim();
                            if (cleaned) {
                              onChangeDraft(cleaned);
                              onToast?.(
                                'Cleaned WhatsApp timestamps and system lines',
                                'success'
                              );
                            }
                          }}
                          className="font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white whitespace-nowrap"
                        >
                          Clean all
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div
                  data-wireframe-part="divider"
                  className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A] px-4 sm:px-5 py-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        role="group"
                        aria-label="Message channel"
                        data-wireframe-part="channel"
                        className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#162033] p-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => onChangeChannel('whatsapp')}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] ${
                            sourceChannel === 'whatsapp'
                              ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                          }`}
                        >
                          <WhatsappLogo size={13} weight="regular" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeChannel('email')}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] ${
                            sourceChannel === 'email'
                              ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                          }`}
                        >
                          <EnvelopeSimple size={13} weight="regular" />
                          <span>Email</span>
                        </button>
                      </div>

                      <div
                        role="group"
                        aria-label="Project type"
                        data-wireframe-part="project-type"
                        className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#162033] p-0.5"
                      >
                        {(['auto', 'website', 'logo', 'app'] as const).map(
                          (type) => {
                            const active = selectedProjectType === type;
                            return (
                              <button
                                key={type}
                                type="button"
                                onClick={() => onChangeProjectType(type)}
                                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap active:scale-[0.98] ${
                                  active
                                    ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                                }`}
                              >
                                {type}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      data-wireframe-part="submit"
                      disabled={!draftMessage.trim() || loading}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 ml-auto"
                    >
                      <span>{loading ? 'Preparing...' : 'Build brief'}</span>
                      <ArrowRight size={14} weight="bold" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0]/70 dark:border-[#1E293B] pt-2 text-[11px]">
                    <button
                      type="button"
                      onClick={onOpenWhatsAppModal}
                      data-testid="whatsapp-status-pill"
                      data-wireframe-part="whatsapp-pill"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] px-2 py-0.5 font-medium text-[#475569] dark:text-[#CBD5E1] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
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

                    <span
                      data-wireframe-part="counter"
                      className="font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap"
                    >
                      {draftMessage.length.toLocaleString()} / 5,000
                    </span>
                  </div>
                </div>
                  </form>
                </div>
              </ChatboxWireframeReveal>
            </div>
          </div>
        </div>
      </section>

      <InteractiveBentoGrid
        cafeSample={cafeSample}
        loading={loading}
        onSelectSample={onSelectSample}
        onToast={onToast}
      />

      <section
        id="examples"
        aria-label="Sample client messages"
        className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-14 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#0F172A] dark:text-[#F1F5F9]">
              Explore sample inquiries
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Click any inquiry to inspect the extracted brief and follow-up
              questions
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0] dark:divide-[#1E293B] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111C31] overflow-hidden">
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectSample(preset)}
                disabled={loading}
                className="group p-5 text-left flex flex-col justify-between gap-4 hover:bg-[#F8FAFC] dark:hover:bg-[#162033] transition-colors disabled:opacity-50"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {preset.shortLabel}
                    </span>
                    <span className="text-[#64748B] dark:text-[#94A3B8] capitalize">
                      {preset.projectType}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8] line-clamp-3">
                    &ldquo;{preset.message}&rdquo;
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] group-hover:translate-x-0.5 transition-transform">
                  <span>Open in workspace</span>
                  <ArrowRight size={12} weight="bold" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B1120]">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            BriefReady
          </span>
          <span>Clear project briefs from everyday client conversations.</span>
        </div>
      </footer>
    </div>
  );
}

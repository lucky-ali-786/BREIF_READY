'use client';

import { Check, FileText, X } from '@phosphor-icons/react';
import { useRef, useState } from 'react';
import { MAX_CLIENT_MESSAGE_CHARS } from '../lib/guardrails';
import { sanitizePastedPlainText } from '../lib/sanitize';
import {
  combineParsedWhatsAppMessages,
  parseWhatsAppExport,
  type ParsedWhatsAppMessage,
} from '../lib/whatsappParser';

interface WhatsAppImportBarProps {
  onImportMessages: (combinedText: string) => void;
  onToast?: (text: string, tone?: 'success' | 'info') => void;
  compact?: boolean;
  disabled?: boolean;
}

const MAX_TXT_FILE_BYTES = 2 * 1024 * 1024;

export function WhatsAppImportBar({
  onImportMessages,
  onToast,
  compact = false,
  disabled = false,
}: WhatsAppImportBarProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsedMessages, setParsedMessages] = useState<ParsedWhatsAppMessage[]>(
    []
  );
  const [senders, setSenders] = useState<Array<{ name: string; count: number }>>(
    []
  );
  const [selectedClientSender, setSelectedClientSender] = useState<
    string | null
  >(null);
  const [filterMode, setFilterMode] = useState<'client_only' | 'all'>(
    'client_only'
  );
  const [filteredNoiseCount, setFilteredNoiseCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_TXT_FILE_BYTES) {
      setErrorMsg('Chat export file is too large (max 2 MB).');
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = parseWhatsAppExport(rawText);

      const sanitizedMessages: ParsedWhatsAppMessage[] = [];
      for (const msg of parsed.messages) {
        const cleanSender =
          sanitizePastedPlainText(msg.sender).trim() || 'Client';
        const cleanBody = sanitizePastedPlainText(msg.body).trim();
        if (!cleanBody) continue;
        sanitizedMessages.push({
          ...msg,
          sender: cleanSender,
          body: cleanBody,
        });
      }

      if (sanitizedMessages.length === 0) {
        setErrorMsg(
          'No readable chat messages found in that .txt file. Export from WhatsApp using "Without media".'
        );
        return;
      }

      const senderCounts = new Map<string, number>();
      for (const msg of sanitizedMessages) {
        senderCounts.set(msg.sender, (senderCounts.get(msg.sender) ?? 0) + 1);
      }
      const cleanSenders = Array.from(senderCounts.entries()).map(
        ([name, count]) => ({ name, count })
      );
      const suggestedSanitized = parsed.suggestedClientSender
        ? sanitizePastedPlainText(parsed.suggestedClientSender).trim()
        : null;
      const defaultSender =
        (suggestedSanitized && senderCounts.has(suggestedSanitized)
          ? suggestedSanitized
          : cleanSenders[0]?.name) ?? null;

      setParsedMessages(sanitizedMessages);
      setSenders(cleanSenders);
      setSelectedClientSender(defaultSender);
      setFilterMode(cleanSenders.length > 1 ? 'client_only' : 'all');
      setFilteredNoiseCount(parsed.filteredSystemCount);
    } catch {
      setErrorMsg(
        'Could not read that .txt file. Please try exporting again without media.'
      );
    }
  };

  const handleApplyImport = () => {
    const combined = combineParsedWhatsAppMessages(parsedMessages, {
      mode: filterMode,
      clientSender: selectedClientSender,
      maxChars: MAX_CLIENT_MESSAGE_CHARS,
    });
    const sanitizedCombined = sanitizePastedPlainText(combined)
      .trim()
      .slice(0, MAX_CLIENT_MESSAGE_CHARS);

    if (!sanitizedCombined) {
      setErrorMsg('No messages match the current sender filter.');
      return;
    }

    onImportMessages(sanitizedCombined);
    setParsedMessages([]);
    setSenders([]);
    setSelectedClientSender(null);
    onToast?.('Chat .txt messages loaded into composer', 'success');
  };

  const visiblePreviewMessages =
    filterMode === 'client_only' && selectedClientSender
      ? parsedMessages.filter((m) => m.sender === selectedClientSender)
      : parsedMessages;

  return (
    <div className={compact ? 'contents' : 'space-y-2.5 min-w-0'}>
      <div
        className={
          compact
            ? 'inline-flex shrink-0'
            : 'flex flex-wrap items-center justify-between gap-2'
        }
      >
        {!compact && (
          <span className="text-xs text-[#64748B] dark:text-[#9A9AA6]">
            Paste a client chat below, or import an exported thread
          </span>
        )}

        <div className="shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,text/plain"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
            aria-label="Upload WhatsApp .txt chat export"
          />

          <button
            type="button"
            data-testid="import-txt-btn"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2.5 py-1.5 text-xs font-medium text-[#334155] dark:text-[#D4D4DC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] disabled:opacity-50 active:scale-[0.98] transition-colors whitespace-nowrap"
          >
            <FileText size={13} weight="regular" />
            <span>{compact ? 'Import .txt' : 'Import WhatsApp .txt'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="text-xs text-[#B45309] dark:text-amber-400 break-words"
        >
          {errorMsg}
        </p>
      )}

      {parsedMessages.length > 0 && (
        <div
          data-testid="whatsapp-import-preview"
          className="rounded-xl border border-[#CBD5E1] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] p-4 space-y-3 min-w-0 t-panel-switch"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                Select client messages from .txt export
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
                {visiblePreviewMessages.length} of {parsedMessages.length}{' '}
                messages selected
                {filteredNoiseCount > 0
                  ? ` · ${filteredNoiseCount} system ${
                      filteredNoiseCount === 1 ? 'line' : 'lines'
                    } removed`
                  : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setParsedMessages([]);
                setSenders([]);
              }}
              aria-label="Close WhatsApp import preview"
              className="rounded-md p-1 text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]"
            >
              <X size={14} weight="regular" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#E2E8F0] dark:border-[#23232C] py-2.5">
            <div
              role="group"
              aria-label="Filter imported messages"
              className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#1A1A22] p-0.5"
            >
              <button
                type="button"
                onClick={() => setFilterMode('client_only')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  filterMode === 'client_only'
                    ? 'bg-white dark:bg-[#0E0E12] text-[#1D4ED8] dark:text-[#60A5FA] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                }`}
              >
                Client messages only
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  filterMode === 'all'
                    ? 'bg-white dark:bg-[#0E0E12] text-[#1D4ED8] dark:text-[#60A5FA] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                }`}
              >
                All messages
              </button>
            </div>

            {filterMode === 'client_only' && senders.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-[#64748B] dark:text-[#9A9AA6]">
                  Client:
                </span>
                {senders.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSelectedClientSender(s.name)}
                    className={`rounded-md border px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                      selectedClientSender === s.name
                        ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                        : 'border-[#E2E8F0] dark:border-[#2E2E3A] text-[#475569] dark:text-[#D4D4DC] hover:border-[#94A3B8]'
                    }`}
                  >
                    {s.name} ({s.count})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="max-h-40 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#23232C] text-xs">
            {visiblePreviewMessages.map((msg) => (
              <div key={msg.id} className="py-2 space-y-0.5 min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
                  <span className="font-semibold text-[#334155] dark:text-[#E4E4EA] truncate">
                    {msg.sender}
                  </span>
                  {msg.timestampText && (
                    <span className="font-mono tabular-nums shrink-0">
                      {msg.timestampText}
                    </span>
                  )}
                </div>
                <p className="text-[#0F172A] dark:text-[#F4F4F6] whitespace-pre-wrap break-words leading-relaxed">
                  {msg.body}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setParsedMessages([]);
                setSenders([]);
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplyImport}
              disabled={visiblePreviewMessages.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40 active:scale-[0.98] transition-colors whitespace-nowrap"
            >
              <Check size={13} weight="bold" />
              <span>Use selected messages</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

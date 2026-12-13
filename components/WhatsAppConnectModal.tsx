'use client';

import {
  CheckCircle,
  CloudCheck,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { useEffect, useState } from 'react';

interface WhatsAppConnectModalProps {
  open: boolean;
  cloudApiOptIn: boolean;
  onChangeCloudApiOptIn: (enabled: boolean) => void;
  onStatusLoaded?: (configured: boolean) => void;
  onClose: () => void;
}

type ModalTab = 'manual' | 'cloud';

export function WhatsAppConnectModal({
  open,
  cloudApiOptIn,
  onChangeCloudApiOptIn,
  onStatusLoaded,
  onClose,
}: WhatsAppConnectModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('manual');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    setActiveTab('manual');

    let cancelled = false;
    setCheckingStatus(true);
    fetch('/api/whatsapp/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (cancelled) return;
        const configured = Boolean(data?.configured);
        setServerConfigured(configured);
        onStatusLoaded?.(configured);
      })
      .catch(() => {
        if (!cancelled) {
          setServerConfigured(false);
          onStatusLoaded?.(false);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingStatus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, onStatusLoaded]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const canEnableCloud = serverConfigured === true;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 dark:bg-black/75 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wa-connect-modal-title"
        data-testid="whatsapp-connect-modal"
        className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] shadow-[0_20px_50px_rgba(15,23,42,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden t-panel-switch min-w-0"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#23232C] px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0">
              <WhatsappLogo size={17} weight="duotone" />
            </span>
            <div className="min-w-0">
              <h2
                id="wa-connect-modal-title"
                className="font-heading text-xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6] truncate"
              >
                Connect WhatsApp (Optional)
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
                Works completely manually by default — no API setup required.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp connection guide"
            className="rounded-lg p-1.5 text-[#64748B] dark:text-[#9A9AA6] hover:bg-[#F8FAFC] dark:hover:bg-[#1A1A22] hover:text-[#0F172A] dark:hover:text-white transition-colors shrink-0"
          >
            <X size={16} weight="regular" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="WhatsApp mode options"
          className="flex items-center gap-5 border-b border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#09090B]/70 px-5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'manual'}
            onClick={() => setActiveTab('manual')}
            className={`border-b-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap -mb-px ${
              activeTab === 'manual'
                ? 'border-[#1D4ED8] dark:border-[#60A5FA] text-[#1D4ED8] dark:text-[#60A5FA]'
                : 'border-transparent text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
            }`}
          >
            Manual Mode (Default)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cloud'}
            onClick={() => setActiveTab('cloud')}
            className={`border-b-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap -mb-px ${
              activeTab === 'cloud'
                ? 'border-[#1D4ED8] dark:border-[#60A5FA] text-[#1D4ED8] dark:text-[#60A5FA]'
                : 'border-transparent text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
            }`}
          >
            Cloud API Mode (Optional)
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {activeTab === 'manual' ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-[#047857] dark:text-emerald-400">
                <CheckCircle size={15} weight="duotone" className="shrink-0" />
                <span>Active by default — zero credentials or setup needed</span>
              </div>

              <ol className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] border-y border-[#E2E8F0] dark:border-[#23232C]">
                <li className="py-3.5 flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums pt-0.5 shrink-0">
                    01
                  </span>
                  <div className="space-y-0.5 text-xs min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      Import
                    </p>
                    <p className="text-[#475569] dark:text-[#9A9AA6] leading-relaxed">
                      Paste any WhatsApp message directly, or upload a chat{' '}
                      <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E4E4EA]">
                        .txt
                      </code>{' '}
                      export (WhatsApp → More → Export chat → Without media).
                    </p>
                  </div>
                </li>

                <li className="py-3.5 flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums pt-0.5 shrink-0">
                    02
                  </span>
                  <div className="space-y-0.5 text-xs min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      Reply
                    </p>
                    <p className="text-[#475569] dark:text-[#9A9AA6] leading-relaxed">
                      Select your ranked questions in{' '}
                      <strong className="font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                        Reply &amp; Send
                      </strong>{' '}
                      and click{' '}
                      <strong className="font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                        Open in WhatsApp
                      </strong>{' '}
                      to launch a pre-filled chat from your own number.
                    </p>
                  </div>
                </li>

                <li className="py-3.5 flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums pt-0.5 shrink-0">
                    03
                  </span>
                  <div className="space-y-0.5 text-xs min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      Upgrade to v2
                    </p>
                    <p className="text-[#475569] dark:text-[#9A9AA6] leading-relaxed">
                      Paste the client&apos;s reply into the bottom reply box to
                      lock newly confirmed items with exact quotes.
                    </p>
                  </div>
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] p-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <CloudCheck
                      size={15}
                      weight="duotone"
                      className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                    />
                    <label
                      htmlFor="wa-cloud-optin-toggle"
                      className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6] cursor-pointer"
                    >
                      Enable Meta Cloud API Send Button
                    </label>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#9A9AA6] leading-relaxed">
                    {checkingStatus
                      ? 'Checking server configuration...'
                      : canEnableCloud
                        ? 'WhatsApp Cloud API is ready. Adds a secondary Send via Cloud API button and manual Check for Reply control.'
                        : 'Not connected yet. Manual mode stays active by default.'}
                  </p>
                </div>

                <input
                  id="wa-cloud-optin-toggle"
                  type="checkbox"
                  checked={canEnableCloud && cloudApiOptIn}
                  disabled={!canEnableCloud || checkingStatus}
                  onChange={(e) => onChangeCloudApiOptIn(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-[#3A3A48] text-[#1D4ED8] focus:ring-[#2563EB] disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                />
              </div>

              {!canEnableCloud && !checkingStatus && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                    How to connect Meta Cloud API later (4 steps)
                  </p>
                  <ol className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] border-y border-[#E2E8F0] dark:border-[#23232C] text-xs text-[#475569] dark:text-[#9A9AA6]">
                    <li className="py-2.5 flex items-start gap-2.5">
                      <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums shrink-0 pt-0.5">
                        1.
                      </span>
                      <span className="leading-relaxed">
                        Create a Business app on{' '}
                        <strong className="font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                          Meta for Developers
                        </strong>{' '}
                        and add the WhatsApp product.
                      </span>
                    </li>
                    <li className="py-2.5 flex items-start gap-2.5">
                      <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums shrink-0 pt-0.5">
                        2.
                      </span>
                      <span className="leading-relaxed break-words">
                        Copy your{' '}
                        <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E4E4EA]">
                          WHATSAPP_PHONE_NUMBER_ID
                        </code>{' '}
                        and Access Token from WhatsApp → API Setup (or a System
                        User token in Business Settings).
                      </span>
                    </li>
                    <li className="py-2.5 flex items-start gap-2.5">
                      <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums shrink-0 pt-0.5">
                        3.
                      </span>
                      <span className="leading-relaxed break-words">
                        Add{' '}
                        <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E4E4EA]">
                          WHATSAPP_ACCESS_TOKEN
                        </code>
                        ,{' '}
                        <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E4E4EA]">
                          WHATSAPP_PHONE_NUMBER_ID
                        </code>
                        , and{' '}
                        <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E4E4EA]">
                          WHATSAPP_VERIFY_TOKEN
                        </code>{' '}
                        in your deployment settings.
                      </span>
                    </li>
                    <li className="py-2.5 flex items-start gap-2.5">
                      <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums shrink-0 pt-0.5">
                        4.
                      </span>
                      <span className="leading-relaxed break-words">
                        (Optional for webhooks) Set your Callback URL to{' '}
                        <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E4E4EA]">
                          &lt;your-domain&gt;/api/webhooks/whatsapp
                        </code>{' '}
                        and subscribe to{' '}
                        <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E4E4EA]">
                          messages
                        </code>
                        .
                      </span>
                    </li>
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#09090B]/70 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0F172A] dark:bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] dark:hover:bg-[#3B82F6] active:scale-[0.98] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

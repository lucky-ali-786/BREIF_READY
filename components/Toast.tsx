'use client';

import { CheckCircle, Info, X } from '@phosphor-icons/react';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'success' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 max-w-sm t-toast-enter"
    >
      <div className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F4F4F6] shadow-[0_8px_24px_rgba(15,23,42,0.08)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.65)]">
        {toast.tone === 'info' ? (
          <Info
            size={18}
            weight="fill"
            className="text-[#2563EB] dark:text-[#60A5FA] shrink-0"
          />
        ) : (
          <CheckCircle
            size={18}
            weight="fill"
            className="text-[#047857] dark:text-emerald-400 shrink-0"
          />
        )}
        <span className="text-xs font-medium leading-snug break-words">
          {toast.text}
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-1 rounded p-1 text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-white transition-colors shrink-0"
        >
          <X size={14} weight="regular" />
        </button>
      </div>
    </div>
  );
}

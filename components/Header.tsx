'use client';

import {
  ArrowCounterClockwise,
  Blueprint,
  Moon,
  Sun,
} from '@phosphor-icons/react';

interface HeaderProps {
  version: 'v1' | 'v2';
  hasSession: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onReset: () => void;
  onTryExample?: () => void;
}

export function Header({
  version,
  hasSession,
  theme,
  onToggleTheme,
  onReset,
  onTryExample,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-xs transition-colors">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white shrink-0">
            <Blueprint size={15} weight="duotone" />
          </span>
          <span className="text-[15px] font-bold tracking-[-0.025em] text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap">
            BriefReady
          </span>
        </div>

        {!hasSession ? (
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#475569] dark:text-[#94A3B8]"
          >
            <a
              href="#composer"
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              Start brief
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#examples"
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
            >
              Examples
            </a>
          </nav>
        ) : (
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
            <span>Workspace</span>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
              /
            </span>
            <span
              data-testid="brief-version-badge"
              className={`font-medium ${
                version === 'v2'
                  ? 'text-[#047857] dark:text-emerald-400'
                  : 'text-[#0F172A] dark:text-[#F1F5F9]'
              }`}
            >
              {version === 'v2' ? 'Draft 2 · Updated' : 'Draft 1'}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            title={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1] hover:border-[#CBD5E1] dark:hover:border-[#334155] hover:bg-[#F8FAFC] dark:hover:bg-[#162033] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] active:scale-[0.97] transition-all duration-150 shrink-0"
          >
            {theme === 'dark' ? (
              <Sun size={15} weight="duotone" className="text-amber-400" />
            ) : (
              <Moon size={15} weight="duotone" />
            )}
          </button>

          {hasSession ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E2E8F0] hover:border-[#CBD5E1] dark:hover:border-[#334155] hover:bg-[#F8FAFC] dark:hover:bg-[#162033] hover:text-[#0F172A] dark:hover:text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
            >
              <ArrowCounterClockwise size={13} weight="regular" />
              <span>New brief</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onTryExample}
              className="inline-flex items-center rounded-lg bg-[#0F172A] dark:bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E293B] dark:hover:bg-[#3B82F6] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
            >
              Try an example
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

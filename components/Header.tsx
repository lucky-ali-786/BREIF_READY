'use client';

import { ArrowCounterClockwise, Moon, Sun } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { BriefReadyLogo } from './BriefReadyLogo';

interface HeaderProps {
  version: 'v1' | 'v2';
  hasSession: boolean;
  theme: 'light' | 'dark';
  onSetTheme: (next: 'light' | 'dark') => void;
  onReset: () => void;
  onTryExample?: () => void;
}

export function Header({
  version,
  hasSession,
  theme,
  onSetTheme,
  onReset,
  onTryExample,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#E2E8F0] dark:border-[#23232C] bg-white/95 dark:bg-[#09090B]/92 backdrop-blur-xs transition-colors">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-6 sm:gap-8 px-4 sm:px-6">
        <BriefReadyLogo />

        {!hasSession ? (
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#475569] dark:text-[#9A9AA6]"
          >
            <a
              href="#composer"
              className="relative py-1 hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0 after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#2563EB] dark:after:bg-[#60A5FA] after:transition-transform after:duration-200 hover:after:scale-x-100"
            >
              Start brief
            </a>
            <a
              href="#live-preview"
              className="relative py-1 hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0 after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#2563EB] dark:after:bg-[#60A5FA] after:transition-transform after:duration-200 hover:after:scale-x-100"
            >
              Live preview
            </a>
            <a
              href="#how-it-works"
              className="relative py-1 hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0 after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#2563EB] dark:after:bg-[#60A5FA] after:transition-transform after:duration-200 hover:after:scale-x-100"
            >
              How it works
            </a>
            <a
              href="#testimonials"
              className="relative py-1 hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0 after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#2563EB] dark:after:bg-[#60A5FA] after:transition-transform after:duration-200 hover:after:scale-x-100"
            >
              Stories
            </a>
            <a
              href="#examples"
              className="relative py-1 hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0 after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#2563EB] dark:after:bg-[#60A5FA] after:transition-transform after:duration-200 hover:after:scale-x-100"
            >
              Examples
            </a>
          </nav>
        ) : (
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] dark:text-[#9A9AA6] whitespace-nowrap">
            <span>Workspace</span>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#3A3A48]">
              /
            </span>
            <span
              data-testid="brief-version-badge"
              className={`font-medium ${
                version === 'v2'
                  ? 'text-[#047857] dark:text-emerald-400'
                  : 'text-[#0F172A] dark:text-[#F4F4F6]'
              }`}
            >
              {version === 'v2' ? 'Draft 2 · Updated' : 'Draft 1'}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="header-theme-toggle"
            onClick={() => onSetTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            title={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#0E0E12] text-[#475569] dark:text-[#D4D4DC] hover:border-[#CBD5E1] dark:hover:border-[#3A3A48] hover:bg-[#F8FAFC] dark:hover:bg-[#1A1A22] hover:text-[#0F172A] dark:hover:text-[#F4F4F6] active:scale-[0.95] transition-all duration-150 shrink-0 cursor-pointer"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ opacity: 0, rotate: -40, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 40, scale: 0.7 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="inline-flex items-center justify-center"
              >
                {theme === 'dark' ? (
                  <Sun size={15} weight="duotone" className="text-amber-400" />
                ) : (
                  <Moon size={15} weight="duotone" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>

          {hasSession ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#0E0E12] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E4E4EA] hover:border-[#CBD5E1] dark:hover:border-[#3A3A48] hover:bg-[#F8FAFC] dark:hover:bg-[#1A1A22] hover:text-[#0F172A] dark:hover:text-white active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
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

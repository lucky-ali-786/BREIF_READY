'use client';

import type { ReactNode } from 'react';
import { PIPELINE_STEPS } from '../lib/pipeline/orchestrator';

export interface AgenticSkeletonRevealProps {
  loading: boolean;
  mode?: 'skeleton' | 'skeleton-texts';
  variant?: 'ui' | 'text' | 'small-text' | 'auto';
  stepIndex?: number;
  minHeightClass?: string;
  staggerMs?: number;
  rows?: number;
  className?: string;
  children: ReactNode;
}

export function AgenticSkeletonReveal({
  loading,
  mode = 'skeleton',
  variant = 'ui',
  stepIndex = 0,
  minHeightClass = 'min-h-[120px]',
  staggerMs = 0,
  rows = 3,
  className = '',
  children,
}: AgenticSkeletonRevealProps) {
  if (!loading) {
    return (
      <div
        className={`t-reveal-ready min-w-0 ${className}`}
        style={staggerMs > 0 ? { animationDelay: `${staggerMs}ms` } : undefined}
      >
        {children}
      </div>
    );
  }

  const clampedStep = Math.max(
    0,
    Math.min(PIPELINE_STEPS.length - 1, stepIndex)
  );
  const progressRatio = (clampedStep + 1) / PIPELINE_STEPS.length;

  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className={`t-skeleton-frame rounded-xl p-4 flex flex-col justify-between gap-3 min-w-0 ${minHeightClass} ${className}`}
    >
      {mode === 'skeleton-texts' ? (
        <>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] truncate">
              {PIPELINE_STEPS[clampedStep]}
            </span>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] shrink-0 tabular-nums">
              {clampedStep + 1} / 4
            </span>
          </div>

          <div className="space-y-3 my-auto">
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                {variant === 'text' || (variant === 'auto' && i === 0) ? (
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-20 rounded border border-dashed border-blue-300 dark:border-blue-500/40 bg-blue-50/40 dark:bg-blue-500/10" />
                    <div className="t-skeleton-text-line flex-1" />
                  </div>
                ) : (
                  <div
                    className="t-skeleton-text-line"
                    style={{
                      width:
                        i === rows - 1 ? '66%' : i % 2 === 0 ? '92%' : '80%',
                    }}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="h-1 w-full bg-[#EFF6FF] dark:bg-[#1E293B] rounded-full overflow-hidden">
            <div
              className="h-full w-full bg-[#2563EB] dark:bg-[#60A5FA] origin-left transition-transform duration-200 ease-out"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-28 rounded border border-dashed border-blue-200 dark:border-blue-500/30 bg-blue-50/40 dark:bg-blue-500/10" />
            <div className="h-3.5 w-14 rounded border border-dashed border-slate-200 dark:border-slate-700" />
          </div>
          <div className="space-y-2.5 my-auto">
            {Array.from({ length: rows }).map((_, i) => (
              <div
                key={i}
                className="t-skeleton-text-line"
                style={{ width: i === rows - 1 ? '60%' : '90%' }}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-2 flex-1 rounded-sm border border-dashed border-blue-200 dark:border-blue-500/30"
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

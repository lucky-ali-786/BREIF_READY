'use client';

import {
  ArrowUpRight,
  CheckCircle,
  LinkSimple,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { SamplePreset } from '../data/samplePresets';

interface LiveIntakePhoneShowcaseProps {
  samplePreset: SamplePreset;
  loading?: boolean;
  onTrySample: (preset: SamplePreset) => void;
}

const PHONE_NOTIFICATIONS = [
  {
    id: 'whatsapp',
    badge: '2',
    sender: 'Rohan · WhatsApp',
    detail: 'Voice note: 5-page cafe site, Rs 18k',
    accent: 'bg-[#059669]',
    icon: WhatsappLogo,
  },
  {
    id: 'reply-link',
    badge: null,
    sender: '30s Reply Link',
    detail: 'Answered 1a, 2b · Scope locked',
    accent: 'bg-[#2563EB]',
    icon: LinkSimple,
  },
  {
    id: 'draft-ready',
    badge: null,
    sender: 'BriefReady · Draft 2',
    detail: '8/10 settled · Sign-off PDF ready',
    accent: 'bg-[#0F172A]',
    icon: CheckCircle,
  },
] as const;

export function LiveIntakePhoneShowcase({
  samplePreset,
  loading = false,
  onTrySample,
}: LiveIntakePhoneShowcaseProps) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [clockLabel, setClockLabel] = useState<{
    date: string;
    time: string;
  }>({
    date: 'Sat 12 Dec',
    time: '9:41 AM',
  });

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const date = now.toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      const time = now.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      setClockLabel({ date, time });
    };
    updateClock();
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const isActive = hovered || pinned;

  const handleMouseEnterOrMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && !hovered) {
      setHovered(true);
    }
  };

  const handleMouseLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      setHovered(false);
    }
  };

  const handleTogglePin = () => {
    setPinned((prev) => {
      const next = !prev;
      if (!next) {
        setHovered(false);
      }
      return next;
    });
  };

  return (
    <div
      data-testid="live-intake-phone-card"
      onPointerEnter={handleMouseEnterOrMove}
      onPointerMove={handleMouseEnterOrMove}
      onPointerLeave={handleMouseLeave}
      className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-5 sm:p-6 shadow-[0_8px_28px_rgba(15,23,42,0.04)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] space-y-4 overflow-hidden"
    >
      <div className="space-y-0.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#1D4ED8] dark:text-[#60A5FA]">
          Client Follow-Up Flow
        </p>
        <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F4F4F6]">
          From client ping to locked Draft 2
        </h3>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        aria-label={
          isActive
            ? 'Collapse client notifications on phone preview'
            : 'Expand client notifications on phone preview'
        }
        onClick={handleTogglePin}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTogglePin();
          }
        }}
        className="relative flex h-[288px] w-full cursor-pointer items-end justify-center rounded-xl border border-[#E2E8F0]/80 dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#09090B] pt-5 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-12 bg-gradient-to-t from-[#F8FAFC] via-[#F8FAFC]/75 to-transparent dark:from-[#09090B] dark:via-[#09090B]/75"
        />

        <motion.div
          initial={false}
          animate={{
            y: isActive ? -6 : 6,
            scale: isActive ? 1.015 : 1,
          }}
          transition={{
            type: 'spring',
            stiffness: 220,
            damping: 26,
            mass: 0.9,
          }}
          style={{
            transformOrigin: 'center bottom',
            willChange: 'transform',
          }}
          className="relative w-[196px] overflow-visible transform-gpu"
        >
          <div
            aria-hidden="true"
            className="absolute top-16 -left-[3px] flex flex-col gap-1.5"
          >
            <span className="h-3 w-[3px] rounded-l-sm bg-[#94A3B8] dark:bg-[#3A3A48]" />
            <span className="h-5 w-[3px] rounded-l-sm bg-[#94A3B8] dark:bg-[#3A3A48]" />
            <span className="h-5 w-[3px] rounded-l-sm bg-[#94A3B8] dark:bg-[#3A3A48]" />
          </div>
          <div aria-hidden="true" className="absolute top-24 -right-[3px]">
            <span className="block h-8 w-[3px] rounded-r-sm bg-[#94A3B8] dark:bg-[#3A3A48]" />
          </div>

          <div className="relative overflow-visible rounded-[1.85rem] bg-[#E2E8F0] dark:bg-[#2C2C37] p-[5px] shadow-[0_14px_34px_rgba(15,23,42,0.16)] ring-1 ring-black/15 dark:ring-white/15">
            <div className="relative h-[262px] w-full rounded-[1.5rem] bg-[#0F172A]">
              <div
                aria-hidden="true"
                className="absolute inset-0 overflow-hidden rounded-[1.5rem]"
                style={{
                  background:
                    'radial-gradient(120% 85% at 85% 15%, #38BDF8 0%, #1D4ED8 38%, #0F172A 82%, #020617 100%)',
                }}
              >
                <div
                  className="absolute -right-8 top-6 h-40 w-40 rounded-full opacity-45 blur-xl"
                  style={{
                    background:
                      'radial-gradient(circle, #BAE6FD 0%, rgba(56,189,248,0) 70%)',
                  }}
                />
                <div
                  className="absolute -left-10 bottom-8 h-36 w-36 rounded-full opacity-35 blur-xl"
                  style={{
                    background:
                      'radial-gradient(circle, #2563EB 0%, rgba(29,78,216,0) 72%)',
                  }}
                />
              </div>

              <div className="relative z-10 flex flex-col items-center pt-2.5">
                <div className="flex w-full items-center justify-between px-4 text-[8px] font-semibold text-white/90">
                  <span className="opacity-80">5G</span>
                  <span className="h-[14px] w-[54px] rounded-full bg-black shadow-inner ring-1 ring-white/10" />
                  <span className="inline-flex items-center gap-0.5 opacity-90">
                    <span className="inline-block h-[6px] w-[11px] rounded-[2px] border border-white/80 p-[1px]">
                      <span className="block h-full w-full rounded-[1px] bg-white" />
                    </span>
                  </span>
                </div>

                <motion.div
                  initial={false}
                  animate={{
                    y: isActive ? -6 : 4,
                    scale: isActive ? 0.88 : 1,
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 240,
                    damping: 26,
                  }}
                  style={{ willChange: 'transform' }}
                  className="mt-2.5 text-center text-white drop-shadow-[0_2px_8px_rgba(2,6,23,0.45)] transform-gpu"
                >
                  <p className="text-[10px] font-medium tracking-wide text-white/90">
                    {clockLabel.date}
                  </p>
                  <p className="text-[22px] font-bold tracking-[-0.03em] leading-tight tabular-nums">
                    {clockLabel.time}
                  </p>
                </motion.div>
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-40 flex flex-col items-center gap-1.5 overflow-visible">
                {PHONE_NOTIFICATIONS.map((item, idx) => {
                  const Icon = item.icon;
                  const collapsedY = idx === 0 ? 88 : idx === 1 ? 76 : 64;
                  const collapsedScale = idx === 0 ? 0.68 : 0.62;
                  const collapsedOpacity = idx === 0 ? 0.96 : 0;

                  return (
                    <motion.div
                      key={item.id}
                      initial={false}
                      animate={{
                        y: isActive ? 0 : collapsedY,
                        opacity: isActive ? 1 : collapsedOpacity,
                        scale: isActive ? 1 : collapsedScale,
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 240,
                        damping: 24,
                        mass: 0.85,
                        delay: isActive ? idx * 0.055 : (2 - idx) * 0.025,
                      }}
                      style={{
                        transformOrigin: 'center bottom',
                        willChange: 'transform, opacity',
                      }}
                      className="relative flex w-[256px] items-center gap-2.5 rounded-2xl border border-white/45 dark:border-white/15 bg-white/90 dark:bg-[#131318]/92 px-3 py-1.5 text-left shadow-[0_10px_28px_rgba(2,6,23,0.22)] backdrop-blur-md transform-gpu"
                    >
                      <div className="relative shrink-0">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-xl text-white shadow-xs ${item.accent}`}
                        >
                          <Icon size={14} weight="fill" />
                        </span>
                        {item.badge && (
                          <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#131318]">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[#0F172A] dark:text-[#F4F4F6] truncate">
                          {item.sender}
                        </p>
                        <p className="text-[10px] text-[#475569] dark:text-[#D4D4DC] truncate">
                          {item.detail}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="flex items-center justify-end">
        <button
          type="button"
          disabled={loading}
          onClick={() => onTrySample(samplePreset)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap disabled:opacity-50 cursor-pointer"
        >
          <span>Try this flow</span>
          <ArrowUpRight size={13} weight="bold" />
        </button>
      </div>
    </div>
  );
}

'use client';

import {
  CaretLeft,
  CaretRight,
  CheckCircle,
  Moon,
  Sun,
  WarningCircle,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface ThemeCompareSliderProps {
  theme: 'light' | 'dark';
  onSetTheme: (next: 'light' | 'dark') => void;
}

interface SprayParticle {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
}

function WorkspacePreviewCard({ mode }: { mode: 'light' | 'dark' }) {
  const isDark = mode === 'dark';

  return (
    <div
      className={`flex h-full w-full flex-col justify-between p-4 sm:p-5 select-none ${
        isDark
          ? 'bg-[#09090B] text-[#F4F4F6]'
          : 'bg-[#F8FAFC] text-[#0F172A]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold shrink-0 ${
              isDark
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#0F172A] text-white'
            }`}
          >
            B
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate">
              Cafe Website Brief
            </p>
            <p
              className={`font-mono text-[10px] ${
                isDark ? 'text-[#9A9AA6]' : 'text-[#64748B]'
              }`}
            >
              Draft 2 · 8/10 settled
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium shrink-0 ${
            isDark
              ? 'border-[#23232C] bg-[#131318] text-[#60A5FA]'
              : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
          }`}
        >
          {isDark ? (
            <>
              <Moon size={10} weight="fill" />
              <span>Dark</span>
            </>
          ) : (
            <>
              <Sun size={10} weight="fill" />
              <span>Light</span>
            </>
          )}
        </span>
      </div>

      <div className="my-3 space-y-2">
        <div
          className={`rounded-xl border p-2.5 ${
            isDark
              ? 'border-[#23232C] bg-[#131318]'
              : 'border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold">
              5-page cafe website
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-[#ECFDF5] text-[#047857]'
              }`}
            >
              <CheckCircle size={10} weight="fill" />
              <span>Confirmed</span>
            </span>
          </div>
          <p
            className={`mt-1 text-[10px] leading-snug ${
              isDark ? 'text-[#9A9AA6]' : 'text-[#64748B]'
            }`}
          >
            &ldquo;Home, Menu, Order link, Gallery, Contact&rdquo;
          </p>
        </div>

        <div
          className={`rounded-xl border p-2.5 ${
            isDark
              ? 'border-[#23232C] bg-[#131318]'
              : 'border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold">
              Budget cap · Rs 18,000
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                isDark
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              <WarningCircle size={10} weight="fill" />
              <span>Needs clarity</span>
            </span>
          </div>
          <p
            className={`mt-1 text-[10px] leading-snug ${
              isDark ? 'text-[#9A9AA6]' : 'text-[#64748B]'
            }`}
          >
            Confirm if domain &amp; hosting are included
          </p>
        </div>

        <div
          className={`rounded-xl border border-dashed p-2.5 ${
            isDark
              ? 'border-[#2E2E3A] bg-[#0E0E12]'
              : 'border-[#CBD5E1] bg-white/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium">
              Menu photography assets
            </span>
            <span
              className={`font-mono text-[10px] ${
                isDark ? 'text-[#9A9AA6]' : 'text-[#64748B]'
              }`}
            >
              Missing
            </span>
          </div>
        </div>
      </div>

      <div
        className={`flex items-center justify-between border-t pt-2.5 text-[10px] ${
          isDark
            ? 'border-[#23232C] text-[#9A9AA6]'
            : 'border-[#E2E8F0] text-[#64748B]'
        }`}
      >
        <span>Quote readiness</span>
        <div className="flex items-center gap-2">
          <div
            className={`h-1.5 w-20 overflow-hidden rounded-full ${
              isDark ? 'bg-[#22222B]' : 'bg-[#E2E8F0]'
            }`}
          >
            <div className="h-full w-4/5 rounded-full bg-[#3B82F6]" />
          </div>
          <span
            className={`font-mono font-semibold ${
              isDark ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'
            }`}
          >
            80%
          </span>
        </div>
      </div>
    </div>
  );
}

export function ThemeCompareSlider({
  theme,
  onSetTheme,
}: ThemeCompareSliderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<number>(theme === 'dark' ? 18 : 82);
  const [isDragging, setIsDragging] = useState(false);
  const [velocity, setVelocity] = useState(0);
  const [particles, setParticles] = useState<SprayParticle[]>([]);

  const draggingRef = useRef(false);
  const positionRef = useRef<number>(theme === 'dark' ? 18 : 82);
  const lastPosRef = useRef<{ pct: number; time: number }>({
    pct: theme === 'dark' ? 18 : 82,
    time: 0,
  });
  const particleIdRef = useRef(0);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  positionRef.current = position;

  useEffect(() => {
    if (draggingRef.current) return;
    setPosition(theme === 'dark' ? 18 : 82);
  }, [theme, isDragging]);

  useEffect(() => {
    if (particles.length === 0) return;
    const timer = window.setTimeout(() => {
      setParticles([]);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [particles]);

  const spawnSpray = useCallback((pct: number, vel: number, yRatio: number) => {
    const absVel = Math.abs(vel);
    if (absVel < 0.03) return;
    const dir = vel > 0 ? -1 : 1;
    const count = Math.min(4, Math.max(1, Math.floor(absVel * 14)));
    const nextBatch: SprayParticle[] = [];
    const palette = ['#2563EB', '#60A5FA', '#93C5FD', '#FFFFFF'];

    for (let i = 0; i < count; i++) {
      particleIdRef.current += 1;
      const spreadY = (Math.random() - 0.5) * 44;
      nextBatch.push({
        id: particleIdRef.current,
        x: pct,
        y: Math.max(12, Math.min(88, yRatio * 100 + (Math.random() - 0.5) * 26)),
        dx: dir * (14 + Math.random() * 28),
        dy: spreadY,
        size: 2 + Math.random() * 2.5,
        color: palette[particleIdRef.current % palette.length],
      });
    }

    setParticles((prev) => [...prev.slice(-14), ...nextBatch]);
  }, []);

  const updatePointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rawPct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const pct = Math.max(6, Math.min(94, rawPct));
      const yRatio = (clientY - rect.top) / Math.max(1, rect.height);
      const now = performance.now();
      const dt = Math.max(8, now - lastPosRef.current.time);
      const vel = (pct - lastPosRef.current.pct) / dt;

      lastPosRef.current = { pct, time: now };
      positionRef.current = pct;
      setPosition(pct);
      setVelocity(Math.max(-1.4, Math.min(1.4, vel * 3.5)));
      spawnSpray(pct, vel, yRatio);

      if (pct < 44 && themeRef.current !== 'dark') {
        onSetTheme('dark');
      } else if (pct > 56 && themeRef.current !== 'light') {
        onSetTheme('light');
      }
    },
    [onSetTheme, spawnSpray]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    draggingRef.current = true;
    setIsDragging(true);
    lastPosRef.current = { pct: positionRef.current, time: performance.now() };
    updatePointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updatePointer(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    setVelocity(0);
    if (positionRef.current < 50) {
      onSetTheme('dark');
    } else {
      onSetTheme('light');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition(18);
      onSetTheme('dark');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition(82);
      onSetTheme('light');
    }
  };

  const bendPx = isDragging ? Math.max(-24, Math.min(24, velocity * 18)) : 0;
  const motionBlurPx = isDragging ? Math.min(2.2, Math.abs(velocity) * 1.4) : 0;
  const splitOffset = isDragging ? Math.max(-3, Math.min(3, velocity * 2.4)) : 0;

  return (
    <div
      data-testid="theme-compare-card"
      className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-5 sm:p-6 shadow-[0_8px_28px_rgba(15,23,42,0.04)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#1D4ED8] dark:text-[#60A5FA]">
            Workspace Appearance
          </p>
          <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F4F4F6]">
            Slide to switch Light &amp; Dark mode
          </h3>
        </div>

        <div
          role="group"
          aria-label="Theme quick switch"
          className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#0E0E12] p-0.5 text-[11px] font-medium"
        >
          <button
            type="button"
            onClick={() => {
              setPosition(82);
              onSetTheme('light');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors ${
              theme === 'light'
                ? 'bg-white text-[#1D4ED8] shadow-xs'
                : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <Sun size={12} weight="duotone" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPosition(18);
              onSetTheme('dark');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors ${
              theme === 'dark'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <Moon size={12} weight="duotone" />
            <span>Dark</span>
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Light and dark mode comparison slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        aria-valuetext={theme === 'dark' ? 'Dark mode active' : 'Light mode active'}
        data-testid="theme-compare-slider"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="relative h-[288px] w-full cursor-ew-resize overflow-hidden rounded-xl border border-[#CBD5E1] dark:border-[#2E2E3A] select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      >
        <div
          className="absolute inset-0 transition-[filter,transform] duration-75"
          style={{
            filter:
              velocity < -0.08
                ? `blur(${motionBlurPx.toFixed(2)}px)`
                : 'none',
            transform:
              velocity < -0.08
                ? `translateX(${splitOffset.toFixed(1)}px)`
                : 'none',
          }}
        >
          <WorkspacePreviewCard mode="dark" />
        </div>

        <div
          className="absolute inset-0 transition-[filter,transform] duration-75"
          style={{
            clipPath: `inset(0 ${Math.max(0, 100 - position)}% 0 0)`,
            filter:
              velocity > 0.08
                ? `blur(${motionBlurPx.toFixed(2)}px)`
                : 'none',
            transform:
              velocity > 0.08
                ? `translateX(${splitOffset.toFixed(1)}px)`
                : 'none',
          }}
        >
          <WorkspacePreviewCard mode="light" />
        </div>

        {isDragging && Math.abs(velocity) > 0.06 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 z-10 w-6 -translate-x-1/2"
            style={{
              left: `${position}%`,
              background:
                'linear-gradient(90deg, rgba(56,189,248,0.28), rgba(37,99,235,0.4), rgba(99,102,241,0.25))',
              filter: 'blur(5px)',
            }}
          />
        )}

        <svg
          aria-hidden="true"
          viewBox="0 0 60 288"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-0 z-20 h-full w-[60px] -translate-x-1/2 overflow-visible"
          style={{ left: `${position}%` }}
        >
          <path
            d={`M 30 0 Q ${30 + bendPx} 144 30 288`}
            fill="none"
            stroke="rgba(37,99,235,0.45)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d={`M 30 0 Q ${30 + bendPx} 144 30 288`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>

        {particles.map((p) => (
          <motion.span
            key={p.id}
            aria-hidden="true"
            initial={{ opacity: 0.95, x: 0, y: 0, scale: 1 }}
            animate={{ opacity: 0, x: p.dx, y: p.dy, scale: 0.25 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
            }}
            className="pointer-events-none absolute z-30 rounded-full shadow-[0_0_6px_rgba(37,99,235,0.8)]"
          />
        ))}

        <motion.div
          aria-hidden="true"
          animate={{
            scale: isDragging ? 1.12 : 1,
            x: bendPx * 0.45,
          }}
          transition={{ type: 'spring', stiffness: 440, damping: 26 }}
          style={{ left: `${position}%` }}
          className="pointer-events-none absolute top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0F172A] shadow-[0_6px_20px_rgba(15,23,42,0.28)] ring-2 ring-[#2563EB]/30"
        >
          <CaretLeft size={11} weight="bold" className="text-[#1D4ED8] -mr-0.5" />
          <CaretRight size={11} weight="bold" className="text-[#1D4ED8] -ml-0.5" />
        </motion.div>
      </div>
    </div>
  );
}

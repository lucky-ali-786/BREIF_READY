'use client';

import { ArrowRight, SpinnerGap } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

interface PixelBuildButtonProps {
  disabled?: boolean;
  loading?: boolean;
  label?: string;
  loadingLabel?: string;
  onClick?: () => void;
  type?: 'submit' | 'button';
}

interface RippleWave {
  x: number;
  y: number;
  start: number;
}

const PIXEL_STEP = 5;
const PIXEL_SIZE = 3;

export function PixelBuildButton({
  disabled = false,
  loading = false,
  label = 'Build brief',
  loadingLabel = 'Preparing...',
  onClick,
  type = 'submit',
}: PixelBuildButtonProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });
  const ripplesRef = useRef<RippleWave[]>([]);
  const loadingRef = useRef(loading);
  const disabledRef = useRef(disabled);
  const [hovered, setHovered] = useState(false);

  loadingRef.current = loading;
  disabledRef.current = disabled;

  useEffect(() => {
    const canvas = canvasRef.current;
    const button = buttonRef.current;
    if (!canvas || !button) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let seeds: Float32Array = new Float32Array(0);
    let cols = 0;
    let rows = 0;

    const resize = () => {
      const rect = button.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / PIXEL_STEP);
      rows = Math.ceil(height / PIXEL_STEP);
      const total = cols * rows;
      seeds = new Float32Array(total);
      for (let i = 0; i < total; i++) {
        const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
        seeds[i] = s - Math.floor(s);
      }
    };

    resize();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(resize)
        : null;
    observer?.observe(button);

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      const isDisabled = disabledRef.current && !loadingRef.current;
      const isLoading = loadingRef.current;
      const ptr = pointerRef.current;

      const activeRipples = ripplesRef.current.filter(
        (r) => now - r.start < 650
      );
      ripplesRef.current = activeRipples;

      const t = now * 0.0028;

      for (let r = 0; r < rows; r++) {
        const py = r * PIXEL_STEP + 1;
        for (let c = 0; c < cols; c++) {
          const px = c * PIXEL_STEP + 1;
          const idx = r * cols + c;
          const seed = seeds[idx] ?? 0.5;

          let intensity = 0.08 + 0.07 * Math.sin(t + seed * 6.2831);

          if (isLoading) {
            const wave =
              0.5 + 0.5 * Math.sin(now * 0.009 - c * 0.35 + seed * 4.5);
            const twinkle = seed > 0.72 ? wave * 0.75 : wave * 0.42;
            intensity = Math.max(intensity, 0.2 + twinkle);
          }

          if (!isDisabled && ptr.active) {
            const dx = px - ptr.x;
            const dy = py - ptr.y;
            const dist = Math.hypot(dx, dy);
            const radius = 56;
            if (dist < radius) {
              const falloff = 1 - dist / radius;
              const sparkle =
                0.72 + 0.28 * Math.sin(now * 0.014 + seed * 12.56);
              intensity = Math.max(
                intensity,
                falloff * falloff * 0.92 * sparkle
              );
            }
          }

          for (let k = 0; k < activeRipples.length; k++) {
            const rip = activeRipples[k];
            const elapsed = (now - rip.start) / 650;
            const ringRadius = elapsed * Math.max(width, height) * 1.15;
            const dist = Math.hypot(px - rip.x, py - rip.y);
            const band = Math.abs(dist - ringRadius);
            if (band < 16) {
              const boost = (1 - band / 16) * (1 - elapsed) * 0.95;
              intensity = Math.max(intensity, boost);
            }
          }

          if (isDisabled) {
            intensity *= 0.28;
          }

          if (intensity > 0.04) {
            if (intensity > 0.68) {
              ctx.fillStyle = `rgba(219, 234, 254, ${Math.min(0.95, intensity)})`;
            } else if (intensity > 0.38) {
              ctx.fillStyle = `rgba(147, 197, 253, ${Math.min(0.85, intensity)})`;
            } else {
              ctx.fillStyle = `rgba(96, 165, 250, ${Math.min(0.6, intensity)})`;
            }
            ctx.fillRect(px, py, PIXEL_SIZE, PIXEL_SIZE);
          }
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
    setHovered(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled && !loading) return;
    const rect = e.currentTarget.getBoundingClientRect();
    ripplesRef.current.push({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      start: performance.now(),
    });
  };

  return (
    <motion.button
      ref={buttonRef}
      type={type}
      onClick={onClick}
      disabled={disabled}
      data-wireframe-part="submit"
      data-testid="pixel-build-brief-btn"
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className="relative isolate inline-flex h-9 items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] dark:from-[#3B82F6] dark:to-[#1D4ED8] px-4.5 text-xs font-semibold text-white shadow-[0_6px_20px_-4px_rgba(29,78,216,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] ring-1 ring-[#1E40AF]/80 dark:ring-[#60A5FA]/40 transition-shadow duration-200 hover:shadow-[0_10px_26px_-4px_rgba(37,99,235,0.68),inset_0_1px_0_rgba(255,255,255,0.35)] disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed whitespace-nowrap shrink-0 ml-auto cursor-pointer"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 size-full"
      />

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-full"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, transparent 48%, rgba(15,23,42,0.2) 100%)',
        }}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={loading ? 'loading' : 'idle'}
          initial={{ opacity: 0, y: 4, filter: 'blur(3px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -4, filter: 'blur(3px)' }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="relative z-10 inline-flex items-center gap-1.5"
        >
          <span>{loading ? loadingLabel : label}</span>
          {loading ? (
            <SpinnerGap size={14} weight="bold" className="animate-spin" />
          ) : (
            <motion.span
              animate={{ x: hovered && !disabled ? 2.5 : 0 }}
              transition={{ type: 'spring', stiffness: 440, damping: 24 }}
              className="inline-flex items-center"
            >
              <ArrowRight size={14} weight="bold" />
            </motion.span>
          )}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

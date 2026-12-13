'use client';

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  Quotes,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { SAMPLE_PRESETS, type SamplePreset } from '../data/samplePresets';
import { TESTIMONIALS, type TestimonialItem } from '../data/testimonials';

interface TestimonialsMarqueeGridProps {
  loading?: boolean;
  onSelectSample: (preset: SamplePreset) => void;
}

interface TestimonialCardProps {
  item: TestimonialItem;
  selected: boolean;
  onSelect: (item: TestimonialItem) => void;
  isDuplicate?: boolean;
}

function TestimonialAvatar({
  src,
  alt,
  initials,
  size = 'sm',
}: {
  src: string;
  alt: string;
  initials: string;
  size?: 'sm' | 'md';
}) {
  const [failed, setFailed] = useState(false);
  const dim = size === 'md' ? 'h-9 w-9' : 'h-8 w-8';
  const px = size === 'md' ? 36 : 32;

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`flex ${dim} shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] dark:bg-blue-500/15 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#93C5FD] ring-1 ring-[#BFDBFE] dark:ring-blue-500/30`}
      >
        {initials}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={px}
      height={px}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dim} shrink-0 rounded-full object-cover ring-1 ring-[#E2E8F0] dark:ring-[#2E2E3A]`}
    />
  );
}

function TestimonialCard({
  item,
  selected,
  onSelect,
  isDuplicate = false,
}: TestimonialCardProps) {
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  return (
    <button
      type="button"
      data-testid={isDuplicate ? undefined : `testimonial-card-${item.id}`}
      tabIndex={isDuplicate ? -1 : 0}
      aria-pressed={selected}
      onClick={() => onSelect(item)}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpot({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onPointerLeave={() =>
        setSpot((prev) => (prev.active ? { ...prev, active: false } : prev))
      }
      className={`group relative flex w-[268px] sm:w-[318px] flex-col justify-between gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer shrink-0 overflow-hidden ${
        selected
          ? 'border-[#2563EB] dark:border-[#3B82F6] bg-white dark:bg-[#1A1A22] shadow-[0_10px_26px_rgba(37,99,235,0.12)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.5)]'
          : 'border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#131318] hover:border-[#93C5FD] dark:hover:border-[#3B82F6]/60 hover:bg-white dark:hover:bg-[#1A1A22] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(15,23,42,0.06)] dark:hover:shadow-[0_10px_26px_rgba(0,0,0,0.45)]'
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(200px circle at ${spot.x}px ${spot.y}px, rgba(37, 99, 235, 0.08), transparent 72%)`,
        }}
      />

      <p className="relative z-10 text-[13px] font-normal leading-[1.55] text-[#334155] dark:text-[#D4D4DC]">
        &ldquo;{item.quote}&rdquo;
      </p>

      <div className="relative z-10 flex items-center gap-2.5 min-w-0">
        <TestimonialAvatar
          src={item.avatar}
          alt={`${item.author}, ${item.role} at ${item.company}`}
          initials={item.initials}
        />
        <div className="min-w-0">
          <p className="text-[12.5px] font-normal text-[#0F172A] dark:text-[#F4F4F6] truncate leading-tight">
            {item.author}
          </p>
          <p className="text-[11px] font-normal text-[#64748B] dark:text-[#9A9AA6] truncate leading-tight mt-0.5">
            {item.role}, {item.company}
          </p>
        </div>
      </div>
    </button>
  );
}

export function TestimonialsMarqueeGrid({
  loading = false,
  onSelectSample,
}: TestimonialsMarqueeGridProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedItem = useMemo(() => {
    if (!selectedId) return null;
    return TESTIMONIALS.find((item) => item.id === selectedId) || null;
  }, [selectedId]);

  const rowOneItems = useMemo(
    () => TESTIMONIALS.filter((item) => item.row === 1),
    []
  );
  const rowTwoItems = useMemo(
    () => TESTIMONIALS.filter((item) => item.row === 2),
    []
  );

  const selectedIndex = selectedItem
    ? TESTIMONIALS.findIndex((item) => item.id === selectedItem.id)
    : -1;

  const handleToggleCard = (item: TestimonialItem) => {
    setSelectedId((prev) => (prev === item.id ? null : item.id));
  };

  const handleStep = (delta: -1 | 1) => {
    if (selectedIndex < 0) return;
    const nextIdx =
      (selectedIndex + delta + TESTIMONIALS.length) % TESTIMONIALS.length;
    setSelectedId(TESTIMONIALS[nextIdx].id);
  };

  const matchingPreset = useMemo(() => {
    if (!selectedItem) return SAMPLE_PRESETS[0];
    return (
      SAMPLE_PRESETS.find(
        (preset) => preset.id === selectedItem.samplePresetId
      ) || SAMPLE_PRESETS[0]
    );
  }, [selectedItem]);

  const isInspectorOpen = selectedItem !== null;

  return (
    <section
      id="testimonials"
      aria-label="Customer testimonials"
      data-testid="testimonials-marquee-section"
      className="scroll-mt-14 border-t border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#09090B] transition-colors"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 lg:py-12 space-y-6">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] tracking-[-0.01em]">
            Customer stories
          </p>
          <h2 className="font-heading text-2xl sm:text-[28px] font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6] text-balance">
            Trusted by freelancers &amp; studios worldwide
          </h2>
        </div>

        <div
          data-testid="testimonials-marquee-rows"
          className="testimonials-marquee-mask space-y-3.5 overflow-hidden py-0.5"
        >
          <div className="testimonials-marquee-row overflow-hidden">
            <div
              className={`testimonials-track-left flex items-stretch ${
                isInspectorOpen ? 'testimonials-track-paused' : ''
              }`}
            >
              <div className="flex items-stretch gap-4 pr-4 shrink-0">
                {rowOneItems.map((item) => (
                  <TestimonialCard
                    key={`${item.id}-r1-a`}
                    item={item}
                    selected={selectedId === item.id}
                    onSelect={handleToggleCard}
                  />
                ))}
              </div>
              <div
                aria-hidden="true"
                className="flex items-stretch gap-4 pr-4 shrink-0"
              >
                {rowOneItems.map((item) => (
                  <TestimonialCard
                    key={`${item.id}-r1-b`}
                    item={item}
                    selected={selectedId === item.id}
                    onSelect={handleToggleCard}
                    isDuplicate
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="testimonials-marquee-row overflow-hidden">
            <div
              className={`testimonials-track-right flex items-stretch ${
                isInspectorOpen ? 'testimonials-track-paused' : ''
              }`}
            >
              <div className="flex items-stretch gap-4 pr-4 shrink-0">
                {rowTwoItems.map((item) => (
                  <TestimonialCard
                    key={`${item.id}-r2-a`}
                    item={item}
                    selected={selectedId === item.id}
                    onSelect={handleToggleCard}
                  />
                ))}
              </div>
              <div
                aria-hidden="true"
                className="flex items-stretch gap-4 pr-4 shrink-0"
              >
                {rowTwoItems.map((item) => (
                  <TestimonialCard
                    key={`${item.id}-r2-b`}
                    item={item}
                    selected={selectedId === item.id}
                    onSelect={handleToggleCard}
                    isDuplicate
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {selectedItem && (
            <motion.div
              key="story-inspector-shell"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              data-testid="testimonial-story-inspector"
              className="rounded-xl border border-[#BFDBFE] dark:border-blue-500/35 bg-[#F8FAFC] dark:bg-[#131318] p-4 sm:p-5"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selectedItem.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
                >
                  <div className="lg:col-span-4 space-y-2">
                    <div className="flex items-center gap-2.5">
                      <TestimonialAvatar
                        src={selectedItem.avatar}
                        alt={`${selectedItem.author}, ${selectedItem.role} at ${selectedItem.company}`}
                        initials={selectedItem.initials}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F4F4F6] truncate">
                          {selectedItem.author}
                        </p>
                        <p className="text-[11.5px] text-[#64748B] dark:text-[#9A9AA6] truncate">
                          {selectedItem.role}, {selectedItem.company} ·{' '}
                          {selectedItem.categoryLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <Quotes
                        size={14}
                        weight="duotone"
                        className="text-[#1D4ED8] dark:text-[#60A5FA] shrink-0 translate-y-0.5"
                      />
                      <p className="text-xs leading-relaxed text-[#334155] dark:text-[#D4D4DC]">
                        {selectedItem.featureUsed} —{' '}
                        <span className="font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA] tabular-nums">
                          {selectedItem.metricLabel}: {selectedItem.metricValue}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 lg:border-l lg:border-[#E2E8F0] lg:dark:border-[#23232C] lg:pl-5">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#9A9AA6]">
                        Before BriefReady
                      </p>
                      <p className="text-xs leading-relaxed text-[#475569] dark:text-[#9A9AA6]">
                        {selectedItem.beforeSummary}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#047857] dark:text-emerald-400">
                        <CheckCircle size={12} weight="fill" />
                        <span>After BriefReady</span>
                      </p>
                      <p className="text-xs leading-relaxed text-[#0F172A] dark:text-[#F4F4F6]">
                        {selectedItem.afterSummary}
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-2 flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="testimonial-prev-btn"
                        onClick={() => handleStep(-1)}
                        aria-label="Previous customer story"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] text-[#475569] dark:text-[#D4D4DC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                      >
                        <ArrowLeft size={12} weight="bold" />
                      </button>
                      <span className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6] tabular-nums px-0.5">
                        {selectedIndex + 1}/{TESTIMONIALS.length}
                      </span>
                      <button
                        type="button"
                        data-testid="testimonial-next-btn"
                        onClick={() => handleStep(1)}
                        aria-label="Next customer story"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] text-[#475569] dark:text-[#D4D4DC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                      >
                        <ArrowRight size={12} weight="bold" />
                      </button>
                      <button
                        type="button"
                        data-testid="testimonial-close-btn"
                        onClick={() => setSelectedId(null)}
                        aria-label="Close story details"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] text-[#64748B] dark:text-[#9A9AA6] hover:border-[#CBD5E1] dark:hover:border-[#464656] hover:text-[#0F172A] dark:hover:text-[#F4F4F6] transition-colors cursor-pointer"
                      >
                        <X size={12} weight="bold" />
                      </button>
                    </div>

                    <button
                      type="button"
                      data-testid="testimonial-try-sample-btn"
                      disabled={loading}
                      onClick={() => onSelectSample(matchingPreset)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap disabled:opacity-50 cursor-pointer"
                    >
                      <span>Try matching brief</span>
                      <ArrowUpRight size={12} weight="bold" />
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

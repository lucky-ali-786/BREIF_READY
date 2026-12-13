'use client';

import { Blueprint } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useState } from 'react';

interface BriefReadyLogoProps {
  onClick?: () => void;
  compact?: boolean;
}

export function BriefReadyLogo({
  onClick,
  compact = false,
}: BriefReadyLogoProps) {
  const [hovered, setHovered] = useState(false);

  const content = (
    <span
      className="group inline-flex items-center gap-2.5 select-none outline-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      data-testid="briefready-animated-logo"
    >
      <motion.span
        initial={false}
        animate={{
          y: hovered ? -1.5 : 0,
          scale: hovered ? 1.08 : 1,
          rotate: hovered ? -6 : 0,
        }}
        transition={{ type: 'spring', stiffness: 420, damping: 20 }}
        className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white shadow-[0_2px_6px_rgba(15,23,42,0.14)] dark:shadow-[0_2px_10px_rgba(37,99,235,0.35)] shrink-0 transform-gpu"
      >
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{
            x: hovered ? '140%' : '-140%',
            opacity: hovered ? 0.65 : 0,
          }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-white/75 to-transparent"
        />

        <motion.span
          initial={false}
          animate={{
            rotate: hovered ? 6 : 0,
            scale: hovered ? 1.1 : 1,
          }}
          transition={{ type: 'spring', stiffness: 460, damping: 20 }}
          className="relative z-10 inline-flex items-center justify-center"
        >
          <Blueprint size={15} weight="duotone" />
        </motion.span>
      </motion.span>

      {!compact && (
        <motion.span
          initial={false}
          animate={{
            x: hovered ? 1.5 : 0,
          }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          className="text-[15px] font-bold tracking-[-0.025em] text-[#0F172A] dark:text-[#F4F4F6] whitespace-nowrap"
        >
          BriefReady
        </motion.span>
      )}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="BriefReady home"
        className="inline-flex items-center shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
      >
        {content}
      </button>
    );
  }

  return <div className="inline-flex items-center shrink-0">{content}</div>;
}

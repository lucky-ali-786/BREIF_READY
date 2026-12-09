'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

type WireframePhase = 'drawing' | 'sweeping' | 'revealed';

interface MeasuredPart {
  key: string;
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

interface MeasuredGeometry {
  width: number;
  height: number;
  parts: MeasuredPart[];
}

interface ChatboxWireframeRevealProps {
  children: ReactNode;
  className?: string;
  drawDurationMs?: number;
  sweepDurationMs?: number;
}

const GUIDE_BLEED = 12;

function parseRadius(raw: string): number {
  const num = Number.parseFloat(raw);
  return Number.isFinite(num) ? Math.min(num, 24) : 8;
}

export function ChatboxWireframeReveal({
  children,
  className = '',
  drawDurationMs = 680,
  sweepDurationMs = 620,
}: ChatboxWireframeRevealProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<WireframePhase>('drawing');
  const [geometry, setGeometry] = useState<MeasuredGeometry | null>(null);

  const measureGeometry = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const rootRect = container.getBoundingClientRect();
    if (rootRect.width < 40 || rootRect.height < 40) return;

    const nodes = container.querySelectorAll<HTMLElement>('[data-wireframe-part]');
    const parts: MeasuredPart[] = [];

    nodes.forEach((node, idx) => {
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const computed = window.getComputedStyle(node);
      const kind = node.dataset.wireframePart || 'box';

      parts.push({
        key: `${kind}-${idx}`,
        kind,
        x: Math.round((rect.left - rootRect.left) * 10) / 10,
        y: Math.round((rect.top - rootRect.top) * 10) / 10,
        width: Math.round(rect.width * 10) / 10,
        height: Math.round(rect.height * 10) / 10,
        radius: parseRadius(computed.borderRadius),
      });
    });

    setGeometry({
      width: Math.round(rootRect.width),
      height: Math.round(rootRect.height),
      parts,
    });
  }, []);

  const revealImmediately = useCallback(() => {
    setPhase((prev) => (prev === 'revealed' ? prev : 'revealed'));
  }, []);

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setPhase('revealed');
      return;
    }

    measureGeometry();
  }, [measureGeometry]);

  const isRevealed = phase === 'revealed';

  useEffect(() => {
    if (isRevealed) return;

    const container = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        measureGeometry();
      });
      observer.observe(container);
    }

    const sweepTimer = window.setTimeout(() => {
      measureGeometry();
      setPhase((current) => (current === 'drawing' ? 'sweeping' : current));
    }, drawDurationMs);

    const revealTimer = window.setTimeout(() => {
      setPhase('revealed');
    }, drawDurationMs + sweepDurationMs + 30);

    return () => {
      observer?.disconnect();
      window.clearTimeout(sweepTimer);
      window.clearTimeout(revealTimer);
    };
  }, [drawDurationMs, sweepDurationMs, measureGeometry, isRevealed]);

  const isOverlayVisible = !isRevealed;
  const width = geometry?.width ?? 0;
  const height = geometry?.height ?? 0;

  return (
    <div
      ref={containerRef}
      data-testid="chatbox-wireframe-stage"
      data-wireframe-phase={phase}
      onPointerDown={isOverlayVisible ? revealImmediately : undefined}
      onFocusCapture={isOverlayVisible ? revealImmediately : undefined}
      onKeyDownCapture={isOverlayVisible ? revealImmediately : undefined}
      className={`t-wireframe-stage flex flex-1 flex-col ${className}`}
    >
      <div
        className={`flex flex-1 flex-col ${
          phase === 'drawing'
            ? 't-wireframe-content-hidden'
            : phase === 'sweeping'
              ? 't-wireframe-content-sweeping'
              : ''
        }`}
      >
        {children}
      </div>

      {isOverlayVisible && (
        <div
          aria-hidden="true"
          data-testid="chatbox-wireframe-overlay"
          className={`pointer-events-none absolute inset-0 z-20 ${
            phase === 'sweeping' ? 't-wireframe-overlay-sweeping' : ''
          }`}
        >
          <div className="t-wireframe-surface absolute inset-0" />

          {width > 0 && height > 0 && (
            <svg
              width={width + GUIDE_BLEED * 2}
              height={height + GUIDE_BLEED * 2}
              viewBox={`${-GUIDE_BLEED} ${-GUIDE_BLEED} ${width + GUIDE_BLEED * 2} ${height + GUIDE_BLEED * 2}`}
              fill="none"
              className="absolute overflow-visible"
              style={{
                left: -GUIDE_BLEED,
                top: -GUIDE_BLEED,
                width: width + GUIDE_BLEED * 2,
                height: height + GUIDE_BLEED * 2,
              }}
            >
              <g
                stroke="var(--t-wire-guide)"
                strokeWidth="1"
                strokeDasharray="2 3"
              >
                <line x1={-GUIDE_BLEED} y1={0.5} x2={width + GUIDE_BLEED} y2={0.5} />
                <line
                  x1={-GUIDE_BLEED}
                  y1={height - 0.5}
                  x2={width + GUIDE_BLEED}
                  y2={height - 0.5}
                />
                <line x1={0.5} y1={-GUIDE_BLEED} x2={0.5} y2={height + GUIDE_BLEED} />
                <line
                  x1={width - 0.5}
                  y1={-GUIDE_BLEED}
                  x2={width - 0.5}
                  y2={height + GUIDE_BLEED}
                />
              </g>

              <rect
                x={0.5}
                y={0.5}
                width={Math.max(0, width - 1)}
                height={Math.max(0, height - 1)}
                rx={18}
                stroke="var(--t-wire-stroke-strong)"
                strokeWidth="1.25"
                strokeDasharray="4 4"
                className="t-wireframe-part"
              />

              {[
                { cx: 0.5, cy: 0.5 },
                { cx: width - 0.5, cy: 0.5 },
                { cx: 0.5, cy: height - 0.5 },
                { cx: width - 0.5, cy: height - 0.5 },
              ].map((corner, idx) => (
                <g
                  key={idx}
                  stroke="var(--t-wire-stroke-strong)"
                  strokeWidth="1.25"
                  className="t-wireframe-marker"
                  style={{ animationDelay: `${idx * 25}ms` }}
                >
                  <line x1={corner.cx - 4.5} y1={corner.cy} x2={corner.cx + 4.5} y2={corner.cy} />
                  <line x1={corner.cx} y1={corner.cy - 4.5} x2={corner.cx} y2={corner.cy + 4.5} />
                </g>
              ))}

              <text
                x={8}
                y={-5}
                fill="var(--t-wire-label)"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
                className="t-wireframe-marker tabular-nums"
              >
                {`${width} × ${height} · r18`}
              </text>

              {geometry?.parts.map((part, index) => {
                const delayMs = 30 + index * 35;

                if (part.kind === 'divider') {
                  return (
                    <g
                      key={part.key}
                      className="t-wireframe-part"
                      style={{ animationDelay: `${delayMs}ms` }}
                    >
                      <line
                        x1={part.x}
                        y1={part.y + 0.5}
                        x2={part.x + part.width}
                        y2={part.y + 0.5}
                        stroke="var(--t-wire-stroke)"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                    </g>
                  );
                }

                if (part.kind === 'textarea') {
                  const line1Width = Math.min(part.width * 0.78, 430);
                  const line2Width = Math.min(part.width * 0.52, 290);
                  const line3Width = Math.min(part.width * 0.3, 175);
                  return (
                    <g key={part.key}>
                      <rect
                        x={part.x}
                        y={part.y}
                        width={part.width}
                        height={part.height}
                        rx={8}
                        stroke="var(--t-wire-guide)"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                        className="t-wireframe-part"
                        style={{ animationDelay: `${delayMs}ms` }}
                      />
                      <line
                        x1={part.x + 2}
                        y1={part.y + 14}
                        x2={part.x + 2 + line1Width}
                        y2={part.y + 14}
                        stroke="var(--t-wire-stroke)"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                        className="t-wireframe-part"
                        style={{ animationDelay: `${delayMs + 30}ms` }}
                      />
                      <line
                        x1={part.x + 2}
                        y1={part.y + 34}
                        x2={part.x + 2 + line2Width}
                        y2={part.y + 34}
                        stroke="var(--t-wire-stroke)"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                        className="t-wireframe-part"
                        style={{ animationDelay: `${delayMs + 65}ms` }}
                      />
                      <line
                        x1={part.x + 2}
                        y1={part.y + 54}
                        x2={part.x + 2 + line3Width}
                        y2={part.y + 54}
                        stroke="var(--t-wire-guide)"
                        strokeWidth="1.5"
                        strokeDasharray="3 4"
                        className="t-wireframe-part"
                        style={{ animationDelay: `${delayMs + 100}ms` }}
                      />
                    </g>
                  );
                }

                const isPrimary = part.kind === 'submit';

                return (
                  <g
                    key={part.key}
                    className="t-wireframe-part"
                    style={{ animationDelay: `${delayMs}ms` }}
                  >
                    <rect
                      x={part.x + 0.5}
                      y={part.y + 0.5}
                      width={Math.max(0, part.width - 1)}
                      height={Math.max(0, part.height - 1)}
                      rx={part.radius}
                      stroke={
                        isPrimary
                          ? 'var(--t-wire-stroke-strong)'
                          : 'var(--t-wire-stroke)'
                      }
                      strokeWidth={isPrimary ? '1.25' : '1'}
                      strokeDasharray={isPrimary ? '4 3' : '3 3'}
                      fill={
                        isPrimary ? 'var(--t-wire-guide)' : 'transparent'
                      }
                    />
                    {part.kind === 'channel' && (
                      <line
                        x1={part.x + part.width * 0.54}
                        y1={part.y + 4}
                        x2={part.x + part.width * 0.54}
                        y2={part.y + part.height - 4}
                        stroke="var(--t-wire-guide)"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    )}
                    {part.kind === 'project-type' && (
                      <>
                        <line
                          x1={part.x + part.width * 0.24}
                          y1={part.y + 4}
                          x2={part.x + part.width * 0.24}
                          y2={part.y + part.height - 4}
                          stroke="var(--t-wire-guide)"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                        <line
                          x1={part.x + part.width * 0.56}
                          y1={part.y + 4}
                          x2={part.x + part.width * 0.56}
                          y2={part.y + part.height - 4}
                          stroke="var(--t-wire-guide)"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                        <line
                          x1={part.x + part.width * 0.78}
                          y1={part.y + 4}
                          x2={part.x + part.width * 0.78}
                          y2={part.y + part.height - 4}
                          stroke="var(--t-wire-guide)"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                      </>
                    )}
                    {isPrimary && (
                      <>
                        <line
                          x1={part.x + 14}
                          y1={part.y + part.height / 2}
                          x2={part.x + part.width - 28}
                          y2={part.y + part.height / 2}
                          stroke="var(--t-wire-stroke-strong)"
                          strokeWidth="1.25"
                          strokeDasharray="3 3"
                        />
                        <circle
                          cx={part.x + part.width - 15}
                          cy={part.y + part.height / 2}
                          r={4.5}
                          stroke="var(--t-wire-stroke-strong)"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      )}

      {phase === 'sweeping' && (
        <div
          aria-hidden="true"
          data-testid="chatbox-wireframe-scanline"
          className="t-wireframe-scanline z-30"
        />
      )}
    </div>
  );
}

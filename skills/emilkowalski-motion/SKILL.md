---
name: emilkowalski-motion
description: Tactile micro-interactions, physically grounded CSS transitions, interruptible tab/drawer motion, and accessible feedback loops.
---

## Core Principles
1. Fast, restrained motion: Keep UI transitions between 160ms and 260ms using `cubic-bezier(0.22, 1, 0.36, 1)` for panels, drawers, and workspace reveals, and `cubic-bezier(0.32, 0.72, 0, 1)` for sliding tab pills. Avoid bouncy or sluggish springs.
2. Tactile feedback: Give interactive buttons, preset pills, and send/copy controls subtle press compression (`active:scale-[0.98] transition-transform duration-100`).
3. Compositor-safe animation: Animate `transform`, `opacity`, and `clip-path` only. Do not animate `width`, `height`, or layout box properties in ways that cause jitter.
4. Interruptible state switching: Rapidly switching tabs (`Evidence Review`, `Decision Map`, `Reply & Send`, `Draft Brief`) or clicking different quote proofs must immediately retarget without queuing laggy animations.
5. Non-blocking feedback: Display crisp bottom-right toasts with Phosphor icons for Copy, Email Sent, WhatsApp Sent, and Brief v2 upgrades without shifting layout.
6. Accessibility: Honor `@media (prefers-reduced-motion: reduce)` by collapsing transforms to quiet opacity fades, and keep high-contrast `focus-visible:ring-2 focus-visible:ring-blue-600/40` rings on every interactive control.

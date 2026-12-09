---
name: transitions-ui-generation
description: Agentic wireframe skeleton reveal runtime that draws dotted architectural wireframes from real component geometry and transitions into live bluish-white UI with a live monospace step log.
---

## Modes & Variants
* `skeleton`: Renders a crisp dotted architectural blueprint wireframe matching the exact layout geometry of each target bento tile or review card before revealing live UI.
* `skeleton-texts`: Draws animated dotted lines through text rows paired with a compact live agent step log inside the chat/workspace (`01 Masking PII locally...` -> `02 Scanning Hinglish lexicon & chrono dates...` -> `03 Extracting structured items via Gemini...` -> `04 Verifying verbatim quotes in code...`).
* Variants supported by `AgenticSkeletonReveal`:
  * `ui` (default): Card/tile dotted wireframe resolving into a crisp white bordered panel.
  * `text`: Headline dotted outline trace resolving into deep slate ink.
  * `small-text`: Dotted horizontal line running across metadata/body rows before resolving into readable text.
  * `auto`: Staggers `ui`, `text`, and `small-text` inside one container at 45ms-65ms intervals.

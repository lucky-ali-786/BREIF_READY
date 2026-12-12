# BriefReady: Testing and Verification Guide

This document outlines the automated test suite, end-to-end functional walkthrough, and edge-case reliability checks for BriefReady. All core workflows can be verified locally without configuring external email or database credentials.

---

## 1. Automated Verification Suite

Run the unit and integration test suite, static type check, and production build from the repository root:

```bash
npm install
npm test
npx tsc --noEmit
npm run build
```

### Automated Test Coverage

| Test Suite | Functional Area | Key Verified Behaviors |
| :--- | :--- | :--- |
| `tests/quoteLockVerifier.test.ts` | Quote-Lock Verification | Exact substring indexing, hallucination rejection, Hinglish vague-phrase downgrades (`jaldi chahiye`, `keep it simple`), and prompt-injection filtering. |
| `tests/emailReplyCleaner.test.ts` | Email Thread Sanitization | Removal of Gmail, Apple Mail, and Outlook quoted reply chains, mobile signatures, and unsafe HTML or script tags. |
| `tests/shorthandResolver.test.ts` | Shorthand Reply Parsing | Deterministic resolution of compact reply formats (`1a 2b`, `1a, 2b`, `1-a 2-b`, `Q1: a`) with false-positive guards for URLs and hex strings. |
| `tests/replyLinks.test.ts` | Client Reply Links | 24-hour link creation, PII scrubbing, deterministic option-to-decision mapping, single-use submission enforcement, and HTTP `404` / `409` / `410` states. |
| `tests/mediaIntake.test.ts` | Multimodal Intake | Audio and image MIME normalization, file-type validation, 4 MB payload ceiling enforcement, and empty-transcript handling. |
| `tests/customTemplates.test.ts` | Custom Checklist Builder | One-click starter presets (Video Editing, E-commerce Store), duplicate key and name checks, JSON export/import validation, and safe fallback on template deletion. |
| `tests/scopeRisks.test.ts` | Scope-Creep Risk Analysis | Deterministic alerts (confirmed deadline without content owner, uncapped revisions, unconfirmed budget, unresolved vague terms) and boundary clause generation. |
| `tests/projectsStore.test.ts` | Multi-Project Local Store | Project creation, switching, renaming, deletion, legacy session migration, and JSON backup import/export merging. |
| `tests/reliabilityEdgeCases.test.ts` | Reliability and Recovery | Corrupted `localStorage` recovery, zero-hallucination handling on nonsense input, 5,000-character limit enforcement, and idempotent v2 merges. |

---

## 2. End-to-End Functional Walkthrough (Zero External Keys Required)

Use the steps below to verify the complete workflow locally in under two minutes.

### Step 1: Launch Locally
1. Run `npm run dev` and open `http://localhost:3000`.
2. **Expected Result:** The workspace loads cleanly with no console errors, displaying the guided sidebar (`1. Review` through `4. Final Brief`) and a structured empty state with sample project triggers.

### Step 2: Custom Checklist Builder
1. Click **+ Custom** next to the project type selector in the sidebar.
2. Click **Add** on **Video Editing** or **E-commerce Store**, or create a new custom template and export its JSON configuration.
3. **Expected Result:** The template appears immediately in the project type selector and persists across page reloads.

### Step 3: Multimodal Input and Bad-Input Guard
1. In the Stage 01 message composer, inspect the **Voice Note**, **Record Mic**, and **Chat Screenshot** controls (or paste an image directly using `Ctrl+V`).
2. Enter `hello test 12345` into the composer and click **Build brief**.
3. **Expected Result:** No requirements are fabricated; the workspace displays a clear notice confirming `0` verified items were found in the input.

### Step 4: Core Extraction, Quote-Lock, and Prompt-Injection Defense
1. Select **Cafe Website (Hinglish)** from the sample projects in the sidebar.
2. In **1. Review**, click any confirmed or unclear item.
3. Select **Prompt-Injection Test** to verify adversarial input handling.
4. **Expected Result:** Clicking an item scrolls to and highlights the exact verbatim quote in the client message. In the prompt-injection sample, injected instructions are rejected and never promoted to `Confirmed`.

### Step 5: Interactive 30-Second Client Reply Link to Brief v2
1. Open **3. Reply & Send** and keep **Include Interactive 30-Second Reply Link** enabled.
2. Click **Generate 30-Second Reply Link**, then click **Open Client View (Test)** to open `/reply/[code]` in a second browser tab.
3. Select `a` / `b` choices on two or more questions, optionally add a short note, and click **Send My Answers**.
4. Return to the main workspace tab, click **Check Reply Link**, and click **Apply to Brief v2**.
5. **Expected Result:** The sidebar status indicator updates to ready, answered gaps flip to `Confirmed` (`Resolved in v2`) with verbatim proof, and the brief advances from `v1` to `v2`.

### Step 6: Audit Trail, Scope Risks, and Scope PDF Export
1. Open **4. Final Brief**.
2. Expand **What Changed (v1 -> v2)** and review the **Scope-Creep Risk Alerts & Recommended Boundary Clauses** panel.
3. Click **Export Scope PDF** and **Download Markdown (.md)**.
4. **Expected Result:** The audit trail lists each resolved item with its `Reply Link` source and proof. The print preview formats cleanly as an A4 Client Scope Agreement with app navigation hidden, and the `.md` file downloads cleanly.

### Step 7: Multi-Project Switching and Backup
1. Open **My Projects** in the sidebar, create a second project, switch back to the first brief, and refresh the page.
2. Export a `.json` backup, delete one project, and re-import the backup file.
3. **Expected Result:** Each project retains its independent state (`v1`/`v2`, readiness score, and reply link), and importing the backup restores deleted entries without duplicating existing IDs.

---

## 3. Reliability and Edge-Case Verification Matrix

| Category | Test Action | Expected Behavior |
| :--- | :--- | :--- |
| **Empty Input** | Click **Build brief** with an empty box or fewer than 10 characters. | Blocks the API request and displays an inline helper message. |
| **Length Boundary** | Paste text exceeding 5,000 characters. | Live character counter flags the limit and prevents oversized payloads. |
| **Unsupported Media** | Drop or upload a `.pdf` file or an audio file larger than 4 MB. | Rejects the file cleanly with an inline validation message (HTTP `415` / `413` server guard). |
| **Duplicate Submission** | Reopen a previously submitted `/reply/[code]` URL and attempt to submit again. | Displays an "Already Answered" state; server blocks overwrites with HTTP `409`. |
| **Repeated Clicks** | Rapidly double-click **Build brief**, **Generate 30-Second Reply Link**, or **Apply to Brief v2**. | Active buttons lock while in-flight, preventing duplicate API calls or duplicate v2 changelog entries. |
| **Mid-Request Switch** | Start an analysis on Project A and immediately switch to Project B. | Cancels the in-flight request via `AbortController` so stale responses do not overwrite Project B. |
| **100% Settled Brief** | Resolve all open checklist items and open **3. Reply & Send**. | Displays a settled confirmation state with a direct link to **4. Final Brief** instead of an empty form. |

---

## 4. Optional Live-Environment Checks (Configured `.env.local` / Vercel)

When `GEMINI_API_KEY`, `MONGODB_URI`, `NEXT_PUBLIC_APP_URL`, and Gmail `SMTP_*` / `IMAP_*` variables are configured:

1. **Multimodal Transcription:** Upload a short `.ogg`/`.mp3` voice note, record a 5-second Hinglish requirement with **Record Mic**, or paste a WhatsApp chat screenshot (`Ctrl+V`). Confirm verbatim text lands in the Stage 01 box for human review before extraction.
2. **Email Delivery and IMAP Reply Sync:** Send follow-up questions to a test inbox, verify the email includes both the `[BR-XXXX]` subject tag and the live `/reply/[code]` button, reply with shorthand text (for example, `1a, 2b`), and click **Check Email Reply** to confirm automated v2 resolution.
3. **MongoDB Persistence:** Confirm generated reply links resolve across different browser sessions or mobile devices using the deployed `NEXT_PUBLIC_APP_URL` domain.
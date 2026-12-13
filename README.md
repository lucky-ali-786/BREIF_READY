<div align="center">

# 📋 BriefReady

**Turn messy English & Hinglish client chats, voice notes, and screenshots into verified project briefs.**

[![Live App](https://img.shields.io/badge/Live%20App-Vercel-1D4ED8?style=for-the-badge&logo=vercel&logoColor=white)](https://brief-ready-nine-olive.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Google Gemini](https://img.shields.io/badge/Gemini%20API-Multimodal%20%26%20Extraction-1D4ED8?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20Operational-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest%209%20Suites-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](./TESTING.md)
[![Documentation](https://img.shields.io/badge/Docs-Technical%20PDF%20V2.0-2563EB?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/file/d/1F5Kp7cv8V7lbm8gu99T-PEt68J4URS4L/view)

> **Core Philosophy:** *"AI proposes, deterministic code decides, and the human remains the author."*

🚀 **[Open Live App](https://brief-ready-nine-olive.vercel.app)** · 📖 **[Technical Documentation PDF (V2.0)](https://drive.google.com/file/d/1F5Kp7cv8V7lbm8gu99T-PEt68J4URS4L/view)** · 🧪 **[Testing & Verification Guide (`TESTING.md`)](./TESTING.md)**

</div>

---

## 📑 Table of Contents

- [🎯 The Problem](#-the-problem)
- [📚 Technical Documentation](#-technical-documentation)
- [✨ Key Features](#-key-features)
- [🏗️ System Architecture](#️-system-architecture)
- [🔄 The 5-Stage Pipeline & Brief v2 Loop](#-the-5-stage-pipeline--brief-v2-loop)
- [🔒 Privacy & Security Design](#-privacy--security-design)
- [🛠️ Tech Stack](#️-tech-stack)
- [📁 Project Structure](#-project-structure)
- [🚀 Getting Started](#-getting-started)
- [🧪 Running Tests](#-running-tests)
- [☁️ Deployment on Vercel](#️-deployment-on-vercel)
- [⚠️ Known Limitations](#️-known-limitations)
- [🗺️ Next-Step Technical Roadmap](#️-next-step-technical-roadmap)
- [👥 Authors](#-authors)
- [📄 License](#-license)

---

## 🎯 The Problem

Freelancers, small studios, and students rarely receive clean project documents. Most client projects start with short, informal messages, voice notes, or screenshots on WhatsApp, Instagram, or email, often mixing English and Hinglish:

> *"Need a modern website for my cafe. Menu, table booking, and Insta photos chahiye. Make it like Zomato, jaldi chahiye, budget tight hai."*

Starting work from a message like this usually leads to confusion, unpaid extra work, and missed deadlines. On the other hand, asking a normal AI chatbot to write a brief often invents details the client did not agree to.

**BriefReady** separates clear facts, unclear phrases, and missing decisions, backs every confirmed requirement with an exact quote from the client, and closes open gaps in 30 seconds before work begins.

---

## 📚 Technical Documentation

For a complete walkthrough of the system design, Round 3 improvements, pipeline flow, security model, testing matrix, and roadmap:

- 📄 **[BriefReady: Complete Technical Documentation & Architecture V2.0 (PDF)](https://drive.google.com/file/d/1F5Kp7cv8V7lbm8gu99T-PEt68J4URS4L/view)**
- 🧪 **[Automated & Manual Verification Guide (`TESTING.md`)](./TESTING.md)**

---

## ✨ Key Features

### Core Extraction & Verification
- **🔒 Local-First PII Masking:** Phone numbers, emails, and Indian UPI IDs are masked inside your browser before text reaches the server. Client contact details stay on your device.
- **✅ Quote-Lock Verification:** AI proposes items, while deterministic code checks every quote against the original message and calculates exact character offsets. Unverified guesses are marked `Missing` instead of `Confirmed`.
- **🗣️ English & Hinglish Clarity Scan:** A built-in rule list catches vague phrases like *"modern"*, *"simple"*, *"jaldi chahiye"*, *"ASAP"*, and *"budget tight"* without waiting for AI.
- **🛡️ Built-In Fallback Protection:** Fails over from primary Gemini Flash to Flash-Lite on rate limits, and falls back to local Rules-Only mode if the API key is missing or unavailable.

### Multimodal Input & Client Reply Loop
- **🎙️ Voice Note, Live Mic & Screenshot Intake:** Upload client voice notes (`.ogg`, `.opus`, `.mp3`, `.m4a`, `.wav`, `.webm`), record live audio in the browser using `MediaRecorder` (up to 60s), or upload, drag-and-drop, and `Ctrl+V` paste chat screenshots. Gemini extracts verbatim English/Hinglish text for human review before running local PII masking and Quote-Lock. Works independently of the WhatsApp API.
- **🔗 Interactive 30-Second Client Reply Link (`/reply/[code]`):** Generates a temporary, mobile-friendly reply page (24-hour TTL in MongoDB Atlas with in-memory local fallback) embedded inside follow-up emails and WhatsApp drafts. Clients tap `a / b / c` choices or add short notes in 30 seconds, updating the brief to **v2** automatically. Includes a one-click **Open Client View (Test)** button.
- **📧 Automated Email & Gmail IMAP Sync:** Sends follow-up questions via **Nodemailer** (Gmail SMTP) with a `[BR-XXXX]` tag and interactive reply button, and fetches client replies from Gmail via **imapflow** with quoted-history stripping.
- **⚡ Shorthand Reply Resolver (`1a 2b`):** Deterministic code maps short replies like `1a, 2b` back to the exact sent question options and upgrades the brief to **v2**.
- **💬 Optional Manual-First WhatsApp:** Paste chats, import WhatsApp `.txt` exports locally, or open pre-filled `wa.me` drafts from your own number (with optional Meta Cloud API webhook routes).

### Custom Templates, Risk Protection & Multi-Project Workspace
- **🧩 Custom Checklist Builder (`+ Custom`):** Go beyond built-in **Website**, **App**, and **Logo** checklists. Install one-click starter presets (**Video Editing**, **E-commerce Store**), create/edit/delete custom checklists, and export or import templates as Zod-validated JSON.
- **🚨 Deterministic Scope-Creep Risk Alerts & v1 -> v2 Diff Log:** Pure code rules flag risky gaps (such as a fixed deadline without a content owner or uncapped revisions), generate **Recommended Boundary Clauses**, and track a full **What Changed (v1 -> v2)** audit log.
- **📄 Client-Ready Scope PDF & Markdown Export:** Export an A4 print-ready Scope Agreement (`window.print()` vector layout) with confirmed requirements, verbatim quote proofs, v1 -> v2 audit trail, open risks ("Out of Scope Until Confirmed"), and a client sign-off block, or download as `.md`.
- **🗂️ Local Multi-Project Switcher ("My Projects"):** Manage multiple client briefs in one browser with search, `v1`/`v2` and readiness badges, inline rename/delete, `AbortController` switch safety, and `.json` backup export/import with zero login wall.

---

## 🏗️ System Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        CLIENT BROWSER (LOCAL-FIRST)                        │
│                                                                            │
│  [01. Text / .txt / Voice / Live Mic / Screenshot (Ctrl+V & Compression)]  │
│        │                                                                   │
│        ├──► (Audio/Image) ──► POST /api/ingest-media ──► Verbatim Text     │
│        ▼                                                                   │
│  [Regex PII Masker] ──► [My Projects + Custom Templates (localStorage)]    │
│        │                                                                   │
│  [05. 4-Step Workspace: Review -> Checklist -> Reply & Send -> Final Brief]│
│   • Click-to-highlight quotes         • Scope-Creep Risks & v1->v2 Diff    │
│   • 30s Reply Link + Test View        • A4 Scope PDF & .md Export          │
└────────┼───────────────────────────────▲───────────────────────────────────┘
         │ Masked Text + Active Map      │ Verified JSON + Quote Offsets
         ▼                               │
┌────────┴───────────────────────────────┴───────────────────────────────────┐
│                   NEXT.JS APP ROUTER ON VERCEL (NODE.JS)                   │
│                                                                            │
│  [02. Deterministic Rule Scan] ──► Hinglish Lexicon + chrono-node + Maps   │
│                 │                                                          │
│                 ▼                                                          │
│  [03. AI Extraction & Guardrails] ──► Rate Limit + XML Tags + Zod Schema   │
│                 │                                                          │
│                 ▼                                                          │
│  [04. Quote-Lock Verifier] ──► Exact Substring Match + Status Assignment   │
└──────────┬──────────────────────────────┬──────────────────────────┬───────┘
           │                              │                          │
           ▼                              ▼                          ▼
 ┌───────────────────┐         ┌────────────────────┐      ┌──────────────────┐
 │ Google Gemini API │         │   MongoDB Atlas    │      │  Reply Channels  │
 │ • Flash + Lite    │         │ (Operational Only) │      │ • /reply/[code]  │
 │   failover        │         │ • IP Rate Limits   │      │ • Gmail SMTP/IMAP│
 │ • Multimodal OCR  │         │ • 24h TTL Reply    │      │ • WhatsApp wa.me │
 │   & Audio         │         │   Sessions (No PII)│      │                  │
 └───────────────────┘         └────────────────────┘      └──────────────────┘
```

---

## 🔄 The 5-Stage Pipeline & Brief v2 Loop

| Stage | Name | What Happens | Engine |
| :---: | :--- | :--- | :--- |
| **01** | **Multimodal Input & PII Masker** | Accepts pasted text, WhatsApp `.txt` exports, uploaded voice notes, live mic recordings, or pasted/uploaded chat screenshots (`/api/ingest-media`). Masks phones, emails, and UPI IDs locally into tokens like `[PHONE_1]` and `[EMAIL_1]`. | Browser Regex (`lib/piiMasker.ts`) + `/api/ingest-media` |
| **02** | **Deterministic Rule Scan** | Flags vague English/Hinglish phrases, parses dates via `chrono-node`, detects project type, and loads the built-in or custom checklist. | Pure TypeScript (`lib/pipeline/ruleScan.ts`) |
| **03** | **AI Extraction & Guardrails** | Wraps client text inside `<untrusted_client_message>` tags, enforces IP rate limits and 5,000-char bounds, extracts structured JSON with quotes, and validates with Zod. | Gemini API + Zod (`app/api/extract/route.ts`) |
| **04** | **Quote-Lock Verifier** | Verifies every proposed quote against raw text, calculates character offsets, and assigns `Confirmed`, `Unclear`, or `Missing` labels in code. | Pure TypeScript (`lib/pipeline/quoteLockVerifier.ts`) |
| **05** | **Review, Reply Link & Scope PDF** | Runs the 4-step workspace (`1. Review` -> `2. Checklist` -> `3. Reply & Send` -> `4. Final Brief`), collects client answers via `/reply/[code]`, Email/IMAP, or manual paste, computes Scope-Creep Risks + v1->v2 diff, and exports A4 Scope PDF. | Next.js UI + Reply Links + Nodemailer + `imapflow` |

### 🔁 How Brief v1 Updates to Brief v2

1. **Generate & Send Questions:** Select open items in **3. Reply & Send**. BriefReady creates a 24-hour `/reply/[code]` link and embeds it in your Email (with a `[BR-XXXX]` subject tag) or WhatsApp draft.
2. **Client Replies in 30 Seconds:** The client opens `/reply/[code]` on mobile or desktop and taps `a / b / c` choices (or replies via email/WhatsApp using shorthand like `1a, 2b`).
3. **Deterministic v2 Merge:** Click **Check Reply Link** (or **Check Email Reply**) and **Apply to Brief v2**. Selected options map deterministically by `decisionKey`, free-text notes pass through Stages 02–04 and Quote-Lock, answered items flip to **`Confirmed (Resolved in v2)`**, and every change is logged in **What Changed (v1 -> v2)**.

---

## 🔒 Privacy & Security Design

| Protection Layer | How It Works |
| :--- | :--- |
| **🛡️ Client-Side PII Masking** | Phones, emails, and UPI IDs are masked in the browser before `/api/extract` is called. The unmask map stays in local browser state to pre-fill your send form. |
| **🚫 Zero Raw Message Persistence** | Client chats, projects, and custom templates stay in browser `localStorage` (with JSON backup export). MongoDB Atlas stores only operational IP rate-limit counters and 24-hour auto-expiring `reply_sessions` containing question labels and answers—no raw client chats, phone numbers, emails, or UPI IDs. |
| **🎙️ Ephemeral Media Processing** | Uploaded voice notes, live mic recordings, and screenshots are processed in memory by `/api/ingest-media` (strict 4 MB ceiling and MIME validation) and are not written to disk or cloud storage. |
| **🧱 Prompt-Injection Defense** | Client text is wrapped inside `<untrusted_client_message>` XML tags, capped at 5,000 characters, and screened for instruction-override attempts before extraction. |
| **🔐 Server-Side Secrets & Sanitization** | `GEMINI_API_KEY`, `SMTP_PASS`, `MONGODB_URI`, and optional WhatsApp tokens stay server-side. Imported files, email templates, and client reply notes are sanitized with `DOMPurify` and HTML-escaping helpers. |

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend & Framework** | Next.js (App Router), React, TypeScript, Tailwind CSS v4 |
| **Design & Typography** | Bluish-and-white Swiss UI (`#F8FAFC`, `#1D4ED8`), `Newsreader` (editorial headings), `Plus Jakarta Sans` (UI/body), `IBM Plex Mono` (metadata), `@phosphor-icons/react` |
| **AI & Multimodal** | Google Gemini API (`@google/genai`) for extraction + audio/image transcription, Zod, `chrono-node`, `DOMPurify`, Browser `MediaRecorder` |
| **Operational Store & Limits** | MongoDB Atlas (TTL `reply_sessions` + `RateLimiterMongo` via `rate-limiter-flexible`, with automatic in-memory fallback) |
| **Email & Reply Sync** | Nodemailer (Gmail SMTP App Password), `imapflow`, `mailparser` |
| **PDF & Local Persistence** | Native Vector A4 Print CSS (`window.print()`), Versioned Zod-checked `localStorage` (`My Projects` + Custom Templates) |
| **Testing & Hosting** | Vitest (9 test suites), Vercel Serverless Functions |

---

## 📁 Project Structure

```text
BREIF_READY/
├── app/
│   ├── api/
│   │   ├── extract/route.ts             # Stage 02-04 extraction & guardrail API
│   │   ├── ingest-media/route.ts        # Voice note, live mic & screenshot intake API
│   │   ├── reply-links/
│   │   │   ├── route.ts                 # POST create 24h interactive reply session
│   │   │   └── [code]/route.ts          # GET poll / POST single-use client submission
│   │   ├── send-email/route.ts          # Nodemailer SMTP sender with [BR-XXXX] tag
│   │   ├── email/check-reply/route.ts   # Gmail IMAP reply fetcher (imapflow)
│   │   └── whatsapp/                    # Optional Meta Cloud API & webhook routes
│   ├── reply/[code]/page.tsx            # Standalone mobile-first 30s client reply page
│   ├── globals.css                      # Theme tokens + A4 @media print rules
│   ├── layout.tsx                       # Fonts (Newsreader, Plus Jakarta Sans, IBM Plex Mono)
│   └── page.tsx                         # Main workspace entry
├── components/
│   ├── BriefReadyWorkspace.tsx          # 4-step split workspace & sidebar controller
│   ├── ProjectsPanel.tsx                # Local "My Projects" switcher & JSON backup
│   ├── TemplateBuilderModal.tsx         # Custom checklist CRUD & starter presets
│   ├── ScopePdfView.tsx                 # Printable A4 Client Scope Agreement view
│   ├── WorkspaceErrorBoundary.tsx       # Recovery error boundary
│   ├── AgenticSkeletonReveal.tsx        # Wireframe transition reveal
│   └── WhatsAppConnectModal.tsx         # Optional manual/API WhatsApp guide
├── data/
│   ├── decisionMaps.json                # Built-in 10-point checklists (Website, App, Logo)
│   └── vaguenessLexicon.json            # English & Hinglish vague phrase list
├── lib/
│   ├── piiMasker.ts                     # Browser-side regex PII masker
│   ├── guardrails.ts                    # Input limits & injection filtering
│   ├── projectsStore.ts                 # Multi-project local store + backup/migration
│   ├── customTemplates.ts               # Custom checklist store & starter presets
│   ├── replyLinksStore.ts               # MongoDB 24h TTL store + in-memory fallback
│   ├── mailer.ts                        # Cached Nodemailer transporter
│   ├── emailReplyCleaner.ts             # Strips quoted email history & signatures
│   ├── whatsappParser.ts                # Android/iOS WhatsApp .txt parser
│   ├── whatsappLink.ts                  # Normalized wa.me URL builder
│   ├── mongodb.ts                       # Cached MongoDB Atlas operational client
│   └── pipeline/
│       ├── ruleScan.ts                  # Stage 02 deterministic scanner
│       ├── schemas.ts                   # Zod schemas for strict JSON output
│       ├── quoteLockVerifier.ts         # Stage 04 substring & offset verifier
│       ├── shorthandResolver.ts         # Deterministic 1a / 2b reply resolver
│       ├── scopeRisks.ts                # Deterministic risk alerts & boundary clauses
│       └── replyLoop.ts                 # Brief v1 -> v2 merge & diff audit log
├── tests/                               # 9 Vitest suites (core, Round 3, reliability)
├── TESTING.md                           # Full automated & manual verification guide
└── .env.example
```

---

## 🚀 Getting Started

### 📋 Prerequisites

- **Node.js 20+** and **npm**
- *(Recommended)* A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/) for AI extraction and voice/screenshot transcription
- *(Optional)* **MongoDB Atlas** cluster (for persistent TTL Reply Links and IP rate limits) and a **Gmail App Password** (for direct SMTP sending and IMAP reply sync)

> 💡 **Zero-Key Local Mode:** You can clone and test Rules-Only analysis, local PII masking, Custom Templates, My Projects, Interactive Reply Links (in-memory store), and Scope PDF Export immediately without setting any external credentials.

### 1️⃣ Clone and Install

```bash
git clone https://github.com/lucky-ali-786/BREIF_READY.git
cd BREIF_READY
npm install
```

### 2️⃣ Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in the keys you need:

```env
# --- Quick Local Run (Minimal) ---
GEMINI_API_KEY="your_gemini_api_key"

# --- Full Production Features (Optional) ---
# Public app origin used when generating /reply/[code] links
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# MongoDB Atlas (Operational IP rate limits + 24h TTL Reply Links; falls back to memory if blank)
MONGODB_URI="mongodb+srv://<user>:<pass>@cluster.mongodb.net/briefready"

# Free Email Sending: Gmail SMTP + 16-char Google App Password (no spaces)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="your_email@gmail.com"
SMTP_PASS="your_16_char_gmail_app_password"
SMTP_FROM="BriefReady <your_email@gmail.com>"

# Free Automatic Email Reply Sync (reuses SMTP_USER and SMTP_PASS)
IMAP_HOST="imap.gmail.com"
IMAP_PORT="993"

# Optional: Meta WhatsApp Cloud API (Leave blank to use Manual wa.me Mode)
WHATSAPP_ACCESS_TOKEN=""
WHATSAPP_PHONE_NUMBER_ID=""
WHATSAPP_VERIFY_TOKEN=""
WHATSAPP_APP_SECRET=""
WHATSAPP_GRAPH_VERSION="v22.0"
```

> **📧 Gmail Setup Note:** Enable **IMAP access** in Gmail under **Settings → See all settings → Forwarding and POP/IMAP**, and remove any spaces from your 16-character Google App Password before pasting it into `SMTP_PASS`.

### 3️⃣ Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Running Tests

Run the full automated verification suite (9 Vitest test files), TypeScript check, and production build:

```bash
npm test
npx tsc --noEmit
npm run build
```

For a step-by-step manual walkthrough covering all features, bad inputs, empty states, and edge cases, see **[`TESTING.md`](./TESTING.md)**.

### 💡 Quick Sample Test (English + Hinglish)

Paste this message (or click **Cafe Website (Hinglish)** in the sidebar) to test PII masking, Hinglish vagueness flags, Decision Map gaps, and Scope-Creep Risk Alerts in one run:

```text
Hi bhai, need a modern website for my cafe in Pune. Menu, table booking, and our Instagram photos gallery chahiye. Design keep it clean and make it like Zomato thoda premium feel. Jaldi chahiye, can we go live before 25 Dec? Budget tight hai abhi. Call me on +91 9876543210 or mail details to client@example.com (UPI: client@okaxis).
```

Then generate a **30-Second Reply Link**, click **Open Client View (Test)**, tap 2–3 choices, and return to apply **Brief v2** and export the **Scope PDF**.

---

## ☁️ Deployment on Vercel

1. Push your repository to GitHub.
2. Import the repository in the [Vercel Dashboard](https://vercel.com/).
3. Add your environment variables under **Project Settings → Environment Variables** (enter raw values without surrounding quotes, and set `NEXT_PUBLIC_APP_URL` to `https://brief-ready-nine-olive.vercel.app` with no trailing slash).
4. In MongoDB Atlas **Network Access**, allow `0.0.0.0/0` so Vercel serverless functions can reach your cluster.
5. Click **Deploy** (redeploy once if you update `NEXT_PUBLIC_APP_URL` after the first build).

---

## ⚠️ Known Limitations

- **Single Configured Gmail Inbox:** Automated SMTP sending and IMAP reply checking currently use one configured Gmail App Password rather than per-user OAuth login, and IMAP matching expects the client to keep the `[BR-XXXX]` subject tag or reply in the same thread.
- **Browser-Local Multi-Project Storage:** Saved projects and custom templates live in browser `localStorage` to preserve zero-storage privacy; cross-device transfer currently works via manual `.json` backup export/import.
- **Serverless Media Payload Cap:** Voice notes and screenshots are capped at 4 MB per upload (large screenshots are compressed client-side first) to stay within Vercel's serverless request body limits.
- **Optional WhatsApp Webhooks:** Two-way automated WhatsApp replies remain disabled until Meta Business Cloud API credentials are configured; manual `.txt` import, screenshots/voice uploads, and `wa.me` links work out of the box.

---

## 🗺️ Next-Step Technical Roadmap

1. **Per-User Gmail & Outlook OAuth2 Sync:** Replace shared SMTP/IMAP credentials with individual OAuth2 connections so freelancers send follow-ups and sync replies directly from their own work inbox.
2. **Optional Encrypted Cross-Device Sync:** Add opt-in account sync using client-side encryption so multi-project workspaces and custom checklists sync across laptop and mobile without exposing plaintext client chats to the server.
3. **PDF & DOCX RFP Intake:** Extend Stage 01 multimodal parsing to extract requirements and quote anchors from multi-page client RFPs and design briefs alongside chats, screenshots, and voice notes.
4. **Verifiable Client Sign-Off Hash:** Upgrade the `/reply/[code]` completion flow with an optional client approval step that timestamps and hashes the locked v2 Scope PDF for lightweight dispute protection.

---

## 👥 Authors

- **Lucky Ali** — [GitHub](https://github.com/lucky-ali-786) · [LinkedIn](https://linkedin.com/in/lucky-ali-82b499331)
- **Keshav Aryan**

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).

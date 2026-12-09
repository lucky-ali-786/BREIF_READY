<div align="center">

# 📋 BriefReady

**Turn messy English & Hinglish client chats into verified project briefs.**

[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Google Gemini](https://img.shields.io/badge/Gemini%20API-AI%20Extraction-1D4ED8?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20Operational-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)
[![Documentation](https://img.shields.io/badge/Docs-Technical%20PDF-2563EB?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/file/d/1sRC1ZdyBnneonZWfo64dwt9Ps-Z2PD5f/view?usp=sharing)

> **Core Philosophy:** *"AI proposes, deterministic code decides, and the human remains the author."*

📖 **[Read the Full Technical Documentation (PDF)](https://drive.google.com/file/d/1sRC1ZdyBnneonZWfo64dwt9Ps-Z2PD5f/view?usp=sharing)**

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
- [👥 Authors](#-authors)
- [📄 License](#-license)

---

## 🎯 The Problem

Freelancers, small studios, and students rarely receive clean project documents. Most client projects start with short, informal messages on WhatsApp or email, often mixing English and Hinglish:

> *"Need a modern website for my cafe. Menu, table booking, and Insta photos chahiye. Make it like Zomato, jaldi chahiye, budget tight hai."*

Starting work from a message like this usually leads to confusion, free extra work, and missed deadlines. On the other hand, asking a normal AI chatbot to write a brief often invents details the client never agreed to.

**BriefReady** solves this by separating clear facts, unclear words, and missing decisions—and backing every confirmed requirement with an exact quote from the client.

---

## 📚 Technical Documentation

For a full walkthrough of the system design, pipeline flow, security model, UI layout, and deployment setup, view the project documentation PDF:

* 📄 **[BriefReady — Complete Technical Documentation & Architecture (PDF)](https://drive.google.com/file/d/1sRC1ZdyBnneonZWfo64dwt9Ps-Z2PD5f/view?usp=sharing)**

---

## ✨ Key Features

* **🔒 Local-First PII Masking:** Phone numbers, emails, and Indian UPI IDs are hidden inside your browser before any text goes to the server. Your client's private contact details stay on your device.
* **✅ Quote-Lock Verification:** The AI proposes items, but regular code checks every quote against the original message. Unverified guesses are marked as `Missing` instead of `Confirmed`.
* **🗣️ English & Hinglish Clarity Scan:** A built-in rule list catches vague phrases like *"modern"*, *"simple"*, *"jaldi chahiye"*, *"ASAP"*, and *"budget tight"* without waiting for AI.
* **🗺️ 10-Point Decision Maps:** Automatically checks the message against a clear checklist for **Website**, **App**, or **Logo** projects (such as page count, content owner, deadline, hosting, budget, and revision rounds).
* **📧 Automated Email & Gmail IMAP Sync:** Sends clean multiple-choice (`a / b`) questions via **Nodemailer** (Gmail SMTP) with a `[BR-XXXX]` tag, and fetches the client's reply automatically from your Gmail inbox using **imapflow**.
* **⚡ Shorthand Reply Resolver (`1a 2b`):** When a client replies with short option codes like `1a, 2b`, deterministic code matches them to the exact sent questions and updates the brief to **v2**.
* **💬 Optional Manual-First WhatsApp:** Paste chats directly, upload a WhatsApp `.txt` export locally, or open pre-filled `wa.me` replies from your own number—with optional Meta Cloud API support if needed later.
* **🛡️ Built-In Fallback Protection:** Switches from `gemini-3.8-flash` to `gemini-3.5-flash-lite` on rate limits, and falls back to a local Rules-Only mode if the API is unavailable.

---

## 🏗️ System Architecture

> 💡 *Full high-resolution architecture and pipeline diagrams are also available in the [Technical Documentation PDF](https://drive.google.com/file/d/1sRC1ZdyBnneonZWfo64dwt9Ps-Z2PD5f/view?usp=sharing). Place your exported images inside `docs/images/` and use the tags below to render them directly in this README.*

```markdown
![BriefReady System Architecture](./docs/images/architecture.png)
![BriefReady 5-Stage Pipeline](./docs/images/pipeline-flow.png)
```

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        CLIENT BROWSER (LOCAL-FIRST)                        │
│                                                                            │
│  [01. Paste / .txt Import] ──► [Regex PII Masker] ──► [localStorage State] │
│                                        │                                   │
│  [05. Review Workspace] ◄──────────────┼───────────────────┐               │
│   • Side-by-side quote highlights      │                   │               │
│   • Bento readiness strip              │ Masked Text       │ Verified JSON │
│   • Ranked a/b follow-up questions     │                   │               │
└────────────────────────────────────────┼───────────────────┼───────────────┘
                                         ▼                   │
┌────────────────────────────────────────┴───────────────────┴───────────────┐
│                   NEXT.JS APP ROUTER ON VERCEL (NODE.JS)                   │
│                                                                            │
│  [02. Deterministic Rule Scan] ──► Hinglish Lexicon + chrono-node + Maps   │
│                 │                                                          │
│                 ▼                                                          │
│  [03. AI Extraction & Guardrails] ──► Rate Limit + XML Tags + Zod Schema   │
│                 │                                                          │
│                 ▼                                                          │
│  [04. Quote-Lock Verifier] ──► Exact Substring Match + Label Assignment    │
└──────────┬──────────────────────────────┬──────────────────────────┬───────┘
           │                              │                          │
           ▼                              ▼                          ▼
 ┌───────────────────┐         ┌────────────────────┐      ┌──────────────────┐
 │ Google Gemini API │         │   MongoDB Atlas    │      │  Reply Channels  │
 │ • Primary model   │         │ (Operational Only) │      │ • Gmail SMTP     │
 │ • Lite failover   │         │ • IP Rate Limits   │      │ • Gmail IMAP     │
 └───────────────────┘         │ • Zero raw storage │      │ • WhatsApp wa.me │
                               └────────────────────┘      └──────────────────┘
```

---

## 🔄 The 5-Stage Pipeline & Brief v2 Loop

| Stage | Name | What Happens | Engine |
| :---: | :--- | :--- | :--- |
| **01** | **Input & PII Masker** | Accepts pasted text or a WhatsApp `.txt` export. Replaces phones, emails, and UPI IDs with local tokens like `[PHONE_1]` and `[EMAIL_1]`. | Browser Regex (`lib/piiMasker.ts`) |
| **02** | **Deterministic Rule Scan** | Flags vague English/Hinglish terms, parses dates via `chrono-node`, detects project type (`Website`, `App`, `Logo`), and loads its 10-point checklist. | Pure TypeScript (`lib/pipeline/ruleScan.ts`) |
| **03** | **AI Extraction & Guardrails** | Wraps client text inside `<untrusted_client_message>` tags, enforces rate limits, extracts structured JSON with exact quotes, and checks output with Zod. | Gemini API + Zod (`app/api/extract/route.ts`) |
| **04** | **Quote-Lock Verifier** | Checks every extracted quote against the raw client text and calculates character offsets. Assigns `Confirmed`, `Unclear`, or `Missing` labels in code. | Pure TypeScript (`lib/pipeline/quoteLockVerifier.ts`) |
| **05** | **Review & v1 → v2 Loop** | Shows clickable quote proofs, generates ranked `a / b` follow-up questions, sends via Email or WhatsApp, and updates answered gaps into **Brief v2**. | Next.js UI + Nodemailer + `imapflow` |

### 🔁 How Brief v1 Updates to Brief v2

1. **Send Questions:** Select the open items in **Reply & Send** and email them to the client. BriefReady saves the exact sent question numbers (`1`, `2`, `3`) and options (`a`, `b`, `c`) in your browser and adds a `[BR-XXXX]` tag to the email subject.
2. **Fetch or Paste Reply:** Click **Check Email Reply** to pull the client's answer from Gmail via IMAP (old quoted email history and signatures are automatically removed), or paste a WhatsApp reply manually.
3. **Resolve & Verify:** Deterministic code resolves shorthand answers like `1a 2b` first, then passes natural-language text through Stages 02–04. Answered gaps flip to **`Confirmed (Resolved in v2)`** with the client's reply saved as quote proof.

---

## 🔒 Privacy & Security Design

| Protection Layer | How It Works |
| :--- | :--- |
| **🛡️ Client-Side PII Masking** | Phones, emails, and UPI IDs are masked in the browser before `/api/extract` is called. The unmask map stays strictly in local memory to pre-fill your send form. |
| **🚫 Zero Permanent Client Storage** | Client briefs and raw messages live in browser `localStorage`. MongoDB Atlas is used strictly for operational IP rate limiting (and optional 24-hour auto-deleting webhook threads). |
| **🧱 Prompt-Injection Defense** | Client text is wrapped inside `<untrusted_client_message>` XML tags, capped at 5,000 characters, and screened for instruction-override attempts before extraction. |
| **🔐 Server-Side Secrets** | `GEMINI_API_KEY`, `SMTP_PASS`, `MONGODB_URI`, and optional WhatsApp tokens remain strictly on the server and are never exposed to the browser. |
| **🧹 Output Sanitization** | Imported chat files, email HTML templates, and incoming replies are escaped and sanitized using `DOMPurify` and HTML-escaping helpers. |

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend & Framework** | Next.js (App Router), React, TypeScript, Tailwind CSS v4 |
| **Design & Icons** | Bluish-and-white Swiss UI (`#F8FAFC`, `#1D4ED8`), `Plus Jakarta Sans`, `IBM Plex Mono`, `@phosphor-icons/react` |
| **AI & Validation** | Google Gemini API (`@google/genai`), Zod, `chrono-node`, `DOMPurify` |
| **Database & Rate Limiting** | MongoDB Atlas, `rate-limiter-flexible` (`RateLimiterMongo` with in-memory fallback) |
| **Email & Reply Sync** | Nodemailer (Gmail SMTP App Password), `imapflow`, `mailparser` |
| **WhatsApp (Optional)** | Manual `wa.me` Click-to-Chat, local `.txt` chat parser, optional Meta Cloud API |
| **Testing & Hosting** | Vitest, Vercel Serverless Functions |

---

## 📁 Project Structure

```text
briefready/
├── app/
│   ├── api/
│   │   ├── extract/route.ts             # Stage 02–04 extraction & guardrail API
│   │   ├── send-email/route.ts          # Nodemailer SMTP sender with [BR-XXXX] tag
│   │   ├── email/check-reply/route.ts   # Gmail IMAP reply fetcher (imapflow)
│   │   └── whatsapp/                    # Optional Meta Cloud API & webhook routes
│   ├── globals.css
│   ├── layout.tsx                       # Fonts & metadata
│   └── page.tsx                         # Main workspace entry
├── components/
│   ├── BriefReadyWorkspace.tsx          # Split workspace & sidebar controller
│   ├── AgenticSkeletonReveal.tsx        # Dotted wireframe transition reveal
│   └── WhatsAppConnectModal.tsx         # Optional manual/API WhatsApp guide
├── data/
│   ├── decisionMaps.json                # 10-point checklists (Website, App, Logo)
│   └── vaguenessLexicon.json            # English & Hinglish vague phrase list
├── lib/
│   ├── piiMasker.ts                     # Browser-side regex PII masker
│   ├── guardrails.ts                    # Input limits & injection filtering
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
│       └── replyLoop.ts                 # Brief v1 -> v2 merge logic
├── styles/
│   └── _root.css                        # Agentic wireframe reveal CSS tokens
├── tests/
│   ├── quoteLockVerifier.test.ts
│   ├── emailReplyCleaner.test.ts
│   └── shorthandResolver.test.ts
└── .env.example
```

---

## 🚀 Getting Started

### 📋 Prerequisites

- **Node.js 20+** and **npm**
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/)
- A **Gmail account** with 2-Step Verification enabled and a **16-character Google App Password** (for free Nodemailer SMTP and Gmail IMAP reply checks)
- *(Optional)* A free **MongoDB Atlas** cluster for persistent IP rate limiting

### 1️⃣ Clone and Install

```bash
git clone [https://github.com/lucky-ali-786/briefready.git](https://github.com/lucky-ali-786/briefready.git)
cd briefready
npm install
```

### 2️⃣ Configure Environment Variables

Create a `.env.local` file in the root directory based on `.env.example`:

```env
# Required: Google Gemini API
GEMINI_API_KEY="your_gemini_api_key"

# Optional: MongoDB Atlas (Operational IP rate limits; falls back to memory if blank)
MONGODB_URI="mongodb+srv://<user>:<pass>@cluster.mongodb.net/briefready"

# Free Email Sending: Gmail SMTP + 16-char Google App Password
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="your_email@gmail.com"
SMTP_PASS="your_16_char_gmail_app_password"
SMTP_FROM="BriefReady <your_email@gmail.com>"

# Free Automatic Email Reply Sync (reuses SMTP_USER and SMTP_PASS automatically)
IMAP_HOST="imap.gmail.com"
IMAP_PORT="993"

# Optional: Meta WhatsApp Cloud API (Leave blank to use Manual wa.me Mode)
WHATSAPP_ACCESS_TOKEN=""
WHATSAPP_PHONE_NUMBER_ID=""
WHATSAPP_VERIFY_TOKEN=""
WHATSAPP_APP_SECRET=""
WHATSAPP_GRAPH_VERSION="v22.0"
```

> **📧 Gmail Setup Note:** Make sure **IMAP access** is enabled in Gmail under **Settings → See all settings → Forwarding and POP/IMAP**, and remove any spaces from your 16-character Google App Password before pasting it into `SMTP_PASS`.

### 3️⃣ Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Running Tests

Run the Vitest unit test suite to verify quote matching, PII masking, email reply cleaning, and `1a 2b` shorthand resolution:

```bash
npm test
```

### 💡 Sample Manual Test (English + Hinglish)

Paste this message into the workspace to test PII masking, Hinglish vagueness flags, and Decision Map gaps in one run:

```text
Hi bhai, need a modern website for my cafe in Pune. Menu, table booking, and our Instagram photos gallery chahiye. Design keep it clean and make it like Zomato thoda premium feel. Jaldi chahiye, can we go live before 25 Dec? Budget tight hai abhi. Call me on +91 9876543210 or mail details to client@example.com (UPI: client@okaxis).
```

Then test the **Brief v2** loop by replying with:

```text
1a, 2b, and budget is around Rs 18,000 with 2 revision rounds.
```

---

## ☁️ Deployment on Vercel

1. Push your repository to GitHub.
2. Import the repository in the [Vercel Dashboard](https://vercel.com/).
3. Add the environment variables from `.env.local` under **Project Settings → Environment Variables**.
4. Click **Deploy**. All API routes (`/api/extract`, `/api/send-email`, `/api/email/check-reply`) run cleanly on Vercel's Node.js serverless runtime with zero separate backend servers required.

---

## 👥 Authors

- **Lucky Ali** — [GitHub](https://github.com/lucky-ali-786) · [LinkedIn](https://linkedin.com/in/lucky-ali-82b499331)
- **Keshav Aryan**

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).

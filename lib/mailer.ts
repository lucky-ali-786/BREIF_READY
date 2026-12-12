import crypto from 'crypto';
import nodemailer, { type Transporter } from 'nodemailer';

const globalForMailer = globalThis as unknown as {
  __briefreadyMailer?: {
    signature: string;
    transporter: Transporter;
  };
};

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()
  );
}

export function getSmtpConfig(): SmtpConfig | null {
  if (!isSmtpConfigured()) return null;

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT?.trim() || 465);
  const safePort = Number.isFinite(port) && port > 0 ? port : 465;
  const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure =
    secureEnv === 'true'
      ? true
      : secureEnv === 'false'
        ? false
        : safePort === 465;
  const user = process.env.SMTP_USER!.trim();
  const pass = process.env.SMTP_PASS!.trim();
  const from = process.env.SMTP_FROM?.trim() || `BriefReady <${user}>`;

  return { host, port: safePort, secure, user, pass, from };
}

export function getMailerTransporter(): {
  transporter: Transporter;
  from: string;
} | null {
  const config = getSmtpConfig();
  if (!config) return null;

  const signature = `${config.host}:${config.port}:${config.secure}:${config.user}`;
  if (
    !globalForMailer.__briefreadyMailer ||
    globalForMailer.__briefreadyMailer.signature !== signature
  ) {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      connectionTimeout: 8000,
      socketTimeout: 10000,
    });
    globalForMailer.__briefreadyMailer = { signature, transporter };
  }

  return {
    transporter: globalForMailer.__briefreadyMailer.transporter,
    from: config.from,
  };
}

export function escapeHtml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const THREAD_REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateThreadRef(): string {
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += THREAD_REF_ALPHABET[bytes[i] % THREAD_REF_ALPHABET.length];
  }
  return `BR-${suffix}`;
}

export function normalizeThreadRef(ref?: string | null): string | null {
  if (!ref) return null;
  const cleaned = ref.trim().toUpperCase().replace(/^\[|\]$/g, '');
  if (/^BR-[A-Z0-9]{4}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function appendThreadRefToSubject(
  subject: string,
  threadRef: string
): string {
  const cleanSubject = subject.replace(/[\r\n]+/g, ' ').trim();
  const safeRef = normalizeThreadRef(threadRef) ?? threadRef.trim().toUpperCase();
  const tag = `[${safeRef}]`;
  if (cleanSubject.toUpperCase().includes(tag)) {
    return cleanSubject;
  }
  return `${cleanSubject} ${tag}`.trim();
}

export function appendThreadRefFooterToText(
  text: string,
  threadRef: string
): string {
  const safeRef = normalizeThreadRef(threadRef) ?? threadRef.trim().toUpperCase();
  const footerLine = `Ref: [${safeRef}] - Just hit Reply to update the project brief.`;
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (normalized.toUpperCase().includes(`REF: [${safeRef}]`)) {
    return normalized;
  }
  return `${normalized}\n\n${footerLine}`;
}

export interface ClarificationEmailTemplateInput {
  subject: string;
  text: string;
  projectTitle?: string;
  clientName?: string;
  threadRef?: string;
  replyLinkUrl?: string;
}

function getSafeHttpUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) return '';
  return trimmed;
}

function styleEscapedOptionMarkers(escapedText: string): string {
  return escapedText.replace(
    /(^|\s)([a-d]\))/g,
    '$1<span style="display:inline-block;padding:1px 6px;margin-right:2px;border-radius:4px;background-color:#EFF6FF;border:1px solid #BFDBFE;color:#1D4ED8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;">$2</span>'
  );
}

export function buildClarificationHtmlEmail(
  input: ClarificationEmailTemplateInput
): string {
  const safeSubject = escapeHtml(input.subject);
  const safeProject = input.projectTitle?.trim()
    ? escapeHtml(input.projectTitle.trim())
    : '';
  const safeClient = input.clientName?.trim()
    ? escapeHtml(input.clientName.trim())
    : '';
  const safeThreadRef = normalizeThreadRef(input.threadRef)
    ? escapeHtml(normalizeThreadRef(input.threadRef)!)
    : '';
  const safeReplyUrl = getSafeHttpUrl(input.replyLinkUrl);
  const escapedReplyUrl = safeReplyUrl ? escapeHtml(safeReplyUrl) : '';

  const blocks = input.text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  let totalQuestions = 0;
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l))) {
      totalQuestions += lines.length;
    }
  }

  const renderedBlocks = blocks
    .map((block) => {
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const isNumberedList =
        lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l));

      if (isNumberedList) {
        const cardsHtml = lines
          .map((line) => {
            const match = line.match(/^(\d+)\.\s+(.*)$/);
            const rawNum = match ? match[1] : '';
            const paddedNum = escapeHtml(rawNum.padStart(2, '0'));
            const escapedContent = match
              ? escapeHtml(match[2])
              : escapeHtml(line);
            const styledContent = styleEscapedOptionMarkers(escapedContent);

            return [
              '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0;margin:0 0 10px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;">',
              '<tr>',
              `<td valign="top" style="width:42px;padding:13px 0 13px 14px;">`,
              `<div style="width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background-color:#EFF6FF;border:1px solid #BFDBFE;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;color:#1D4ED8;">${paddedNum}</div>`,
              '</td>',
              `<td valign="top" style="padding:14px 16px 14px 10px;font-size:14px;line-height:1.65;color:#0F172A;">${styledContent}</td>`,
              '</tr>',
              '</table>',
            ].join('');
          })
          .join('');

        return `<div style="margin:16px 0 18px 0;">${cardsHtml}</div>`;
      }

      const escapedLines = lines.map((l) => escapeHtml(l)).join('<br />');
      return `<p style="margin:0 0 14px 0;color:#334155;font-size:14px;line-height:1.68;">${escapedLines}</p>`;
    })
    .join('');

  const metaParts = [safeProject, safeClient ? `For ${safeClient}` : ''].filter(
    Boolean
  );
  const metaLine = metaParts.join(' · ');
  const countBadge =
    totalQuestions > 0
      ? `<span style="display:inline-block;padding:3px 9px;border-radius:6px;background-color:#DBEAFE;color:#1D4ED8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:600;">${totalQuestions} ${totalQuestions === 1 ? 'question' : 'questions'}</span>`
      : '';

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1.0" />',
    '<meta name="color-scheme" content="light" />',
    '<style>@media only screen and (max-width:600px){.br-pad{padding:20px 18px !important;}.br-title{font-size:18px !important;}}</style>',
    '</head>',
    '<body style="margin:0;padding:32px 14px;background-color:#F8FAFC;font-family:\'Plus Jakarta Sans\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;-webkit-font-smoothing:antialiased;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(15,23,42,0.06);">',
    '<tr><td style="height:5px;line-height:5px;font-size:0;background-color:#1D4ED8;background-image:linear-gradient(90deg,#1D4ED8 0%,#2563EB 58%,#38BDF8 100%);">&nbsp;</td></tr>',
    '<tr><td class="br-pad" style="padding:24px 28px 22px 28px;background-color:#EFF6FF;background-image:linear-gradient(180deg,#EFF6FF 0%,#F8FAFC 100%);border-bottom:1px solid #DBEAFE;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">',
    '<tr>',
    '<td valign="middle">',
    '<table role="presentation" cellspacing="0" cellpadding="0"><tr>',
    '<td style="width:26px;height:26px;border-radius:7px;background-color:#1D4ED8;text-align:center;vertical-align:middle;font-size:13px;font-weight:700;color:#FFFFFF;line-height:26px;">B</td>',
    '<td style="padding-left:9px;font-size:13px;font-weight:700;color:#0F172A;letter-spacing:-0.01em;">BriefReady</td>',
    '</tr></table>',
    '</td>',
    `<td valign="middle" align="right" style="font-size:11px;font-weight:600;color:#1D4ED8;letter-spacing:0.06em;text-transform:uppercase;">Project Clarification</td>`,
    '</tr>',
    '</table>',
    `<h1 class="br-title" style="margin:16px 0 0 0;font-size:20px;font-weight:700;color:#0F172A;line-height:1.3;letter-spacing:-0.02em;">${safeSubject}</h1>`,
    metaLine || countBadge
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:10px;"><tr><td valign="middle" style="font-size:12px;color:#475569;">${metaLine}</td><td valign="middle" align="right">${countBadge}</td></tr></table>`
      : '',
    '</td></tr>',
    `<tr><td class="br-pad" style="padding:26px 28px 22px 28px;background-color:#FFFFFF;">${renderedBlocks}`,
    escapedReplyUrl
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:14px 0 14px 0;"><tr><td align="left"><a href="${escapedReplyUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;border-radius:10px;background-color:#1D4ED8;color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;">Answer in 30 Seconds &rarr;</a></td></tr></table>`
      : '',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:8px;border-collapse:separate;border-spacing:0;background-color:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;">',
    '<tr>',
    '<td style="padding:12px 15px;font-size:12px;line-height:1.55;color:#1E3A8A;">',
    '<strong style="color:#1D4ED8;">Quick way to reply:</strong> Hit reply with short answers (like <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:600;">1a, 2b</span>) so we can finalize your project brief and timeline.',
    '</td>',
    '</tr>',
    '</table>',
    '</td></tr>',
    '<tr><td style="padding:14px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>',
    '<td style="color:#64748B;">Prepared with <strong style="color:#334155;font-weight:600;">BriefReady</strong></td>',
    '<td align="right" style="color:#94A3B8;">Clear project scope before kickoff</td>',
    '</tr></table>',
    safeThreadRef
      ? `<p style="margin:8px 0 0 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;color:#64748B;">Ref: [${safeThreadRef}] - Just hit Reply to update the project brief.</p>`
      : '',
    '</td></tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('');
}

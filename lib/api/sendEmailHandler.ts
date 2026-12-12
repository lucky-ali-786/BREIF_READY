import { z } from 'zod';
import {
  appendThreadRefFooterToText,
  appendThreadRefToSubject,
  buildClarificationHtmlEmail,
  escapeHtml,
  generateThreadRef,
  getMailerTransporter,
  isSmtpConfigured,
  normalizeThreadRef,
} from '../mailer';

export { buildClarificationHtmlEmail, escapeHtml, isSmtpConfigured };

export function buildBlueprintHtmlEmail(
  subject: string,
  plainBody: string
): string {
  return buildClarificationHtmlEmail({ subject, text: plainBody });
}

const SendEmailPayloadSchema = z
  .object({
    to: z
      .string()
      .trim()
      .email('Please enter a valid recipient email address')
      .max(254),
    subject: z
      .string()
      .trim()
      .min(3, 'Subject must be at least 3 characters')
      .max(160, 'Subject must be 160 characters or fewer'),
    text: z
      .string()
      .trim()
      .min(10, 'Message must be at least 10 characters')
      .max(5000)
      .optional(),
    body: z
      .string()
      .trim()
      .min(10, 'Message must be at least 10 characters')
      .max(5000)
      .optional(),
    projectTitle: z.string().trim().max(120).optional(),
    clientName: z.string().trim().max(120).optional(),
    threadRef: z
      .string()
      .trim()
      .regex(/^\[?BR-[A-Z0-9]{4}\]?$/i, 'Invalid thread reference format')
      .optional(),
    replyLinkUrl: z
      .string()
      .trim()
      .url('Invalid reply link URL')
      .max(500)
      .optional(),
  })
  .superRefine((val, ctx) => {
    const content = (val.text ?? val.body ?? '').trim();
    if (content.length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['text'],
        message: 'Email body must be at least 10 characters.',
      });
    }
  });

export interface SendEmailResult {
  ok: boolean;
  sent: boolean;
  configured: boolean;
  httpStatus: number;
  messageId?: string;
  threadRef?: string;
  to?: string;
  subject?: string;
  sentAt?: string;
  error?: string;
}

export async function handleSendEmailRequest(
  rawBody: unknown
): Promise<SendEmailResult> {
  const parsed = SendEmailPayloadSchema.parse(rawBody);
  const to = parsed.to.replace(/[\r\n]+/g, '');
  const baseSubject = parsed.subject.replace(/[\r\n]+/g, ' ').trim();
  const rawText = (parsed.text ?? parsed.body ?? '').trim();

  const mailer = getMailerTransporter();
  if (!mailer) {
    return {
      ok: false,
      sent: false,
      configured: false,
      httpStatus: 400,
      error: 'SMTP credentials not configured in environment variables.',
    };
  }

  const threadRef = normalizeThreadRef(parsed.threadRef) ?? generateThreadRef();
  const subject = appendThreadRefToSubject(baseSubject, threadRef);
  const safeReplyLink =
    parsed.replyLinkUrl && /^https?:\/\//i.test(parsed.replyLinkUrl)
      ? parsed.replyLinkUrl
      : undefined;
  const textWithLink =
    safeReplyLink && !rawText.includes(safeReplyLink)
      ? `${rawText}\n\nAnswer in 30 seconds: ${safeReplyLink}`
      : rawText;
  const textWithFooter = appendThreadRefFooterToText(textWithLink, threadRef);

  const html = buildClarificationHtmlEmail({
    subject,
    text: rawText,
    projectTitle: parsed.projectTitle,
    clientName: parsed.clientName,
    threadRef,
    replyLinkUrl: safeReplyLink,
  });

  const info = await mailer.transporter.sendMail({
    from: mailer.from,
    to,
    subject,
    text: textWithFooter,
    html,
  });

  return {
    ok: true,
    sent: true,
    configured: true,
    httpStatus: 200,
    messageId: info.messageId,
    threadRef,
    to,
    subject,
    sentAt: new Date().toISOString(),
  };
}

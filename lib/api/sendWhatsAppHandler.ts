import { z } from 'zod';
import { buildWhatsAppUrl, normalizeAndValidatePhone } from '../phone';
import { saveWhatsAppMessage } from '../whatsappStore';

const GRAPH_VERSION_REGEX = /^v\d+\.\d+$/;
const NUMERIC_ID_REGEX = /^\d+$/;

const SendWhatsAppPayloadSchema = z
  .object({
    phone: z.string().trim().min(1).max(32).optional(),
    to: z.string().trim().min(1).max(32).optional(),
    message: z.string().trim().min(1).max(2000).optional(),
    body: z.string().trim().min(1).max(2000).optional(),
    mode: z.enum(['text', 'template']).optional().default('text'),
  })
  .superRefine((val, ctx) => {
    const rawPhone = val.phone ?? val.to ?? '';
    if (!normalizeAndValidatePhone(rawPhone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message:
          'Phone number must be 10–15 digits in international format (e.g. 919876543210).',
      });
    }
    const text = (val.message ?? val.body ?? '').trim();
    if (val.mode === 'text' && !text) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'Message cannot be empty.',
      });
    }
  });

export function getWhatsAppGraphVersion(): string {
  const rawVersion = process.env.WHATSAPP_GRAPH_VERSION?.trim() || 'v22.0';
  return GRAPH_VERSION_REGEX.test(rawVersion) ? rawVersion : 'v22.0';
}

export function isWhatsAppCloudConfigured(): boolean {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  return Boolean(token && phoneId && NUMERIC_ID_REGEX.test(phoneId));
}

export function getWhatsAppStatus() {
  const configured = isWhatsAppCloudConfigured();
  return {
    configured,
    mode: configured ? ('cloud_api' as const) : ('fallback_only' as const),
    graphVersion: getWhatsAppGraphVersion(),
  };
}

export interface SendWhatsAppResult {
  ok: boolean;
  sent: boolean;
  configured: boolean;
  httpStatus: number;
  messageId?: string;
  sentAt?: string;
  code?: 'NOT_WHITELISTED' | 'WINDOW_CLOSED' | 'META_API_ERROR';
  canSendTemplate?: boolean;
  fallbackUrl?: string;
  error?: string;
}

interface MetaErrorResponse {
  error?: {
    code?: number;
    message?: string;
    error_subcode?: number;
  };
}

export async function handleSendWhatsAppRequest(
  rawBody: unknown,
  fetchImpl: typeof fetch = fetch
): Promise<SendWhatsAppResult> {
  const parsed = SendWhatsAppPayloadSchema.parse(rawBody);
  const normalizedPhone = normalizeAndValidatePhone(
    parsed.phone ?? parsed.to ?? ''
  )!;
  const message = (parsed.message ?? parsed.body ?? '').trim();
  const mode = parsed.mode;
  const fallbackUrl = buildWhatsAppUrl(normalizedPhone, message);

  if (!isWhatsAppCloudConfigured()) {
    return {
      ok: false,
      sent: false,
      configured: false,
      httpStatus: 400,
      fallbackUrl,
      error: 'WhatsApp Cloud API credentials not configured.',
    };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN!.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
  const graphVersion = getWhatsAppGraphVersion();
  const templateName =
    process.env.WHATSAPP_TEMPLATE_NAME?.trim() || 'hello_world';

  const endpoint = `https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`;

  const payload =
    mode === 'template'
      ? {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizedPhone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en_US' },
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizedPhone,
          type: 'text',
          text: {
            preview_url: false,
            body: message,
          },
        };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errJson = (await response.json().catch(() => null)) as
        | MetaErrorResponse
        | null;
      const metaCode = errJson?.error?.code;

      if (metaCode === 131030) {
        return {
          ok: false,
          sent: false,
          configured: true,
          httpStatus: 400,
          code: 'NOT_WHITELISTED',
          fallbackUrl,
          error:
            "This number isn't whitelisted in your Meta free sandbox yet. Use Open in WhatsApp below or add it in Meta Developer Dashboard.",
        };
      }

      if (metaCode === 131047) {
        return {
          ok: false,
          sent: false,
          configured: true,
          httpStatus: 400,
          code: 'WINDOW_CLOSED',
          canSendTemplate: true,
          fallbackUrl,
          error:
            '24-hour free reply window is closed for this client. Send a starter template or open directly in WhatsApp.',
        };
      }

      return {
        ok: false,
        sent: false,
        configured: true,
        httpStatus: 502,
        code: 'META_API_ERROR',
        fallbackUrl,
        error: `WhatsApp Cloud API error (HTTP ${response.status}). Use Open in WhatsApp below.`,
      };
    }

    const data = (await response.json()) as {
      messages?: Array<{ id?: string }>;
    };
    const messageId =
      data.messages?.[0]?.id || `wa_out_${Date.now().toString(36)}`;
    const sentAt = new Date().toISOString();

    await saveWhatsAppMessage({
      phone: normalizedPhone,
      direction: 'outbound',
      body:
        mode === 'template'
          ? `[Starter template: ${templateName}]`
          : message,
      messageId,
      timestamp: Date.now(),
    });

    return {
      ok: true,
      sent: true,
      configured: true,
      httpStatus: 200,
      messageId,
      sentAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}

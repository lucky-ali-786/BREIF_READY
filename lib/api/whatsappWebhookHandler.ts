import crypto from 'crypto';
import { normalizeAndValidatePhone } from '../phone';
import { saveWhatsAppMessage } from '../whatsappStore';

export interface WebhookVerifyResult {
  status: number;
  text: string;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function handleWhatsAppWebhookVerify(query: {
  mode?: string;
  verifyToken?: string;
  challenge?: string;
}): WebhookVerifyResult {
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  if (
    query.mode === 'subscribe' &&
    expectedToken &&
    typeof query.verifyToken === 'string' &&
    typeof query.challenge === 'string' &&
    timingSafeStringEqual(query.verifyToken, expectedToken)
  ) {
    return { status: 200, text: query.challenge };
  }
  return { status: 403, text: 'Forbidden' };
}

export function verifyWhatsAppSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const providedHex = signatureHeader.slice('sha256='.length).trim();
  const expectedHex = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody)
    .digest('hex');

  return timingSafeStringEqual(providedHex, expectedHex);
}

interface MetaWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        contacts?: Array<{
          wa_id?: string;
          profile?: { name?: string };
        }>;
        messages?: Array<{
          id?: string;
          from?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
          };
        }>;
      };
    }>;
  }>;
}

export interface WebhookPostResult {
  status: number;
  ok: boolean;
  savedCount: number;
  error?: string;
}

export async function handleWhatsAppWebhookPost(params: {
  rawBody?: Buffer | string;
  body: unknown;
  signatureHeader?: string;
}): Promise<WebhookPostResult> {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (appSecret) {
    if (
      params.rawBody === undefined ||
      !verifyWhatsAppSignature(params.rawBody, params.signatureHeader, appSecret)
    ) {
      return {
        status: 401,
        ok: false,
        savedCount: 0,
        error: 'Invalid webhook signature',
      };
    }
  }

  const payload = (params.body ?? {}) as MetaWebhookPayload;
  let savedCount = 0;

  if (Array.isArray(payload.entry)) {
    for (const entry of payload.entry) {
      if (!Array.isArray(entry?.changes)) continue;
      for (const change of entry.changes) {
        const value = change?.value;
        if (!value || !Array.isArray(value.messages)) continue;

        const contactMap = new Map<string, string>();
        if (Array.isArray(value.contacts)) {
          for (const contact of value.contacts) {
            const normWaId = contact?.wa_id
              ? normalizeAndValidatePhone(contact.wa_id)
              : null;
            if (normWaId && contact?.profile?.name) {
              contactMap.set(normWaId, contact.profile.name);
            }
          }
        }

        for (const msg of value.messages) {
          if (!msg || typeof msg.from !== 'string') continue;
          const phone = normalizeAndValidatePhone(msg.from);
          if (!phone) continue;

          const textBody =
            msg.type === 'text'
              ? msg.text?.body
              : msg.button?.text ??
                msg.interactive?.button_reply?.title ??
                msg.interactive?.list_reply?.title;

          if (!textBody || !textBody.trim()) continue;

          const parsedSec = msg.timestamp ? Number(msg.timestamp) : NaN;
          const timestampMs =
            Number.isFinite(parsedSec) && parsedSec > 0
              ? parsedSec > 1e12
                ? parsedSec
                : parsedSec * 1000
              : Date.now();

          const saved = await saveWhatsAppMessage({
            phone,
            direction: 'inbound',
            body: textBody.trim(),
            messageId: msg.id || `in_${Date.now()}_${savedCount}`,
            senderName: contactMap.get(phone),
            timestamp: timestampMs,
          });
          if (saved) savedCount += 1;
        }
      }
    }
  }

  return { status: 200, ok: true, savedCount };
}

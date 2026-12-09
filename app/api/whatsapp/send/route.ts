import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getRequestClientIp } from '@/lib/api/requestIp';
import {
  handleSendWhatsAppRequest,
  isWhatsAppCloudConfigured,
} from '@/lib/api/sendWhatsAppHandler';
import { consumeSendRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const rate = await consumeSendRateLimit(getRequestClientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        sent: false,
        configured: isWhatsAppCloudConfigured(),
        error: `Send rate limit reached. Retry in ${rate.retryAfterSec}s or open in WhatsApp.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const body: unknown = await request.json();
    const result = await handleSendWhatsAppRequest(body);
    return NextResponse.json(result, { status: result.httpStatus });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          sent: false,
          configured: isWhatsAppCloudConfigured(),
          error: err.issues[0]?.message || 'Invalid WhatsApp request',
        },
        { status: 400 }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        {
          ok: false,
          sent: false,
          configured: isWhatsAppCloudConfigured(),
          error: 'Invalid JSON request body',
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        sent: false,
        configured: isWhatsAppCloudConfigured(),
        error: 'WhatsApp API send failed — use Open in WhatsApp below.',
      },
      { status: 500 }
    );
  }
}

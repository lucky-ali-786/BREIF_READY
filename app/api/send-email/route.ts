import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getRequestClientIp } from '@/lib/api/requestIp';
import {
  handleSendEmailRequest,
  isSmtpConfigured,
} from '@/lib/api/sendEmailHandler';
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
        configured: isSmtpConfigured(),
        error: `Send rate limit reached. Retry in ${rate.retryAfterSec}s or use Open in Mail App.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const body: unknown = await request.json();
    const result = await handleSendEmailRequest(body);
    return NextResponse.json(result, { status: result.httpStatus });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          sent: false,
          configured: isSmtpConfigured(),
          error: err.issues[0]?.message || 'Invalid email request',
        },
        { status: 400 }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        {
          ok: false,
          sent: false,
          configured: isSmtpConfigured(),
          error: 'Invalid JSON request body',
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        sent: false,
        configured: isSmtpConfigured(),
        error: 'Direct email send failed — you can use Open in Mail App or Copy Email.',
      },
      { status: 500 }
    );
  }
}

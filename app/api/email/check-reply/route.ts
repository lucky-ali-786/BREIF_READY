import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import {
  handleCheckEmailReplyRequest,
  isImapConfigured,
} from '@/lib/api/checkEmailReplyHandler';
import { getRequestClientIp } from '@/lib/api/requestIp';
import { consumeEmailCheckRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const maxDuration = 15;
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const rate = await consumeEmailCheckRateLimit(getRequestClientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        found: false,
        configured: isImapConfigured(),
        error: `Too many inbox checks. Try again in ${rate.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const body: unknown = await request.json();
    const result = await handleCheckEmailReplyRequest(body);
    return NextResponse.json(
      result.found
        ? { found: true, reply: result.reply }
        : result.error
          ? {
              found: false,
              configured: result.configured,
              error: result.error,
            }
          : { found: false },
      { status: result.httpStatus }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          found: false,
          configured: isImapConfigured(),
          error: err.issues[0]?.message || 'Invalid email check request.',
        },
        { status: 400 }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        {
          found: false,
          configured: isImapConfigured(),
          error: 'Invalid JSON request body.',
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        found: false,
        configured: isImapConfigured(),
        error: 'Could not check Gmail inbox right now. Please try again.',
      },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { handleExtractRequest } from '@/lib/api/extractHandler';
import { getRequestClientIp } from '@/lib/api/requestIp';
import { consumeExtractRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const rate = await consumeExtractRateLimit(getRequestClientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: 'Rate limit exceeded',
        retryAfterSec: rate.retryAfterSec,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const body: unknown = await request.json();
    const result = await handleExtractRequest(body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: 'Invalid extraction payload',
          issues: err.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'Invalid JSON request body' },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        mode: 'rules_only',
        items: [],
        notice: null,
        injectionFlagged: false,
      },
      { status: 200 }
    );
  }
}

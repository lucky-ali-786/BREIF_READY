import { NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { getRequestClientIp } from '@/lib/api/requestIp';
import { consumeReplyLinkRateLimit } from '@/lib/rateLimit';
import {
  getReplyLinkSession,
  isValidReplyLinkCode,
  sanitizeReplyText,
  submitReplyLinkAnswers,
} from '@/lib/replyLinksStore';
import { ReplyLinkAnswerSchema } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SubmitReplyAnswersRequestSchema = z.object({
  answers: z.array(ReplyLinkAnswerSchema).max(30).default([]),
  extraNote: z.string().max(600).optional().default(''),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const rate = await consumeReplyLinkRateLimit(getRequestClientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many requests. Try again in ${rate.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  const { code } = await context.params;
  if (!code || !isValidReplyLinkCode(code)) {
    return NextResponse.json(
      { ok: false, error: 'This reply link is invalid.' },
      { status: 404 }
    );
  }

  const result = await getReplyLinkSession(code);
  if (result.state === 'not_found') {
    return NextResponse.json(
      { ok: false, error: 'Reply link not found.' },
      { status: 404 }
    );
  }
  if (result.state === 'expired') {
    return NextResponse.json(
      {
        ok: false,
        error: 'This reply link expired after 24 hours. Please ask your freelancer for a fresh link.',
      },
      { status: 410 }
    );
  }

  return NextResponse.json({
    ok: true,
    session: result.session,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const rate = await consumeReplyLinkRateLimit(getRequestClientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many requests. Try again in ${rate.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  const { code } = await context.params;
  if (!code || !isValidReplyLinkCode(code)) {
    return NextResponse.json(
      { ok: false, error: 'This reply link is invalid.' },
      { status: 404 }
    );
  }

  try {
    const rawBody: unknown = await request.json();
    const parsed = SubmitReplyAnswersRequestSchema.parse(rawBody);

    const hasMeaningfulAnswer = parsed.answers.some(
      (a) =>
        sanitizeReplyText(a.selectedOptionKey || '', 8).length > 0 ||
        sanitizeReplyText(a.note || '', 300).length > 0
    );
    const hasExtraNote = sanitizeReplyText(parsed.extraNote || '', 600).length > 0;

    if (!hasMeaningfulAnswer && !hasExtraNote) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Please select at least one option or add a short note before submitting.',
        },
        { status: 400 }
      );
    }

    const result = await submitReplyLinkAnswers({
      code,
      answers: parsed.answers,
      extraNote: parsed.extraNote,
    });

    if (result.state === 'not_found') {
      return NextResponse.json(
        { ok: false, error: 'Reply link not found.' },
        { status: 404 }
      );
    }
    if (result.state === 'expired') {
      return NextResponse.json(
        {
          ok: false,
          error: 'This reply link expired after 24 hours.',
        },
        { status: 410 }
      );
    }
    if (result.state === 'already_answered') {
      return NextResponse.json(
        {
          ok: false,
          code: 'ALREADY_ANSWERED',
          error: 'Answers have already been submitted for this link.',
          session: result.session,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      session: result.session,
    });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: err.issues[0]?.message || 'Invalid submission payload.',
        },
        { status: 400 }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { ok: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { ok: false, error: 'Could not save your answers right now.' },
      { status: 500 }
    );
  }
}

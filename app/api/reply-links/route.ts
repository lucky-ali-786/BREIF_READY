import { NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { getRequestClientIp } from '@/lib/api/requestIp';
import { consumeReplyLinkRateLimit } from '@/lib/rateLimit';
import { createReplyLinkSession } from '@/lib/replyLinksStore';
import { ReplyLinkQuestionSchema } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CreateReplyLinkRequestSchema = z.object({
  threadRef: z
    .string()
    .trim()
    .regex(/^BR-[A-Z0-9]{4}$/i)
    .optional(),
  projectTitle: z.string().trim().min(1).max(120).default('Project Brief'),
  projectType: z.string().trim().min(1).max(80).default('website'),
  questions: z
    .array(ReplyLinkQuestionSchema)
    .min(1, 'Select at least 1 open question to generate a reply link.')
    .max(25),
});

function resolveAppBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\/[^/\s]+/i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }

  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim();
  const forwardedHost = request.headers
    .get('x-forwarded-host')
    ?.split(',')[0]
    ?.trim();
  const host = forwardedHost || request.headers.get('host')?.trim() || 'localhost:3000';
  const proto =
    forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : host.startsWith('localhost') || host.startsWith('127.0.0.1')
        ? 'http'
        : 'https';

  return `${proto}://${host}`;
}

export async function POST(request: Request) {
  const rate = await consumeReplyLinkRateLimit(getRequestClientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many reply link requests. Try again in ${rate.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const rawBody: unknown = await request.json();
    const parsed = CreateReplyLinkRequestSchema.parse(rawBody);
    const session = await createReplyLinkSession({
      threadRef: parsed.threadRef,
      projectTitle: parsed.projectTitle,
      projectType: parsed.projectType,
      questions: parsed.questions,
    });

    const baseUrl = resolveAppBaseUrl(request);
    const url = `${baseUrl}/reply/${encodeURIComponent(session.code)}`;

    return NextResponse.json(
      {
        ok: true,
        code: session.code,
        threadRef: session.threadRef,
        url,
        expiresAt: session.expiresAt,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error:
            err.issues[0]?.message ||
            'Please select at least one question before creating a reply link.',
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
      {
        ok: false,
        error: 'Could not create a reply link right now. Please try again.',
      },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import {
  handleWhatsAppWebhookPost,
  handleWhatsAppWebhookVerify,
} from '@/lib/api/whatsappWebhookHandler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = handleWhatsAppWebhookVerify({
    mode: url.searchParams.get('hub.mode') ?? undefined,
    verifyToken: url.searchParams.get('hub.verify_token') ?? undefined,
    challenge: url.searchParams.get('hub.challenge') ?? undefined,
  });

  return new Response(result.text, {
    status: result.status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export async function POST(request: Request) {
  try {
    const rawText = await request.text();
    const rawBody = Buffer.from(rawText, 'utf8');
    let parsedBody: unknown = {};
    try {
      parsedBody = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsedBody = {};
    }

    const signatureHeader =
      request.headers.get('x-hub-signature-256') ?? undefined;

    const result = await handleWhatsAppWebhookPost({
      rawBody,
      body: parsedBody,
      signatureHeader,
    });

    return NextResponse.json(
      {
        ok: result.ok,
        savedCount: result.savedCount,
        ...(result.error ? { error: result.error } : {}),
      },
      { status: result.status }
    );
  } catch {
    return NextResponse.json({ ok: true, savedCount: 0 }, { status: 200 });
  }
}

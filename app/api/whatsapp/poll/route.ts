import { NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { normalizeAndValidatePhone } from '@/lib/phone';
import { pollInboundWhatsAppMessages } from '@/lib/whatsappStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PollQuerySchema = z.object({
  phone: z.string().trim().min(1).max(32),
  since: z.coerce.number().int().min(0).optional().default(0),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = PollQuerySchema.parse({
      phone: url.searchParams.get('phone') ?? '',
      since: url.searchParams.get('since') ?? undefined,
    });
    const normalized = normalizeAndValidatePhone(parsed.phone);
    if (!normalized) {
      return NextResponse.json(
        { error: 'Invalid phone number', messages: [] },
        { status: 400 }
      );
    }
    const messages = await pollInboundWhatsAppMessages(
      normalized,
      parsed.since
    );
    return NextResponse.json({
      phone: normalized,
      messages,
      serverTime: Date.now(),
    });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: err.issues[0]?.message || 'Invalid poll parameters',
          messages: [],
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to poll messages', messages: [] },
      { status: 500 }
    );
  }
}

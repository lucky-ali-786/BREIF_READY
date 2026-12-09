import { NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { normalizeAndValidatePhone } from '@/lib/phone';
import { getWhatsAppMessages } from '@/lib/whatsappStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MessagesQuerySchema = z.object({
  phone: z.string().trim().min(1).max(32),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = MessagesQuerySchema.parse({
      phone: url.searchParams.get('phone') ?? '',
      limit: url.searchParams.get('limit') ?? undefined,
    });
    const normalized = normalizeAndValidatePhone(parsed.phone);
    if (!normalized) {
      return NextResponse.json(
        {
          error:
            'Enter a valid client phone number (10–15 digits, e.g. +91 98765 43210).',
          messages: [],
        },
        { status: 400 }
      );
    }
    const messages = await getWhatsAppMessages(normalized, parsed.limit);
    return NextResponse.json({ phone: normalized, messages });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: err.issues[0]?.message || 'Invalid phone query parameter',
          messages: [],
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to load WhatsApp messages', messages: [] },
      { status: 500 }
    );
  }
}

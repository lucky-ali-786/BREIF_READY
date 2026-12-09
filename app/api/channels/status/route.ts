import { NextResponse } from 'next/server';
import { isSmtpConfigured } from '@/lib/api/sendEmailHandler';
import { getWhatsAppStatus } from '@/lib/api/sendWhatsAppHandler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const waStatus = getWhatsAppStatus();
  return NextResponse.json({
    emailConfigured: isSmtpConfigured(),
    whatsappConfigured: waStatus.configured,
    whatsappMode: waStatus.mode,
    whatsappGraphVersion: waStatus.graphVersion,
  });
}

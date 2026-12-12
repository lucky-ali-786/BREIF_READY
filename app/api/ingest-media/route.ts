import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestClientIp } from '@/lib/api/requestIp';
import {
  MAX_MEDIA_BYTES,
  resolveAndNormalizeMediaMime,
} from '@/lib/mediaValidation';
import { consumeMediaIngestRateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 25;

const PRIMARY_MEDIA_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MEDIA_MODEL = 'gemini-3.5-flash-lite';
const MEDIA_TIMEOUT_MS = 18000;

const IngestMediaOutputSchema = z.object({
  transcript: z.string().max(5000).default(''),
  detectedLanguage: z.string().max(60).default('English'),
  warnings: z.array(z.string().max(240)).max(6).default([]),
});

function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonText = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(jsonText);
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Media transcription timed out after ${ms}ms`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function runMediaTranscription(options: {
  ai: GoogleGenAI;
  model: string;
  mimeType: string;
  base64Data: string;
  mediaType: 'audio' | 'image';
}): Promise<z.infer<typeof IngestMediaOutputSchema>> {
  const { ai, model, mimeType, base64Data, mediaType } = options;

  const prompt =
    mediaType === 'audio'
      ? "Transcribe this client voice note verbatim. Keep English and Hinglish words in natural Latin script (for example, write 'jaldi chahiye' or 'budget tight hai' as spoken—do NOT translate Hinglish into formal English and do NOT fix vague wording). If the audio is silent, unintelligible, or has no speech, return an empty transcript and explain in warnings. Do not invent requirements, dates, or budgets not spoken. Output valid JSON: { transcript: string, detectedLanguage: string, warnings: string[] }."
      : "Extract only the actual chat messages from this screenshot in chronological order. Ignore phone status bars, timestamps, battery icons, keyboards, and app UI buttons. Keep exact English and Hinglish phrasing verbatim without summarizing or translating. Prefix speaker turns only if clearly distinct (e.g., 'Client: ...'). If the image contains no readable chat text, return an empty transcript and explain in warnings. Output valid JSON: { transcript: string, detectedLanguage: string, warnings: string[] }.";

  const thinkingLevel =
    model === FALLBACK_MEDIA_MODEL ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;

  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: { type: Type.STRING },
            detectedLanguage: { type: Type.STRING },
            warnings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['transcript', 'detectedLanguage', 'warnings'],
        },
      },
    }),
    MEDIA_TIMEOUT_MS
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Model returned empty response');
  }

  return IngestMediaOutputSchema.parse(extractJsonObject(rawText));
}

export async function POST(request: Request) {
  const rate = await consumeMediaIngestRateLimit(getRequestClientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many uploads right now. Please try again in ${rate.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Please send a valid file upload.' },
      { status: 400 }
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: 'Please attach a voice note or chat screenshot.' },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { ok: false, error: 'The selected file is empty.' },
      { status: 400 }
    );
  }

  if (file.size > MAX_MEDIA_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'File is over 4 MB. Trim the audio clip or upload a smaller screenshot.',
      },
      { status: 413 }
    );
  }

  const normalized = resolveAndNormalizeMediaMime(file.type, file.name);
  if (!normalized.mediaType) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Unsupported file type. Upload a voice note (.ogg, .opus, .mp3, .m4a, .wav, .webm, .aac) or screenshot (.png, .jpg, .webp).',
      },
      { status: 415 }
    );
  }

  const mediaType = normalized.mediaType;
  const kind: 'voice' | 'screenshot' =
    mediaType === 'audio' ? 'voice' : 'screenshot';

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return NextResponse.json(
      {
        ok: false,
        code: 'TRANSCRIPTION_UNAVAILABLE',
        error:
          'Voice note and screenshot transcription is temporarily unavailable. You can still paste or import a .txt chat directly.',
      },
      { status: 503 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const base64Data = Buffer.from(arrayBuffer).toString('base64');

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: MEDIA_TIMEOUT_MS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const output = await runMediaTranscription({
      ai,
      model: PRIMARY_MEDIA_MODEL,
      mimeType: normalized.geminiMime,
      base64Data,
      mediaType,
    });
    return NextResponse.json({
      ok: true,
      mediaType,
      kind,
      transcript: output.transcript.trim(),
      detectedLanguage: output.detectedLanguage.trim() || 'English',
      warnings: output.warnings,
    });
  } catch {
    try {
      const fallbackOutput = await runMediaTranscription({
        ai,
        model: FALLBACK_MEDIA_MODEL,
        mimeType: normalized.geminiMime,
        base64Data,
        mediaType,
      });
      return NextResponse.json({
        ok: true,
        mediaType,
        kind,
        transcript: fallbackOutput.transcript.trim(),
        detectedLanguage: fallbackOutput.detectedLanguage.trim() || 'English',
        warnings: fallbackOutput.warnings,
      });
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error:
            mediaType === 'audio'
              ? 'Could not transcribe that voice note right now. Please try again or paste the client message directly.'
              : 'Could not read that screenshot right now. Please try a clearer image or paste the text directly.',
        },
        { status: 502 }
      );
    }
  }
}

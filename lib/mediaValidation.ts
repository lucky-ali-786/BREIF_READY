export const MAX_MEDIA_BYTES = 4 * 1024 * 1024;

export const ALLOWED_AUDIO_MIMES = new Set([
  'audio/ogg',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/wav',
  'audio/webm',
  'audio/aac',
  'audio/opus',
]);

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const EXT_TO_MIME: Record<string, string> = {
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  mp3: 'audio/mp3',
  m4a: 'audio/x-m4a',
  mp4: 'audio/mp4',
  wav: 'audio/wav',
  webm: 'audio/webm',
  aac: 'audio/aac',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

const GEMINI_AUDIO_MIME_MAP: Record<string, string> = {
  'audio/x-m4a': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'audio/opus': 'audio/ogg',
};

export interface NormalizedMediaMime {
  baseMime: string;
  geminiMime: string;
  mediaType: 'audio' | 'image' | null;
}

export function resolveAndNormalizeMediaMime(
  rawMime: string,
  fileName: string
): NormalizedMediaMime {
  const stripped = (rawMime || '').split(';')[0].trim().toLowerCase();
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';

  let baseMime = stripped;
  if (
    !baseMime ||
    baseMime === 'application/octet-stream' ||
    (!ALLOWED_AUDIO_MIMES.has(baseMime) && !ALLOWED_IMAGE_MIMES.has(baseMime))
  ) {
    baseMime = EXT_TO_MIME[ext] || stripped;
  }

  if (ALLOWED_AUDIO_MIMES.has(baseMime)) {
    return {
      baseMime,
      geminiMime: GEMINI_AUDIO_MIME_MAP[baseMime] || baseMime,
      mediaType: 'audio',
    };
  }

  if (ALLOWED_IMAGE_MIMES.has(baseMime)) {
    return {
      baseMime,
      geminiMime: baseMime,
      mediaType: 'image',
    };
  }

  return {
    baseMime,
    geminiMime: baseMime,
    mediaType: null,
  };
}

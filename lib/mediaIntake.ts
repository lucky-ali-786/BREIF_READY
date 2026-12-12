'use client';

import {
  MAX_MEDIA_BYTES,
  resolveAndNormalizeMediaMime,
} from './mediaValidation';

export const MAX_MEDIA_UPLOAD_BYTES = MAX_MEDIA_BYTES;
export const MAX_RECORDING_SECONDS = 60;
const IMAGE_COMPRESS_THRESHOLD_BYTES = 1.5 * 1024 * 1024;
const MAX_IMAGE_WIDTH = 1600;

export const AUDIO_ACCEPT =
  '.ogg,.opus,.mp3,.m4a,.wav,.webm,.aac,audio/ogg,audio/opus,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/wav,audio/webm,audio/aac';
export const IMAGE_ACCEPT =
  '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

const RECORDER_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
];

export function pickSupportedRecorderMime(): string | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return null;
  }
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'audio/webm';
  }
  for (const mime of RECORDER_MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export function extensionForRecordedMime(mime: string): string {
  const base = (mime || '').split(';')[0].trim().toLowerCase();
  if (base === 'audio/mp4' || base === 'audio/x-m4a') return 'm4a';
  if (base === 'audio/ogg' || base === 'audio/opus') return 'ogg';
  return 'webm';
}

export function formatRecordingClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.min(MAX_RECORDING_SECONDS, Math.floor(totalSeconds)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function detectMediaKind(file: File): 'voice' | 'screenshot' | null {
  const { mediaType } = resolveAndNormalizeMediaMime(file.type, file.name);
  if (mediaType === 'audio') return 'voice';
  if (mediaType === 'image') return 'screenshot';
  return null;
}

export async function compressImageIfNeeded(
  file: File
): Promise<{ file: File; corrupt?: boolean }> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { file };
  }

  return new Promise<{ file: File; corrupt?: boolean }>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      try {
        if (img.width <= 0 || img.height <= 0) {
          URL.revokeObjectURL(objectUrl);
          resolve({ file, corrupt: true });
          return;
        }
        if (file.size <= IMAGE_COMPRESS_THRESHOLD_BYTES) {
          URL.revokeObjectURL(objectUrl);
          resolve({ file });
          return;
        }

        const scale =
          img.width > MAX_IMAGE_WIDTH ? MAX_IMAGE_WIDTH / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve({ file });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve({ file });
              return;
            }
            const nextName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
            resolve({
              file: new File([blob], nextName, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              }),
            });
          },
          'image/jpeg',
          0.82
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve({ file });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ file, corrupt: true });
    };

    img.src = objectUrl;
  });
}

export interface IngestMediaResponse {
  ok: boolean;
  mediaType?: 'audio' | 'image';
  kind?: 'voice' | 'screenshot';
  transcript?: string;
  detectedLanguage?: string;
  warnings?: string[];
  error?: string;
}

export async function uploadMediaForTranscription(
  rawFile: File,
  signal?: AbortSignal
): Promise<IngestMediaResponse> {
  if (!rawFile || rawFile.size === 0) {
    return {
      ok: false,
      error: 'Selected file is empty. Choose a valid voice note or screenshot.',
    };
  }

  const kind = detectMediaKind(rawFile);
  if (!kind) {
    return {
      ok: false,
      error:
        'Unsupported file type. Upload a voice note (.ogg, .opus, .mp3, .m4a, .wav, .webm, .aac) or screenshot (.png, .jpg, .webp).',
    };
  }

  let preparedFile = rawFile;
  if (kind === 'screenshot') {
    const compressed = await compressImageIfNeeded(rawFile);
    if (compressed.corrupt) {
      return {
        ok: false,
        error:
          'That image could not be opened. Try exporting a fresh PNG or JPG screenshot.',
      };
    }
    preparedFile = compressed.file;
  }

  if (preparedFile.size > MAX_MEDIA_UPLOAD_BYTES) {
    return {
      ok: false,
      error:
        kind === 'voice'
          ? 'Audio file exceeds the 4 MB limit. Try a shorter voice note (under ~2 minutes).'
          : 'Screenshot still exceeds the 4 MB limit after compression. Try cropping or uploading a smaller image.',
    };
  }

  const formData = new FormData();
  formData.append('file', preparedFile);

  const res = await fetch('/api/ingest-media', {
    method: 'POST',
    body: formData,
    signal,
  });

  const data = (await res.json()) as IngestMediaResponse;
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      error: data.error || 'Could not process that file right now.',
    };
  }

  return {
    ...data,
    kind: data.kind || (data.mediaType === 'audio' ? 'voice' : 'screenshot'),
  };
}

import { describe, expect, it } from 'vitest';
import {
  MAX_MEDIA_BYTES,
  resolveAndNormalizeMediaMime,
} from '@/lib/mediaValidation';
import {
  extensionForRecordedMime,
  formatRecordingClock,
} from '@/lib/mediaIntake';

describe('mediaValidation', () => {
  it('strips codec parameters from browser MediaRecorder audio MIME types', () => {
    const res = resolveAndNormalizeMediaMime(
      'audio/webm;codecs=opus',
      'voice-note.webm'
    );
    expect(res).toEqual({
      mediaType: 'audio',
      baseMime: 'audio/webm',
      geminiMime: 'audio/webm',
    });
  });

  it('maps audio/x-m4a, audio/mp3, and audio/opus to Gemini-compatible MIME types', () => {
    expect(resolveAndNormalizeMediaMime('audio/x-m4a', 'memo.m4a')).toEqual({
      mediaType: 'audio',
      baseMime: 'audio/x-m4a',
      geminiMime: 'audio/mp4',
    });

    expect(resolveAndNormalizeMediaMime('audio/mp3', 'voice.mp3')).toEqual({
      mediaType: 'audio',
      baseMime: 'audio/mp3',
      geminiMime: 'audio/mpeg',
    });

    expect(resolveAndNormalizeMediaMime('audio/opus', 'ptt.opus')).toEqual({
      mediaType: 'audio',
      baseMime: 'audio/opus',
      geminiMime: 'audio/ogg',
    });
  });

  it('falls back to file extension when browser MIME type is empty or application/octet-stream', () => {
    expect(
      resolveAndNormalizeMediaMime(
        'application/octet-stream',
        'WhatsApp-PTT.opus'
      )
    ).toEqual({
      mediaType: 'audio',
      baseMime: 'audio/opus',
      geminiMime: 'audio/ogg',
    });

    expect(resolveAndNormalizeMediaMime('', 'client-chat.JPG')).toEqual({
      mediaType: 'image',
      baseMime: 'image/jpeg',
      geminiMime: 'image/jpeg',
    });
  });

  it('accepts allowed screenshot image formats and rejects unsupported file types', () => {
    expect(resolveAndNormalizeMediaMime('image/png', 'chat.png')).toEqual({
      mediaType: 'image',
      baseMime: 'image/png',
      geminiMime: 'image/png',
    });

    expect(resolveAndNormalizeMediaMime('image/webp', 'shot.webp')).toEqual({
      mediaType: 'image',
      baseMime: 'image/webp',
      geminiMime: 'image/webp',
    });

    expect(
      resolveAndNormalizeMediaMime('application/pdf', 'proposal.pdf')
    ).toEqual({
      mediaType: null,
      baseMime: 'application/pdf',
      geminiMime: 'application/pdf',
    });
  });

  it('enforces a strict 4 MB server payload limit', () => {
    expect(MAX_MEDIA_BYTES).toBe(4 * 1024 * 1024);
  });
});

describe('mediaIntake helpers', () => {
  it('picks file extensions matching recorded audio MIME types', () => {
    expect(extensionForRecordedMime('audio/webm;codecs=opus')).toBe('webm');
    expect(extensionForRecordedMime('audio/mp4')).toBe('m4a');
    expect(extensionForRecordedMime('audio/ogg')).toBe('ogg');
    expect(extensionForRecordedMime('')).toBe('webm');
  });

  it('formats recording clock cleanly as MM:SS', () => {
    expect(formatRecordingClock(0)).toBe('00:00');
    expect(formatRecordingClock(9)).toBe('00:09');
    expect(formatRecordingClock(60)).toBe('01:00');
  });
});

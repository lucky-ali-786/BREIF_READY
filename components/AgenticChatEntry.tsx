'use client';

import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  EnvelopeSimple,
  FileAudio,
  ImageSquare,
  Microphone,
  Plus,
  SpinnerGap,
  StopCircle,
  WarningCircle,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_PRESETS, type SamplePreset } from '../data/samplePresets';
import { MAX_CLIENT_MESSAGE_CHARS } from '../lib/guardrails';
import {
  AUDIO_ACCEPT,
  IMAGE_ACCEPT,
  MAX_RECORDING_SECONDS,
  detectMediaKind,
  extensionForRecordedMime,
  formatRecordingClock,
  pickSupportedRecorderMime,
  uploadMediaForTranscription,
} from '../lib/mediaIntake';
import { sanitizePastedPlainText } from '../lib/sanitize';
import type {
  CustomTemplate,
  MediaSourceMeta,
  ProjectType,
  SourceChannel,
} from '../lib/types';
import {
  combineParsedWhatsAppMessages,
  parseWhatsAppExport,
} from '../lib/whatsappParser';
import { ChatboxWireframeReveal } from './ChatboxWireframeReveal';
import { LiveIntakePhoneShowcase } from './LiveIntakePhoneShowcase';
import { PixelBuildButton } from './PixelBuildButton';
import { TestimonialsMarqueeGrid } from './TestimonialsMarqueeGrid';
import { ThemeCompareSlider } from './ThemeCompareSlider';
import { WhatsAppImportBar } from './WhatsAppImportBar';
import { WorkflowHoverShowcase } from './WorkflowHoverShowcase';

interface AgenticChatEntryProps {
  theme: 'light' | 'dark';
  onSetTheme: (next: 'light' | 'dark') => void;
  draftMessage: string;
  sourceChannel: SourceChannel;
  selectedProjectType: 'auto' | ProjectType;
  customTemplates: CustomTemplate[];
  mediaSourceMeta: MediaSourceMeta | null;
  loading: boolean;
  whatsAppCloudActive: boolean;
  onOpenWhatsAppModal: () => void;
  onOpenTemplateBuilder: () => void;
  onChangeDraft: (text: string) => void;
  onChangeMediaSourceMeta: (meta: MediaSourceMeta | null) => void;
  onChangeChannel: (channel: SourceChannel) => void;
  onChangeProjectType: (type: 'auto' | ProjectType) => void;
  onSubmit: () => void;
  onSelectSample: (preset: SamplePreset) => void;
  savedProjects?: Array<{
    id: string;
    title: string;
    briefVersion: 'v1' | 'v2';
  }>;
  onResumeProject?: (projectId: string) => void;
  onToast?: (text: string, tone?: 'success' | 'info') => void;
}

export function AgenticChatEntry({
  theme,
  onSetTheme,
  draftMessage,
  sourceChannel,
  selectedProjectType,
  customTemplates,
  mediaSourceMeta,
  loading,
  whatsAppCloudActive,
  onOpenWhatsAppModal,
  onOpenTemplateBuilder,
  onChangeDraft,
  onChangeMediaSourceMeta,
  onChangeChannel,
  onChangeProjectType,
  onSubmit,
  onSelectSample,
  savedProjects,
  onResumeProject,
  onToast,
}: AgenticChatEntryProps) {
  const [mediaUploading, setMediaUploading] = useState<
    'voice' | 'screenshot' | null
  >(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [shortInputHelper, setShortInputHelper] = useState(false);
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [heroPhraseIdx, setHeroPhraseIdx] = useState(0);
  const [heroPhraseHovered, setHeroPhraseHovered] = useState(false);

  const HERO_OUTCOMES = [
    { label: 'clear brief.', note: 'Facts locked to client words' },
    { label: 'locked scope.', note: 'Vague gaps caught early' },
    { label: 'signed PDF.', note: 'Ready to quote in 2 mins' },
  ] as const;

  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const mediaAbortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const cancelRecordingRef = useRef(false);

  const stopMicTracks = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      mediaAbortRef.current?.abort();
      cancelRecordingRef.current = true;
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {}
      stopMicTracks();
    };
  }, []);

  const pastedExportPreview = useMemo(() => {
    if (!draftMessage || draftMessage.length < 24) return null;
    const parsed = parseWhatsAppExport(draftMessage);
    if (!parsed.isStructuredExport || parsed.messages.length === 0) return null;
    return parsed;
  }, [draftMessage]);

  const handleIngestMediaFile = async (file: File) => {
    const kind = detectMediaKind(file);
    if (!kind) {
      setMediaError(
        'Unsupported file type. Choose a voice note (.ogg, .mp3, .m4a, .wav, .webm) or screenshot (.png, .jpg, .webp).'
      );
      return;
    }

    mediaAbortRef.current?.abort();
    const controller = new AbortController();
    mediaAbortRef.current = controller;

    setMediaError(null);
    setMediaUploading(kind);

    try {
      const result = await uploadMediaForTranscription(file, controller.signal);
      if (controller.signal.aborted) return;

      if (!result.ok) {
        setMediaError(
          result.error ||
            'Could not read that file right now. You can paste the message text directly.'
        );
        return;
      }

      const transcript = (result.transcript || '').trim();
      if (!transcript) {
        setMediaError(
          result.warnings?.[0] ||
            'No clear text or speech was found in that file. Your existing draft was kept untouched.'
        );
        return;
      }

      const combined = draftMessage.trim()
        ? `${draftMessage.trim()}\n\n${transcript}`
        : transcript;

      onChangeDraft(combined.slice(0, MAX_CLIENT_MESSAGE_CHARS));
      onChangeMediaSourceMeta({
        kind: result.kind || kind,
        detectedLanguage: result.detectedLanguage || 'English/Hinglish',
        fileName: file.name,
        warnings: result.warnings || [],
      });
      setShortInputHelper(false);
      onToast?.(
        kind === 'voice'
          ? 'Voice note transcribed — review text before building brief'
          : 'Screenshot text extracted — review before building brief',
        'success'
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMediaError('Upload cancelled.');
        return;
      }
      setMediaError(
        'Could not process that file right now. Check your connection or paste text directly.'
      );
    } finally {
      if (mediaAbortRef.current === controller) {
        setMediaUploading(null);
      }
    }
  };

  const handleCancelMediaUpload = () => {
    mediaAbortRef.current?.abort();
    setMediaUploading(null);
  };

  const handleStopMicRecording = (discard = false) => {
    cancelRecordingRef.current = discard;
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        stopMicTracks();
        setIsRecordingMic(false);
        setRecordingSeconds(0);
      }
    } else {
      stopMicTracks();
      setIsRecordingMic(false);
      setRecordingSeconds(0);
    }
  };

  const handleStartMicRecording = async () => {
    if (isRecordingMic || mediaUploading || loading) return;
    setMediaError(null);

    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMediaError(
        'Microphone recording is not supported in this browser. Use Upload Voice to transcribe an audio file instead.'
      );
      return;
    }

    const supportedMime = pickSupportedRecorderMime();
    if (supportedMime === null) {
      setMediaError(
        'Microphone recording is not available here. Use Upload Voice to upload an audio file instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelRecordingRef.current = false;

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stopMicTracks();
        recorderRef.current = null;
        setIsRecordingMic(false);
        setRecordingSeconds(0);
        setMediaError(
          'Recording stopped unexpectedly. Try again or use Upload Voice instead.'
        );
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || supportedMime || 'audio/webm';
        const parts = [...chunksRef.current];
        chunksRef.current = [];
        recorderRef.current = null;
        stopMicTracks();
        setIsRecordingMic(false);
        setRecordingSeconds(0);

        if (cancelRecordingRef.current) {
          cancelRecordingRef.current = false;
          return;
        }

        const blob = new Blob(parts, { type: mime });
        if (blob.size === 0) {
          setMediaError(
            'No audio was captured. Speak closer to the mic or use Upload Voice.'
          );
          return;
        }

        const ext = extensionForRecordedMime(mime);
        const recordedFile = new File([blob], `voice-note.${ext}`, {
          type: mime,
          lastModified: Date.now(),
        });
        void handleIngestMediaFile(recordedFile);
      };

      recorder.start(250);
      setIsRecordingMic(true);
      setRecordingSeconds(0);

      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            handleStopMicRecording(false);
            return MAX_RECORDING_SECONDS;
          }
          return next;
        });
      }, 1000);
    } catch {
      stopMicTracks();
      setIsRecordingMic(false);
      setRecordingSeconds(0);
      setMediaError(
        'Microphone permission was denied or no mic was found. Use Upload Voice to transcribe an audio file instead.'
      );
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files || []);
    const pastedImage = files.find((f) => f.type.startsWith('image/'));
    if (pastedImage) {
      e.preventDefault();
      void handleIngestMediaFile(pastedImage);
      return;
    }

    const html = e.clipboardData.getData('text/html');
    if (html) {
      e.preventDefault();
      const plain = sanitizePastedPlainText(html);
      const target = e.currentTarget;
      const start = target.selectionStart ?? draftMessage.length;
      const end = target.selectionEnd ?? draftMessage.length;
      const next = (
        draftMessage.slice(0, start) +
        plain +
        draftMessage.slice(end)
      ).slice(0, MAX_CLIENT_MESSAGE_CHARS);
      onChangeDraft(next);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsDraggingMedia(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (detectMediaKind(file)) {
      void handleIngestMediaFile(file);
    } else {
      setMediaError(
        'Drop a voice note (.ogg, .mp3, .m4a, .wav) or screenshot (.png, .jpg, .webp).'
      );
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftMessage.trim();
    if (!trimmed || loading || mediaUploading || isRecordingMic) return;
    if (trimmed.length < 10) {
      setShortInputHelper(true);
      return;
    }
    setShortInputHelper(false);
    onSubmit();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      const trimmed = draftMessage.trim();
      if (!trimmed || loading || mediaUploading || isRecordingMic) return;
      if (trimmed.length < 10) {
        setShortInputHelper(true);
        return;
      }
      setShortInputHelper(false);
      onSubmit();
    }
  };

  const cafeSample = SAMPLE_PRESETS[0];
  const nearCharLimit = draftMessage.length >= 4500;

  return (
    <div className="flex-1 bg-white dark:bg-[#09090B] transition-colors">
      <section
        id="composer"
        aria-label="Start a new project brief"
        className="border-b border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 flex flex-col justify-between gap-7">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] tracking-[-0.01em]">
                  Client intake workspace for studios &amp; freelancers
                </p>
                <h1 className="font-heading text-[38px] sm:text-[46px] lg:text-[52px] font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6] text-balance">
                  Turn messy client chats into a{' '}
                  <span className="relative inline-flex items-center align-baseline">
                    <motion.button
                      type="button"
                      data-testid="hero-clear-brief-pill"
                      onMouseEnter={() => setHeroPhraseHovered(true)}
                      onMouseLeave={() => setHeroPhraseHovered(false)}
                      onFocus={() => setHeroPhraseHovered(true)}
                      onBlur={() => setHeroPhraseHovered(false)}
                      onClick={() =>
                        setHeroPhraseIdx((prev) => (prev + 1) % HERO_OUTCOMES.length)
                      }
                      whileHover={{ y: -2, scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                      aria-label={`Interactive highlight: ${HERO_OUTCOMES[heroPhraseIdx].label} Click to cycle outcome`}
                      className="relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] dark:from-[#2563EB] dark:to-[#3B82F6] px-3 py-0.5 text-white shadow-[0_8px_22px_-6px_rgba(29,78,216,0.55)] ring-1 ring-white/20 cursor-pointer select-none align-baseline"
                    >
                      <motion.span
                        aria-hidden="true"
                        initial={false}
                        animate={{
                          x: heroPhraseHovered ? '140%' : '-140%',
                          opacity: heroPhraseHovered ? 0.55 : 0,
                        }}
                        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                      />

                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={HERO_OUTCOMES[heroPhraseIdx].label}
                          initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                          exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                          transition={{ duration: 0.22, ease: 'easeOut' }}
                          className="relative z-10 inline-block"
                        >
                          {HERO_OUTCOMES[heroPhraseIdx].label}
                        </motion.span>
                      </AnimatePresence>

                      <motion.span
                        aria-hidden="true"
                        initial={false}
                        animate={{
                          scale: heroPhraseHovered ? 1 : 0.75,
                          opacity: heroPhraseHovered ? 1 : 0.85,
                          rotate: heroPhraseHovered ? 0 : -12,
                        }}
                        transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                        className="relative z-10 inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white/20 text-[#A7F3D0] shrink-0"
                      >
                        <CheckCircle size={18} weight="fill" />
                      </motion.span>
                    </motion.button>

                    <AnimatePresence>
                      {heroPhraseHovered && (
                        <motion.span
                          initial={{ opacity: 0, y: -4, scale: 0.94 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.96 }}
                          transition={{ type: 'spring', stiffness: 440, damping: 26 }}
                          className="pointer-events-none absolute left-0 top-[calc(100%+6px)] z-20 inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2.5 py-1 text-[11px] font-medium tracking-normal text-[#1E3A8A] dark:text-[#93C5FD] shadow-[0_8px_20px_rgba(15,23,42,0.12)] whitespace-nowrap"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                          <span>{HERO_OUTCOMES[heroPhraseIdx].note}</span>
                          <span className="text-[#94A3B8]">· Click</span>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </h1>
                <p className="text-[15px] leading-[1.65] text-[#475569] dark:text-[#9A9AA6] max-w-[46ch]">
                  Paste a WhatsApp chat, upload a voice note, or drop a
                  screenshot. BriefReady separates confirmed facts from scope
                  gaps, generates a 30-second client reply link, and exports a
                  sign-off PDF.
                </p>

                <ol className="grid grid-cols-3 gap-2 pt-1 text-[11px] text-[#475569] dark:text-[#9A9AA6]">
                  {[
                    { num: '01', label: 'Paste or upload' },
                    { num: '02', label: 'Verify scope' },
                    { num: '03', label: 'Reply link & PDF' },
                  ].map((step) => (
                    <motion.li
                      key={step.num}
                      whileHover={{ y: -2 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                      className="rounded-lg border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] px-2.5 py-2 hover:border-[#93C5FD] dark:hover:border-[#3B82F6]/60 hover:shadow-[0_4px_14px_rgba(29,78,216,0.08)] transition-colors"
                    >
                      <span className="font-mono font-semibold text-[#1D4ED8] dark:text-[#60A5FA] block">
                        {step.num}
                      </span>
                      <span className="font-medium text-[#0F172A] dark:text-[#F4F4F6]">
                        {step.label}
                      </span>
                    </motion.li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#23232C]">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#9A9AA6]">
                  Or test with a realistic sample in one click
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {SAMPLE_PRESETS.map((preset) => (
                    <motion.button
                      key={preset.id}
                      type="button"
                      data-testid={`sample-preset-${preset.id}`}
                      onClick={() => onSelectSample(preset)}
                      disabled={loading}
                      whileHover={{ y: -1.5 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                      className="group inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-3 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E4E4EA] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] hover:shadow-[0_4px_12px_rgba(37,99,235,0.1)] transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      <span>{preset.shortLabel}</span>
                      <ArrowUpRight
                        size={12}
                        weight="regular"
                        className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </motion.button>
                  ))}
                </div>
              </div>

              {savedProjects && savedProjects.length > 0 && onResumeProject && (
                <div
                  data-testid="entry-saved-projects-strip"
                  className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#23232C]"
                >
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#9A9AA6]">
                    Resume a saved project on this device
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {savedProjects.slice(0, 4).map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        data-testid={`resume-project-${proj.id}`}
                        onClick={() => onResumeProject(proj.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] dark:border-blue-500/30 bg-[#EFF6FF]/70 dark:bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#DBEAFE] dark:hover:bg-blue-500/20 max-w-[180px] transition-colors"
                      >
                        <span className="truncate">{proj.title}</span>
                        <span className="font-mono text-[10px] opacity-80 shrink-0">
                          {proj.briefVersion}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 flex flex-col gap-2.5 min-w-0">
              <div
                data-testid="media-intake-toolbar"
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept={AUDIO_ACCEPT}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleIngestMediaFile(f);
                    }}
                    className="hidden"
                  />
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept={IMAGE_ACCEPT}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleIngestMediaFile(f);
                    }}
                    className="hidden"
                  />

                  <button
                    type="button"
                    data-testid="upload-voice-note-btn"
                    onClick={() => audioInputRef.current?.click()}
                    disabled={Boolean(mediaUploading) || isRecordingMic || loading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2.5 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E4E4EA] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <FileAudio
                      size={14}
                      weight="duotone"
                      className="text-[#1D4ED8] dark:text-[#60A5FA]"
                    />
                    <span>Upload Voice</span>
                  </button>

                  {isRecordingMic ? (
                    <button
                      type="button"
                      data-testid="stop-mic-record-btn"
                      onClick={() => handleStopMicRecording(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/15 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/25 transition-colors whitespace-nowrap"
                    >
                      <StopCircle size={14} weight="fill" />
                      <span>Stop</span>
                      <span className="font-mono text-[11px] tabular-nums">
                        {formatRecordingClock(recordingSeconds)} / 01:00
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="record-mic-btn"
                      onClick={() => void handleStartMicRecording()}
                      disabled={Boolean(mediaUploading) || loading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2.5 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E4E4EA] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <Microphone
                        size={14}
                        weight="duotone"
                        className="text-[#1D4ED8] dark:text-[#60A5FA]"
                      />
                      <span>Record Mic</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="upload-screenshot-btn"
                    onClick={() => imageInputRef.current?.click()}
                    disabled={Boolean(mediaUploading) || isRecordingMic || loading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2.5 py-1.5 text-xs font-medium text-[#334155] dark:text-[#E4E4EA] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <ImageSquare
                      size={14}
                      weight="duotone"
                      className="text-[#1D4ED8] dark:text-[#60A5FA]"
                    />
                    <span>Upload Screenshot</span>
                  </button>

                  <WhatsAppImportBar
                    compact
                    disabled={Boolean(mediaUploading) || isRecordingMic || loading}
                    onImportMessages={(combinedText) => {
                      onChangeDraft(combinedText);
                      onChangeChannel('whatsapp');
                      setShortInputHelper(false);
                    }}
                    onToast={onToast}
                  />
                </div>
              </div>

              <ChatboxWireframeReveal>
                <div
                  data-testid="home-chatbox-beam"
                  className="chatbox-beam-shell flex flex-col"
                >
                  <form
                    onSubmit={handleFormSubmit}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingMedia(true);
                    }}
                    onDragLeave={(e) => {
                      if (e.currentTarget === e.target) {
                        setIsDraggingMedia(false);
                      }
                    }}
                    onDrop={handleDrop}
                    className={`flex flex-col justify-between rounded-[16px] bg-white dark:bg-[#131318] shadow-[0_12px_36px_rgba(15,23,42,0.06)] dark:shadow-[0_16px_42px_rgba(0,0,0,0.55)] transition-colors duration-150 overflow-hidden ${
                      isDraggingMedia
                        ? 'ring-2 ring-dashed ring-[#2563EB] bg-[#EFF6FF]/40 dark:bg-blue-500/10'
                        : ''
                    }`}
                  >
                    <div className="p-4 sm:p-5 space-y-2.5">
                      {isRecordingMic && (
                        <div
                          data-testid="mic-recording-banner"
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50/80 dark:bg-red-500/10 px-3 py-2 text-xs text-red-800 dark:text-red-200"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-block h-2 w-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                            <span className="font-medium">
                              Recording voice note...
                            </span>
                            <span className="font-mono text-[11px] tabular-nums">
                              {formatRecordingClock(recordingSeconds)} / 01:00
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStopMicRecording(false)}
                              className="inline-flex items-center gap-1 rounded-md bg-red-600 hover:bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              <StopCircle size={12} weight="fill" />
                              <span>Stop &amp; Transcribe</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStopMicRecording(true)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 dark:border-red-500/30 bg-white dark:bg-[#0E0E12] px-2 py-1 text-[11px] font-medium text-red-700 dark:text-red-300"
                            >
                              <X size={11} weight="bold" />
                              <span>Cancel</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {mediaUploading && (
                        <div
                          data-testid="media-upload-progress"
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/15 px-3 py-2 text-xs text-[#1E3A8A] dark:text-blue-200"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <SpinnerGap
                              size={14}
                              weight="bold"
                              className="animate-spin text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                            />
                            <span className="truncate font-medium">
                              {mediaUploading === 'voice'
                                ? 'Transcribing voice note...'
                                : 'Reading chat screenshot...'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleCancelMediaUpload}
                            className="inline-flex items-center gap-1 rounded-md border border-[#93C5FD] dark:border-blue-400/30 bg-white dark:bg-[#0E0E12] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#F8FAFC] shrink-0"
                          >
                            <X size={11} weight="bold" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      )}

                      {mediaError && (
                        <div
                          role="alert"
                          data-testid="media-upload-error"
                          className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-500/10 px-3 py-2 text-xs text-[#92400E] dark:text-amber-300"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <WarningCircle
                              size={14}
                              weight="duotone"
                              className="shrink-0 mt-0.5"
                            />
                            <span className="leading-snug">{mediaError}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMediaError(null)}
                            aria-label="Dismiss media notice"
                            className="shrink-0 p-0.5 hover:opacity-75"
                          >
                            <X size={12} weight="bold" />
                          </button>
                        </div>
                      )}

                      {mediaSourceMeta && (
                        <div
                          data-testid="media-source-chip"
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#DBEAFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/10 px-3 py-1.5 font-mono text-[11px] text-[#1D4ED8] dark:text-[#60A5FA]"
                        >
                          <span className="truncate">
                            Source:{' '}
                            {mediaSourceMeta.kind === 'voice'
                              ? 'Voice Note'
                              : 'Chat Screenshot'}{' '}
                            · {mediaSourceMeta.detectedLanguage} · Review before
                            analyzing
                          </span>
                          <button
                            type="button"
                            onClick={() => onChangeMediaSourceMeta(null)}
                            aria-label="Clear source label"
                            className="shrink-0 hover:opacity-75"
                          >
                            <X size={12} weight="bold" />
                          </button>
                        </div>
                      )}

                      <label htmlFor="front-agentic-composer" className="sr-only">
                        Paste client message
                      </label>
                      <textarea
                        id="front-agentic-composer"
                        data-wireframe-part="textarea"
                        value={draftMessage}
                        onChange={(e) => {
                          onChangeDraft(
                            e.target.value.slice(0, MAX_CLIENT_MESSAGE_CHARS)
                          );
                          if (e.target.value.trim().length >= 10) {
                            setShortInputHelper(false);
                          }
                        }}
                        onPaste={handlePaste}
                        onKeyDown={handleKeyDown}
                        rows={4}
                        placeholder="Paste a client's WhatsApp message or email, press Ctrl+V to paste a screenshot, or drop a voice note here (English or Hinglish)..."
                        className="min-h-[92px] w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#0F172A] dark:text-[#F4F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6E6E7B] focus:outline-none focus-visible:shadow-none break-words"
                      />

                      {shortInputHelper && (
                        <p
                          role="alert"
                          data-testid="short-input-helper"
                          className="text-xs text-[#B45309] dark:text-amber-400"
                        >
                          Add a little more client detail (at least 10
                          characters) or click one of the sample inquiries on
                          the left.
                        </p>
                      )}

                      {pastedExportPreview && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DBEAFE] dark:border-blue-500/30 bg-[#EFF6FF] dark:bg-blue-500/10 px-3 py-2 text-xs">
                          <span className="text-[#1E3A8A] dark:text-blue-200">
                            WhatsApp chat timestamps detected (
                            {pastedExportPreview.messages.length} messages
                            {pastedExportPreview.filteredSystemCount > 0
                              ? `, ${pastedExportPreview.filteredSystemCount} system lines`
                              : ''}
                            )
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            {pastedExportPreview.suggestedClientSender && (
                              <button
                                type="button"
                                onClick={() => {
                                  const cleaned = sanitizePastedPlainText(
                                    combineParsedWhatsAppMessages(
                                      pastedExportPreview.messages,
                                      {
                                        mode: 'client_only',
                                        clientSender:
                                          pastedExportPreview.suggestedClientSender,
                                        maxChars: MAX_CLIENT_MESSAGE_CHARS,
                                      }
                                    )
                                  ).trim();
                                  if (cleaned) {
                                    onChangeDraft(cleaned);
                                    onToast?.(
                                      `Kept messages from ${pastedExportPreview.suggestedClientSender}`,
                                      'success'
                                    );
                                  }
                                }}
                                className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                              >
                                Keep {pastedExportPreview.suggestedClientSender}{' '}
                                only
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const cleaned = sanitizePastedPlainText(
                                  combineParsedWhatsAppMessages(
                                    pastedExportPreview.messages,
                                    {
                                      mode: 'all',
                                      maxChars: MAX_CLIENT_MESSAGE_CHARS,
                                    }
                                  )
                                ).trim();
                                if (cleaned) {
                                  onChangeDraft(cleaned);
                                  onToast?.(
                                    'Cleaned WhatsApp timestamps and system lines',
                                    'success'
                                  );
                                }
                              }}
                              className="font-medium text-[#475569] dark:text-[#D4D4DC] hover:text-[#0F172A] dark:hover:text-white whitespace-nowrap"
                            >
                              Clean all
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div
                      data-wireframe-part="divider"
                      className="border-t border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] px-4 sm:px-5 py-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <div
                            role="group"
                            aria-label="Message channel"
                            data-wireframe-part="channel"
                            className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#1A1A22] p-0.5"
                          >
                            <button
                              type="button"
                              onClick={() => onChangeChannel('whatsapp')}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] ${
                                sourceChannel === 'whatsapp'
                                  ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                                  : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                              }`}
                            >
                              <WhatsappLogo size={13} weight="regular" />
                              <span>WhatsApp</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onChangeChannel('email')}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] ${
                                sourceChannel === 'email'
                                  ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                                  : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                              }`}
                            >
                              <EnvelopeSimple size={13} weight="regular" />
                              <span>Email</span>
                            </button>
                          </div>

                          <div
                            role="group"
                            aria-label="Project type"
                            data-wireframe-part="project-type"
                            className="inline-flex flex-wrap items-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#1A1A22] p-0.5"
                          >
                            {(['auto', 'website', 'logo', 'app'] as const).map(
                              (type) => {
                                const active = selectedProjectType === type;
                                return (
                                  <button
                                    key={type}
                                    type="button"
                                    onClick={() => onChangeProjectType(type)}
                                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap active:scale-[0.98] ${
                                      active
                                        ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                                        : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                                    }`}
                                  >
                                    {type}
                                  </button>
                                );
                              }
                            )}
                            {customTemplates.map((tpl) => {
                              const active = selectedProjectType === tpl.id;
                              return (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  onClick={() => onChangeProjectType(tpl.id)}
                                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap active:scale-[0.98] max-w-[120px] truncate ${
                                    active
                                      ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                                      : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                                  }`}
                                >
                                  {tpl.name}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              data-testid="open-custom-template-btn"
                              onClick={onOpenTemplateBuilder}
                              className="inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15 transition-colors whitespace-nowrap"
                            >
                              <Plus size={11} weight="bold" />
                              <span>Custom</span>
                            </button>
                          </div>
                        </div>

                        <PixelBuildButton
                          type="submit"
                          loading={loading}
                          disabled={
                            !draftMessage.trim() ||
                            loading ||
                            Boolean(mediaUploading) ||
                            isRecordingMic
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0]/70 dark:border-[#23232C] pt-2 text-[11px]">
                        <button
                          type="button"
                          onClick={onOpenWhatsAppModal}
                          data-testid="whatsapp-status-pill"
                          data-wireframe-part="whatsapp-pill"
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2 py-0.5 font-medium text-[#475569] dark:text-[#D4D4DC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
                        >
                          <WhatsappLogo
                            size={12}
                            weight="duotone"
                            className={
                              whatsAppCloudActive
                                ? 'text-[#059669] dark:text-emerald-400 shrink-0'
                                : 'text-[#1D4ED8] dark:text-[#60A5FA] shrink-0'
                            }
                          />
                          <span>
                            {whatsAppCloudActive
                              ? 'WhatsApp: Cloud API (Optional)'
                              : 'WhatsApp: Manual (Optional)'}
                          </span>
                        </button>

                        <span
                          data-wireframe-part="counter"
                          data-testid="char-counter"
                          className={`font-mono tabular-nums whitespace-nowrap ${
                            nearCharLimit
                              ? 'text-[#B45309] dark:text-amber-400 font-semibold'
                              : 'text-[#64748B] dark:text-[#9A9AA6]'
                          }`}
                        >
                          {draftMessage.length.toLocaleString()} / 5,000 chars
                        </span>
                      </div>
                    </div>
                  </form>
                </div>
              </ChatboxWireframeReveal>
            </div>
          </div>
        </div>
      </section>

      <section
        id="live-preview"
        aria-label="Interactive product preview"
        className="border-b border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#09090B]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-14 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1D4ED8] dark:text-[#60A5FA]">
              Interactive preview
            </p>
            <h2 className="font-heading text-2xl sm:text-[28px] font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6]">
              Built for speed,{' '}
              <span className="inline-block rounded-md bg-[#1D4ED8] dark:bg-[#2563EB] px-2 py-0.5 text-white">
                day or night
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <LiveIntakePhoneShowcase
              samplePreset={cafeSample}
              loading={loading}
              onTrySample={onSelectSample}
            />
            <ThemeCompareSlider theme={theme} onSetTheme={onSetTheme} />
          </div>
        </div>
      </section>

      <WorkflowHoverShowcase
        cafeSample={cafeSample}
        loading={loading}
        onSelectSample={onSelectSample}
      />

      <TestimonialsMarqueeGrid
        loading={loading}
        onSelectSample={onSelectSample}
      />

      <section
        id="examples"
        aria-label="Sample client messages"
        className="border-t border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12]"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-14 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-xl sm:text-2xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6]">
              Explore sample inquiries
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#9A9AA6]">
              Click any inquiry to inspect the extracted brief, quote
              verification, and follow-up questions
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0] dark:divide-[#23232C] rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] overflow-hidden">
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectSample(preset)}
                disabled={loading}
                className="group p-5 text-left flex flex-col justify-between gap-4 hover:bg-[#F8FAFC] dark:hover:bg-[#1A1A22] transition-colors disabled:opacity-50"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      {preset.shortLabel}
                    </span>
                    <span className="text-[#64748B] dark:text-[#9A9AA6] capitalize">
                      {preset.projectType}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-[#9A9AA6] line-clamp-3">
                    &ldquo;{preset.message}&rdquo;
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] group-hover:translate-x-0.5 transition-transform">
                  <span>Open in workspace</span>
                  <ArrowRight size={12} weight="bold" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#09090B]">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#9A9AA6]">
          <span className="font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
            BriefReady
          </span>
          <span>Clear project briefs from everyday client conversations.</span>
        </div>
      </footer>
    </div>
  );
}

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  Mic,
  Music,
  Paperclip,
  Square,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { SCENARIO_PRESETS } from '../config/domain';
import { COPY } from '../config/i18n';
import {
  CLIENT_MAX_RAW_VIDEO_INLINE_BYTES,
  extractAudioFromVideo,
  extractVideoFrames,
  fileToBase64,
  formatBytes,
  formatTimer,
  useVoiceRecorder,
} from '../lib/mediaUtils';
import type { AttachmentKind, LanguageCode, MediaAttachment } from '../types/analysis';

type InputTab = 'write' | 'voice' | 'media';

interface MultimodalComposerProps {
  language: LanguageCode;
  text: string;
  onTextChange: (val: string) => void;
  attachments: MediaAttachment[];
  onAddAttachment: (att: MediaAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  onClearAll: () => void;
  onSubmit: (overrideText?: string) => void;
  isChecking: boolean;
  onRecordingStateChange: (recording: boolean, seconds: number) => void;
}

export function MultimodalComposer({
  language,
  text,
  onTextChange,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onClearAll,
  onSubmit,
  isChecking,
  onRecordingStateChange,
}: MultimodalComposerProps) {
  const t = COPY[language];
  const [activeTab, setActiveTab] = useState<InputTab>('write');
  const [isDragging, setIsDragging] = useState(false);
  const [isExtractingVideo, setIsExtractingVideo] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);

  const recorder = useVoiceRecorder((att) => {
    onAddAttachment(att);
    onRecordingStateChange(false, 0);
  }, language);

  const activeRecordingSec = recorder.elapsedSec;
  if (recorder.isRecording) {
    queueMicrotask(() => onRecordingStateChange(true, activeRecordingSec));
  }

  const processFile = async (file: File, forcedKind?: AttachmentKind) => {
    setLocalError(null);
    const kind: AttachmentKind =
      forcedKind ||
      (file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('audio/')
          ? 'audio'
          : file.type.startsWith('video/')
            ? 'video'
            : 'text');

    if (kind === 'video') {
      setIsExtractingVideo(true);
      try {
        const [{ frames, durationSec, posterUrl }, inlineBase64, extractedAudio] =
          await Promise.all([
            extractVideoFrames(file, 4),
            file.size <= CLIENT_MAX_RAW_VIDEO_INLINE_BYTES
              ? fileToBase64(file).catch(() => undefined)
              : Promise.resolve(undefined),
            file.size > CLIENT_MAX_RAW_VIDEO_INLINE_BYTES
              ? extractAudioFromVideo(file).catch(() => null)
              : Promise.resolve(null),
          ]);
        onAddAttachment({
          id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'video',
          name: file.name,
          mimeType: file.type || 'video/mp4',
          sizeBytes: file.size,
          base64Data: inlineBase64,
          videoFrames: frames,
          audioBase64: extractedAudio?.base64Data,
          audioMimeType: extractedAudio?.mimeType,
          durationSec,
          previewUrl: posterUrl,
        });
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to read video frames');
      } finally {
        setIsExtractingVideo(false);
      }
      return;
    }

    if (kind === 'text') {
      const content = await file.text();
      onAddAttachment({
        id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'text',
        name: file.name,
        mimeType: file.type || 'text/plain',
        sizeBytes: file.size,
        textSnippet: content.slice(0, 6000),
      });
      return;
    }

    const base64Data = await fileToBase64(file);
    const previewUrl = URL.createObjectURL(file);
    onAddAttachment({
      id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      name: file.name,
      mimeType: file.type || (kind === 'image' ? 'image/png' : 'audio/mpeg'),
      sizeBytes: file.size,
      base64Data,
      previewUrl,
    });
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: AttachmentKind,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      await processFile(file, kind);
    }
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && attachments.length === 0) {
      setLocalError(t.emptyInputError);
      return;
    }
    setLocalError(null);
    onSubmit();
  };

  const handlePresetClick = (sampleText: string) => {
    setLocalError(null);
    setActiveTab('write');
    onTextChange(sampleText);
    onSubmit(sampleText);
  };

  const presetDotColor = (hint: 'high' | 'caution' | 'safe') =>
    hint === 'high' ? '#E14322' : hint === 'caution' ? '#FE9C1A' : '#418B5C';

  return (
    <div
      id="check"
      aria-label={t.composerLabel}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-[16px] border bg-[#1F1F1F] p-4 transition-colors sm:p-5 ${
        isDragging ? 'border-[#418B5C] ring-1 ring-[#418B5C]' : 'border-white/12'
      }`}
    >
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => handleFileChange(e, 'image')}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm,.mp3,.wav,.ogg,.m4a"
        onChange={(e) => handleFileChange(e, 'audio')}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        onChange={(e) => handleFileChange(e, 'video')}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={textInputRef}
        type="file"
        accept=".txt,.eml,.log,.csv,.json,text/plain"
        onChange={(e) => handleFileChange(e, 'text')}
        className="hidden"
        aria-hidden="true"
      />

      <form onSubmit={handleFormSubmit} className="space-y-4">
        {/* Top Mode Tabs + Clear (Zero Mobile Truncation) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label={t.composerLabel}
            className="grid w-full grid-cols-3 items-center gap-1 rounded-[10px] border border-white/10 bg-[#151515] p-1 sm:inline-flex sm:w-auto"
          >
            {(
              [
                { key: 'write', label: t.tabWrite, Icon: MessageSquareText },
                { key: 'voice', label: t.tabVoice, Icon: Mic },
                { key: 'media', label: t.tabMedia, Icon: Paperclip },
              ] as const
            ).map(({ key, label, Icon }) => {
              const isSelected = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(key)}
                  className={`relative inline-flex cursor-pointer items-center justify-center gap-1 rounded-[7px] px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
                    isSelected ? 'text-white' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="composer-active-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-[7px] bg-[#418B5C]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          {(text.trim().length > 0 || attachments.length > 0) && (
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                onClearAll();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium text-white/65 hover:bg-white/10 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.clearBtn}
            </button>
          )}
        </div>

        {/* Animated Tab Content Switcher */}
        <AnimatePresence mode="wait">
          {activeTab === 'write' && (
            <motion.div
              key="tab-write"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <label htmlFor="triage-input" className="sr-only">
                {t.composerLabel}
              </label>
              <textarea
                id="triage-input"
                rows={4}
                value={text}
                onChange={(e) => {
                  setLocalError(null);
                  onTextChange(e.target.value);
                }}
                placeholder={t.composerPlaceholder}
                className="w-full resize-y rounded-[12px] border border-white/12 bg-[#161616] p-4 text-sm leading-relaxed text-white placeholder:text-white/40 focus:border-[#418B5C] focus:outline-none sm:text-base"
              />
            </motion.div>
          )}

          {activeTab === 'voice' && (
            <motion.div
              key="tab-voice"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="rounded-[12px] border border-white/12 bg-[#161616] p-6 text-center"
            >
            {recorder.isRecording ? (
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-[8px] border border-[#E14322]/40 bg-[#E14322]/15 px-3 py-1 text-xs font-medium text-[#FFC3DF]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#E14322]" />
                  <span>{t.recordingLive}</span>
                  <span className="font-mono-meta">{formatTimer(recorder.elapsedSec)}</span>
                </div>

                <div
                  className="mx-auto flex h-12 max-w-xs items-center justify-center gap-1.5"
                  aria-hidden="true"
                >
                  {recorder.bars.map((height, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${height}%` }}
                      className="w-1.5 rounded-full bg-[#E2F78C] transition-all duration-75"
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    recorder.stopRecording();
                    onRecordingStateChange(false, 0);
                  }}
                  className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-[8px] bg-[#E14322] px-5 text-sm font-medium text-white"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {t.recordStop}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => recorder.startRecording(t.micDenied)}
                  className="mx-auto flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#418B5C] text-white transition-transform hover:scale-105 hover:bg-[#1D6C3A]"
                  aria-label={t.recordStart}
                >
                  <Mic className="h-6 w-6" aria-hidden="true" />
                </button>
                <div>
                  <p className="font-serif-editorial text-2xl text-white">{t.voiceStudioTitle}</p>
                  <p className="mt-1 text-xs text-white/60 sm:text-sm">{t.voiceStudioSub}</p>
                </div>
                <button
                  type="button"
                  onClick={() => recorder.startRecording(t.micDenied)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-[8px] border border-white/15 bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:border-[#E2F78C]"
                >
                  <Mic className="h-3.5 w-3.5 text-[#E2F78C]" aria-hidden="true" />
                  {t.recordStart}
                </button>
              </div>
            )}
            </motion.div>
          )}

          {activeTab === 'media' && (
            <motion.div
              key="tab-media"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="rounded-[12px] border border-dashed border-white/20 bg-[#161616] p-5"
            >
            <div className="mb-4 flex items-center justify-center gap-2 text-center text-xs text-white/65">
              <UploadCloud className="h-4 w-4 text-[#E2F78C]" aria-hidden="true" />
              <span>{t.dropzoneHint}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-[10px] border border-white/12 bg-[#252525] p-3 text-xs font-medium text-white transition-colors hover:border-[#9FDBFF]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#9FDBFF] text-[#1B1B1B]">
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{t.uploadImage}</span>
              </button>

              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-[10px] border border-white/12 bg-[#252525] p-3 text-xs font-medium text-white transition-colors hover:border-[#FFC3DF]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#FFC3DF] text-[#1B1B1B]">
                  <Music className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{t.uploadAudio}</span>
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                disabled={isExtractingVideo}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-[10px] border border-white/12 bg-[#252525] p-3 text-xs font-medium text-white transition-colors hover:border-[#FFE262] disabled:opacity-60"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#FFE262] text-[#1B1B1B]">
                  <Film className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{isExtractingVideo ? t.videoExtracting : t.uploadVideo}</span>
              </button>

              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => textInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-[10px] border border-white/12 bg-[#252525] p-3 text-xs font-medium text-white transition-colors hover:border-[#E2F78C]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#E2F78C] text-[#1B1B1B]">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{t.uploadText}</span>
              </motion.button>
            </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Attached Media Previews */}
        {attachments.length > 0 && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-white/12 bg-[#282828] p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {(att.kind === 'image' || att.kind === 'video') && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-10 w-10 shrink-0 rounded-[6px] object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-[#1F1F1F] text-[#E2F78C]">
                      {att.kind === 'audio' ? (
                        <Music className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">{att.name}</p>
                    <p className="font-mono-meta text-[11px] text-white/55">
                      {att.kind.toUpperCase()} · {formatBytes(att.sizeBytes)}
                      {att.kind === 'video' && att.videoFrames
                        ? ` · ${att.videoFrames.length} ${t.videoFramesLabel}`
                        : ''}
                      {att.durationSec ? ` · ${formatTimer(att.durationSec)}` : ''}
                    </p>
                    {att.kind === 'audio' && att.previewUrl && (
                      <audio controls src={att.previewUrl} className="mt-1 h-7 max-w-full" />
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={t.attachmentRemove}
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Quick Action Bar + Dust Forest Green Submit CTA */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {!recorder.isRecording && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('voice');
                  recorder.startRecording(t.micDenied);
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#282828] px-3 text-xs font-medium text-white hover:border-[#E2F78C]"
              >
                <Mic className="h-3.5 w-3.5 text-[#E2F78C]" aria-hidden="true" />
                {t.tabVoice}
              </button>
            )}
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#282828] px-3 text-xs font-medium text-white hover:border-[#9FDBFF]"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#9FDBFF]" aria-hidden="true" />
              {t.uploadImage}
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              disabled={isExtractingVideo}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#282828] px-3 text-xs font-medium text-white hover:border-[#FFE262] disabled:opacity-60"
            >
              <Film className="h-3.5 w-3.5 text-[#FFE262]" aria-hidden="true" />
              {isExtractingVideo ? t.videoExtracting : t.uploadVideo}
            </button>
          </div>

          <button
            type="submit"
            disabled={isChecking || isExtractingVideo}
            className="dust-btn dust-btn-primary touch-target w-full cursor-pointer px-6 py-3 disabled:opacity-60 sm:w-auto"
          >
            {isChecking ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t.analyzingBtn}</span>
              </span>
            ) : (
              <span className="dust-btn-track">
                <span className="dust-btn-main inline-flex items-center gap-2">
                  <span>{t.analyzeBtn}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="dust-btn-alt" aria-hidden="true">
                  <span>{t.analyzeBtn}</span>
                  <ArrowRight className="h-4 w-4" />
                </span>
              </span>
            )}
          </button>
        </div>

        {(localError || recorder.micError) && (
          <div
            role="alert"
            className="rounded-[10px] border border-[#E14322]/40 bg-[#E14322]/15 px-3.5 py-2.5 text-xs font-medium text-[#FFC3DF]"
          >
            {localError || recorder.micError}
          </div>
        )}

        {/* 1-Tap Sample Chips */}
        <div className="border-t border-white/10 pt-3.5">
          <p className="font-mono-meta mb-2 text-[11px] uppercase tracking-wider text-white/55">
            {t.presetsHeading}
          </p>
          <div className="flex flex-wrap gap-2">
            {SCENARIO_PRESETS.map((preset) => (
              <motion.button
                key={preset.id}
                type="button"
                disabled={isChecking}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => handlePresetClick(preset.text[language])}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[8px] border border-white/15 bg-[#282828] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-white/35 hover:bg-[#333333] disabled:opacity-50"
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: presetDotColor(preset.severityHint) }}
                  className="h-2 w-2 rounded-full"
                />
                <span>{preset.label[language]}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}

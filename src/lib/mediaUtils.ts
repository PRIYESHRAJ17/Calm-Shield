import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaAttachment } from '../types/analysis.ts';
import {
  createReadAloudController,
  type ReadAloudController,
  type SpeechSynthesisLike,
  type UtteranceCtorLike,
} from './readAloud.ts';

export const CLIENT_MAX_INLINE_BYTES = Math.floor(2.8 * 1024 * 1024);
export const CLIENT_MAX_RAW_VIDEO_INLINE_BYTES = Math.floor(2.5 * 1024 * 1024);

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function encodePcm16MonoWavBytes(samples: Float32Array, sampleRate = 16000): Uint8Array {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export async function extractAudioFromVideo(
  file: File,
  maxDurationSec = 65,
): Promise<{ base64Data: string; mimeType: string; durationSec: number } | null> {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  let ctx: AudioContext | null = null;
  try {
    const arrayBuffer = await file.arrayBuffer();
    ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const durationSec = Math.min(decoded.duration, maxDurationSec);
    if (!Number.isFinite(durationSec) || durationSec <= 0.05) return null;

    const targetRate = 16000;
    const frameCount = Math.max(1, Math.floor(durationSec * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);

    // Downmix to mono inside offline context
    const monoBuffer = offline.createBuffer(
      1,
      Math.min(decoded.length, Math.floor(durationSec * decoded.sampleRate)),
      decoded.sampleRate,
    );
    const monoData = monoBuffer.getChannelData(0);
    const chCount = decoded.numberOfChannels;
    for (let ch = 0; ch < chCount; ch++) {
      const chData = decoded.getChannelData(ch);
      for (let i = 0; i < monoData.length; i++) {
        monoData[i] += chData[i] / chCount;
      }
    }

    const src = offline.createBufferSource();
    src.buffer = monoBuffer;
    src.connect(offline.destination);
    src.start(0);

    const rendered = await offline.startRendering();
    const wavBytes = encodePcm16MonoWavBytes(rendered.getChannelData(0), targetRate);
    // Keep extracted audio safely under Vercel 4.5 MB body cap after base64 expansion (~2.9 MB base64)
    if (wavBytes.byteLength > Math.floor(2.2 * 1024 * 1024)) return null;

    return {
      base64Data: uint8ToBase64(wavBytes),
      mimeType: 'audio/wav',
      durationSec: Math.round(decoded.duration),
    };
  } catch {
    return null;
  } finally {
    if (ctx) {
      ctx.close().catch(() => undefined);
    }
  }
}

export async function extractVideoFrames(
  file: File,
  maxFrames = 4,
): Promise<{ frames: string[]; durationSec: number; posterUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Video load timed out')), 10000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Unsupported video format'));
      };
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const width = Math.min(640, video.videoWidth || 640);
    const height = Math.max(
      180,
      Math.round((width / (video.videoWidth || 640)) * (video.videoHeight || 360)),
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    const frames: string[] = [];
    let posterUrl = '';
    const sampleCount = Math.min(maxFrames, Math.max(1, Math.floor(duration) || maxFrames));

    for (let i = 0; i < sampleCount; i++) {
      const targetTime = Math.min(
        Math.max(0.05, ((i + 0.5) / sampleCount) * duration),
        Math.max(0.05, duration - 0.05),
      );
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(() => resolve(), 2500);
        video.onseeked = () => {
          window.clearTimeout(t);
          resolve();
        };
        video.currentTime = targetTime;
      });
      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
      if (i === 0) posterUrl = dataUrl;
      frames.push(dataUrl.split(',')[1] || '');
    }

    return {
      frames: frames.filter(Boolean),
      durationSec: Math.round(duration),
      posterUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function sha256Payload(rawInput: string): Promise<string> {
  const source = rawInput.trim() || 'empty-check-session';
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(source);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < source.length; i++) {
    const c = source.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useSpeechTranscript() {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRef = useRef(false);
  const finalTextRef = useRef('');
  const latestTextRef = useRef('');
  const [transcript, setTranscript] = useState('');

  const stop = useCallback((): string => {
    activeRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
    recognitionRef.current = null;
    return latestTextRef.current.trim();
  }, []);

  const start = useCallback(() => {
    finalTextRef.current = '';
    latestTextRef.current = '';
    setTranscript('');
    if (typeof window === 'undefined') return false;

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return false;

    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      activeRef.current = true;
      let sessionBase = '';
      let currentSessionFull = '';

      rec.onresult = (ev) => {
        let finals = '';
        let interims = '';
        for (let i = 0; i < ev.results.length; i++) {
          const item = ev.results[i];
          const text = item[0]?.transcript || '';
          if (item.isFinal) {
            finals += `${text} `;
          } else {
            interims += `${text} `;
          }
        }
        currentSessionFull = `${finals}${interims}`.trim();
        finalTextRef.current = `${sessionBase} ${finals}`.trim();
        const combined = `${sessionBase} ${currentSessionFull}`.trim();
        latestTextRef.current = combined;
        setTranscript(combined);
      };

      rec.onerror = () => {
        // Silent degradation if SpeechRecognition fails
      };

      rec.onend = () => {
        if (activeRef.current) {
          sessionBase = latestTextRef.current;
          currentSessionFull = '';
          try {
            rec.start();
          } catch {
            activeRef.current = false;
          }
        }
      };

      recognitionRef.current = rec;
      rec.start();
      return true;
    } catch {
      activeRef.current = false;
      return false;
    }
  }, []);

  useEffect(() => () => {
    stop();
  }, [stop]);

  return { transcript, start, stop, getLatest: () => latestTextRef.current.trim() };
}

export function useVoiceRecorder(
  onRecorded: (attachment: MediaAttachment) => void,
) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array(16).fill(18));
  const [micError, setMicError] = useState<string | null>(null);

  const speech = useSpeechTranscript();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);

  const cleanup = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setBars(Array(16).fill(18));
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const startRecording = useCallback(
    async (deniedMessage: string) => {
      setMicError(null);
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMicError(deniedMessage);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : 'audio/webm';

        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];
        startTimeRef.current = Date.now();
        setElapsedSec(0);

        // Optional live browser SpeechRecognition transcript (degrades silently if unsupported)
        speech.start();

        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            analyser.getByteFrequencyData(data);
            const nextBars: number[] = [];
            for (let i = 0; i < 16; i++) {
              const val = data[i % data.length] || 0;
              nextBars.push(Math.max(14, Math.min(100, Math.round((val / 255) * 100))));
            }
            setBars(nextBars);
            rafRef.current = requestAnimationFrame(tick);
          };
          tick();
        } catch {
          // Graceful fallback if AudioContext blocked
        }

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const capturedTranscript = speech.stop();
          const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const previewUrl = URL.createObjectURL(blob);
          const file = new File([blob], `voice-note-${Date.now()}.webm`, {
            type: blob.type || 'audio/webm',
          });
          const base64Data = await fileToBase64(file);
          onRecorded({
            id: `voice-${Date.now()}`,
            kind: 'audio',
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            base64Data,
            previewUrl,
            durationSec,
            transcript: capturedTranscript || undefined,
          });
          cleanup();
          setIsRecording(false);
        };

        recorder.start(250);
        setIsRecording(true);
        timerRef.current = window.setInterval(() => {
          setElapsedSec(Math.round((Date.now() - startTimeRef.current) / 1000));
        }, 500);
      } catch {
        speech.stop();
        cleanup();
        setIsRecording(false);
        setMicError(deniedMessage);
      }
    },
    [cleanup, onRecorded, speech],
  );

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      speech.stop();
      cleanup();
      setIsRecording(false);
    }
  }, [cleanup, speech]);

  return {
    isRecording,
    elapsedSec,
    bars,
    micError,
    setMicError,
    startRecording,
    stopRecording,
    liveTranscript: speech.transcript,
  };
}

export function useVoiceReader() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [unavailableMessage, setUnavailableMessage] = useState<string | null>(null);
  const controllerRef = useRef<ReadAloudController | null>(null);

  const getController = useCallback((): ReadAloudController => {
    if (!controllerRef.current) {
      const synth =
        typeof window !== 'undefined' && 'speechSynthesis' in window
          ? (window.speechSynthesis as unknown as SpeechSynthesisLike)
          : null;
      const UtteranceCtor =
        typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'
          ? (window.SpeechSynthesisUtterance as unknown as UtteranceCtorLike)
          : null;
      controllerRef.current = createReadAloudController({
        synth,
        UtteranceCtor,
        onSpeakingChange: setIsSpeaking,
        onUnavailable: setUnavailableMessage,
      });
    }
    return controllerRef.current;
  }, []);

  const stop = useCallback(() => {
    controllerRef.current?.stop();
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        stop();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      stop();
    };
  }, [stop]);

  const speak = useCallback(
    async (text: string): Promise<boolean> => {
      setUnavailableMessage(null);
      return getController().speak(text);
    },
    [getController],
  );

  return {
    isSpeaking,
    unavailableMessage,
    clearUnavailable: useCallback(() => setUnavailableMessage(null), []),
    speak,
    stop,
  };
}

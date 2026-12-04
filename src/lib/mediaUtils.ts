import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode, MediaAttachment } from '../types/analysis';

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
  // Fallback FNV/deterministic hex when subtle is unavailable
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

export function useVoiceRecorder(onRecorded: (attachment: MediaAttachment) => void) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array(16).fill(18));
  const [micError, setMicError] = useState<string | null>(null);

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

        // Live audio waveform bars via Web Audio API
        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
          // Graceful fallback animated pulse if AudioContext blocked
        }

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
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
        cleanup();
        setIsRecording(false);
        setMicError(deniedMessage);
      }
    },
    [cleanup, onRecorded],
  );

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanup();
      setIsRecording(false);
    }
  }, [cleanup]);

  return {
    isRecording,
    elapsedSec,
    bars,
    micError,
    setMicError,
    startRecording,
    stopRecording,
  };
}

export function useVoiceReader() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => stop, [stop]);

  const speak = useCallback(
    (text: string, language: LanguageCode): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return false;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.96;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [],
  );

  return { isSpeaking, speak, stop };
}

import type { AnalysisResult } from '../types/analysis.ts';

export const READ_ALOUD_UNAVAILABLE_MSG = "Read Aloud isn't available in this browser";

export interface SpeechVoiceLike {
  lang: string;
  name?: string;
  default?: boolean;
}

export interface SpeechUtteranceLike {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  voice: SpeechVoiceLike | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
}

export interface SpeechSynthesisLike {
  getVoices: () => SpeechVoiceLike[];
  speak: (utterance: SpeechUtteranceLike) => void;
  cancel: () => void;
  speaking?: boolean;
  onvoiceschanged?: (() => void) | null;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export type UtteranceCtorLike = new (text: string) => SpeechUtteranceLike;

export function selectEnglishVoice(voices: SpeechVoiceLike[]): SpeechVoiceLike | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const norm = (v: SpeechVoiceLike) => (v.lang || '').trim().toLowerCase().replace('_', '-');

  const exactEnIn = voices.find((v) => norm(v) === 'en-in');
  if (exactEnIn) return exactEnIn;

  const exactEnGbOrUs =
    voices.find((v) => norm(v) === 'en-gb') || voices.find((v) => norm(v) === 'en-us');
  if (exactEnGbOrUs) return exactEnGbOrUs;

  const anyEnglish = voices.find((v) => {
    const l = norm(v);
    return l === 'en' || l.startsWith('en-');
  });
  return anyEnglish || null;
}

export function waitForVoices(
  synth: SpeechSynthesisLike,
  timeoutMs = 500,
): Promise<SpeechVoiceLike[]> {
  const existing = safeGetVoices(synth);
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const prevHandler = synth.onvoiceschanged ?? null;

    const cleanup = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (typeof synth.removeEventListener === 'function') {
        try {
          synth.removeEventListener('voiceschanged', onVoicesChanged);
        } catch {
          // ignore
        }
      }
      if (synth.onvoiceschanged === onVoicesChanged) {
        synth.onvoiceschanged = prevHandler;
      }
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(safeGetVoices(synth));
    };

    const onVoicesChanged = () => {
      const loaded = safeGetVoices(synth);
      if (loaded.length > 0) {
        finish();
      }
    };

    if (typeof synth.addEventListener === 'function') {
      try {
        synth.addEventListener('voiceschanged', onVoicesChanged);
      } catch {
        synth.onvoiceschanged = onVoicesChanged;
      }
    } else {
      synth.onvoiceschanged = onVoicesChanged;
    }

    timer = setTimeout(finish, Math.max(20, timeoutMs));
  });
}

function safeGetVoices(synth: SpeechSynthesisLike): SpeechVoiceLike[] {
  try {
    const list = synth.getVoices();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function formatTextForSpeech(raw: string): string {
  if (!raw) return '';
  let out = raw;
  // Remove JSON objects/arrays or SHA-256 hex hashes
  out = out.replace(/\{[^}]{2,}\}/g, ' ');
  out = out.replace(/\b[0-9a-f]{16,64}\b/gi, ' ');
  // Replace whitelisted spoken domains cleanly and strip raw URLs so browsers do not spell them out
  out = out.replace(/https?:\/\/(?:www\.)?cybercrime\.gov\.in[^\s)>,;"']*/gi, 'cybercrime dot gov dot in');
  out = out.replace(/https?:\/\/(?:www\.)?sancharsaathi\.gov\.in[^\s)>,;"']*/gi, 'Sanchar Saathi portal');
  out = out.replace(/https?:\/\/(?:www\.)?rbi\.org\.in[^\s)>,;"']*/gi, 'R B I website');
  out = out.replace(/\bcybercrime\.gov\.in\b/gi, 'cybercrime dot gov dot in');
  out = out.replace(/\bsancharsaathi\.gov\.in(?:\/[^\s)>,;"']*)?/gi, 'Sanchar Saathi portal');
  out = out.replace(/https?:\/\/[^\s)>,;"']+/gi, 'the link');
  out = out.replace(/\bwww\.[^\s)>,;"']+/gi, 'the website');
  out = out.replace(/[a-z0-9-]+\[\.\][a-z0-9.\[\]-]+/gi, 'that web address');
  // Strip emoji / pictographs
  out = out.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ');
  // Speak helpline 1930 and emergency 112 clearly digit-by-digit
  out = out.replace(/\b1930\b/g, 'one nine three zero');
  out = out.replace(/\b112\b/g, 'one one two');
  // Speak masked asterisks clearly ("****" -> "star star star star")
  out = out.replace(/\*+/g, (m) => {
    const count = Math.min(4, Math.max(2, m.length));
    return ` ${Array(count).fill('star').join(' ')} `;
  });
  // Clean leading step numbering like "1. " or "Q1: " for natural flow
  out = out.replace(/^\s*(?:\d+\.\s*|Q\d:\s*)/i, '');
  out = out.replace(/[|•·—–]/g, ', ');
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}

export function splitIntoSpeechChunks(text: string, maxLen = 180): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const rawSentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  const pushLongSentence = (sentence: string) => {
    const words = sentence.split(/\s+/);
    let buf = '';
    for (const word of words) {
      if (!buf) {
        buf = word;
      } else if (buf.length + 1 + word.length <= maxLen) {
        buf = `${buf} ${word}`;
      } else {
        chunks.push(buf);
        buf = word;
      }
    }
    if (buf) chunks.push(buf);
  };

  for (const sentence of rawSentences) {
    if (sentence.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      pushLongSentence(sentence);
      continue;
    }
    if (!current) {
      current = sentence;
    } else if (current.length + 1 + sentence.length <= maxLen) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function ensureSentenceEnd(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

export function buildReadAloudScript(result: AnalysisResult): string {
  const meta = (result.engineMeta || {}) as Record<string, unknown>;
  const extras =
    meta.extras && typeof meta.extras === 'object'
      ? (meta.extras as Record<string, unknown>)
      : {};
  const panicAdaptive = extras.panicAdaptive as { distressDetected?: boolean } | undefined;
  const isPanic = Boolean(panicAdaptive?.distressDetected && result.severity !== 'safe');

  const actions = result.recommendedActions || [];
  const doNowRaw = Array.isArray(meta.doNow)
    ? (meta.doNow as Array<{ title?: string; detail?: string }>)
    : [];
  const coreActions =
    doNowRaw.length > 0
      ? doNowRaw.map((a) => ({ title: a.title || '', detail: a.detail || '' }))
      : actions.slice(0, 3);

  const stopAction = coreActions[0]
    ? formatTextForSpeech(coreActions[0].detail || coreActions[0].title)
    : '';

  const callCandidate =
    coreActions.find(
      (a, idx) =>
        idx > 0 && /\b(1930|112|call|bank|card-back|saved number|family)\b/i.test(`${a.title} ${a.detail}`),
    ) || coreActions[1];
  const callAction = callCandidate
    ? formatTextForSpeech(callCandidate.detail || callCandidate.title)
    : '';

  // Panic mode: ONLY calm instruction, stop action, and call action
  if (isPanic) {
    const panicParts = [
      formatTextForSpeech(result.calmingInstruction),
      stopAction,
      callAction && callAction !== stopAction ? callAction : '',
    ]
      .filter(Boolean)
      .map(ensureSentenceEnd);
    return panicParts.join(' ');
  }

  const thirdCandidate = coreActions[2];
  const thirdAction =
    thirdCandidate && thirdCandidate !== callCandidate
      ? formatTextForSpeech(thirdCandidate.detail || thirdCandidate.title)
      : '';

  const testQuestions = Array.isArray(meta.testQuestions)
    ? (meta.testQuestions as string[])
    : [];
  const verificationQuestion =
    result.severity !== 'safe' && testQuestions[0]
      ? `Verification check: ${formatTextForSpeech(testQuestions[0])}`
      : '';

  const parts = [
    formatTextForSpeech(result.headline),
    formatTextForSpeech(result.calmingInstruction),
    stopAction,
    callAction && callAction !== stopAction ? callAction : '',
    thirdAction && thirdAction !== stopAction && thirdAction !== callAction ? thirdAction : '',
    verificationQuestion,
  ]
    .filter(Boolean)
    .map(ensureSentenceEnd);

  return parts.join(' ');
}

export interface ReadAloudController {
  speak: (text: string) => Promise<boolean>;
  stop: () => void;
  isSpeaking: () => boolean;
  getActiveUtteranceCount: () => number;
}

export function createReadAloudController(opts: {
  synth?: SpeechSynthesisLike | null;
  UtteranceCtor?: UtteranceCtorLike | null;
  voiceWaitMs?: number;
  onSpeakingChange?: (speaking: boolean) => void;
  onUnavailable?: (message: string) => void;
}): ReadAloudController {
  const synth = opts.synth ?? null;
  const UtteranceCtor = opts.UtteranceCtor ?? null;
  const voiceWaitMs = opts.voiceWaitMs ?? 500;

  let speaking = false;
  let sessionId = 0;
  // Strong reference list prevents Chrome garbage collection from cutting off long utterances
  const activeUtterances = new Set<SpeechUtteranceLike>();

  const setSpeaking = (next: boolean) => {
    if (speaking !== next) {
      speaking = next;
      opts.onSpeakingChange?.(next);
    }
  };

  const stop = () => {
    sessionId += 1;
    activeUtterances.clear();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        // ignore browser cancel errors
      }
    }
    setSpeaking(false);
  };

  const speak = async (rawText: string): Promise<boolean> => {
    if (!synth || !UtteranceCtor) {
      opts.onUnavailable?.(READ_ALOUD_UNAVAILABLE_MSG);
      setSpeaking(false);
      return false;
    }

    const chunks = splitIntoSpeechChunks(rawText, 180);
    if (chunks.length === 0) {
      stop();
      return false;
    }

    const mySession = ++sessionId;
    activeUtterances.clear();

    try {
      synth.cancel();
    } catch {
      opts.onUnavailable?.(READ_ALOUD_UNAVAILABLE_MSG);
      setSpeaking(false);
      return false;
    }

    setSpeaking(true);

    const voices = await waitForVoices(synth, voiceWaitMs);
    if (mySession !== sessionId) {
      return false;
    }

    if (voices.length === 0) {
      setSpeaking(false);
      opts.onUnavailable?.(READ_ALOUD_UNAVAILABLE_MSG);
      return false;
    }

    const chosenVoice = selectEnglishVoice(voices);
    const utteranceLang = chosenVoice?.lang || 'en-IN';

    const speakChunkAt = (index: number) => {
      if (mySession !== sessionId) return;
      if (index >= chunks.length) {
        activeUtterances.clear();
        setSpeaking(false);
        return;
      }

      const utterance = new UtteranceCtor(chunks[index]);
      utterance.lang = utteranceLang;
      utterance.rate = 0.9;
      utterance.pitch = 1.0;
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }

      activeUtterances.add(utterance);

      utterance.onstart = () => {
        if (mySession === sessionId) {
          setSpeaking(true);
        }
      };

      utterance.onend = () => {
        activeUtterances.delete(utterance);
        if (mySession !== sessionId) return;
        speakChunkAt(index + 1);
      };

      utterance.onerror = (ev) => {
        activeUtterances.delete(utterance);
        if (mySession !== sessionId) return;
        const errCode = ev?.error || '';
        if (errCode !== 'canceled' && errCode !== 'interrupted') {
          opts.onUnavailable?.(READ_ALOUD_UNAVAILABLE_MSG);
        }
        setSpeaking(false);
      };

      try {
        synth.speak(utterance);
      } catch {
        activeUtterances.delete(utterance);
        opts.onUnavailable?.(READ_ALOUD_UNAVAILABLE_MSG);
        setSpeaking(false);
      }
    };

    speakChunkAt(0);
    return true;
  };

  return {
    speak,
    stop,
    isSpeaking: () => speaking,
    getActiveUtteranceCount: () => activeUtterances.size,
  };
}

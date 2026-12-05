import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildReadAloudScript,
  createReadAloudController,
  formatTextForSpeech,
  READ_ALOUD_UNAVAILABLE_MSG,
  selectEnglishVoice,
  splitIntoSpeechChunks,
  type SpeechSynthesisLike,
  type SpeechUtteranceLike,
  type SpeechVoiceLike,
} from '../../src/lib/readAloud.ts';
import type { AnalysisResult } from '../../src/types/analysis.ts';

class FakeUtterance implements SpeechUtteranceLike {
  text: string;
  lang = '';
  rate = 1;
  pitch = 1;
  voice: SpeechVoiceLike | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((ev?: { error?: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

function createMockSynth(initialVoices: SpeechVoiceLike[] = []) {
  let voices = [...initialVoices];
  const spoken: FakeUtterance[] = [];
  let cancelCount = 0;
  const listeners = new Set<() => void>();

  const synth: SpeechSynthesisLike & {
    triggerVoicesChanged: (nextVoices: SpeechVoiceLike[]) => void;
    spoken: FakeUtterance[];
    getCancelCount: () => number;
  } = {
    spoken,
    getCancelCount: () => cancelCount,
    getVoices: () => voices,
    cancel: () => {
      cancelCount += 1;
    },
    speak: (u: SpeechUtteranceLike) => {
      spoken.push(u as FakeUtterance);
      u.onstart?.();
    },
    addEventListener: (type: string, fn: () => void) => {
      if (type === 'voiceschanged') listeners.add(fn);
    },
    removeEventListener: (type: string, fn: () => void) => {
      if (type === 'voiceschanged') listeners.delete(fn);
    },
    triggerVoicesChanged: (nextVoices: SpeechVoiceLike[]) => {
      voices = [...nextVoices];
      for (const fn of Array.from(listeners)) fn();
      synth.onvoiceschanged?.();
    },
  };

  return synth;
}

function makeSampleResult(overrides?: Partial<AnalysisResult>): AnalysisResult {
  return {
    id: 'res-1',
    severity: 'high',
    score: 92,
    headline: 'Pause right now — strong scam pressure detected 🚨',
    plainSummary: 'Technical summary {"score":92} sha256 a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
    calmingInstruction: 'Take a calm breath. Hang up and do not share OTP ****.',
    signals: [],
    detectedReasons: [],
    recommendedActions: [
      {
        title: '1. Stop, hang up, and do NOT pay',
        detail: 'Hang up immediately and do not pay or share OTP ****.',
      },
      {
        title: '2. Call 1930 or your bank card-back number',
        detail: 'Call 1930 immediately or visit https://cybercrime.gov.in and https://evil-phish.xyz/login.',
      },
      {
        title: '3. Tell family',
        detail: 'Alert a trusted family member right away.',
      },
    ],
    cooldownSeconds: 90,
    technicalDetails: {
      modelUsed: 'gemini-3.1-flash-lite',
      latencyMs: 312,
      payloadSha256: 'deadbeef0123456789abcdef0123456789abcdef0123456789abcdef01234567',
      inputMode: 'Text',
      rawReasoning: '{"debug":"internal"}',
    },
    isPreviewMode: false,
    engineMeta: {
      testQuestions: ['Ask a private family memory question only they would know.'],
      extras: { panicAdaptive: { distressDetected: false, cues: [] } },
    },
    ...overrides,
  };
}

describe('Read Aloud reliability & script builder', () => {
  it('splits long text into 160-200 char sentence-sized chunks and speaks sequentially via onend', async () => {
    const longText = [
      'Take a calm breath and hang up right now so you can think clearly without pressure.',
      'Do not send any money, do not share any one-time passcode, and do not install screen sharing apps.',
      'Call your bank using the number printed on the back of your debit card and call one nine three zero.',
      'Ask a private family memory question before trusting anyone calling from a new number.',
    ].join(' ');

    const chunks = splitIntoSpeechChunks(longText, 180);
    assert.ok(chunks.length >= 2, `Expected multiple chunks, got ${chunks.length}`);
    assert.ok(chunks.every((c) => c.length <= 180));

    const synth = createMockSynth([{ lang: 'en-IN', name: 'Indian English' }]);
    const states: boolean[] = [];
    const ctrl = createReadAloudController({
      synth,
      UtteranceCtor: FakeUtterance,
      onSpeakingChange: (s) => states.push(s),
    });

    const ok = await ctrl.speak(longText);
    assert.equal(ok, true);
    assert.equal(synth.getCancelCount(), 1);
    assert.equal(synth.spoken.length, 1);
    assert.equal(ctrl.getActiveUtteranceCount(), 1);
    assert.equal(synth.spoken[0].rate, 0.9);
    assert.equal(synth.spoken[0].pitch, 1.0);
    assert.equal(synth.spoken[0].lang, 'en-IN');

    // Advance sequentially through all chunks via onend
    for (let i = 0; i < chunks.length; i++) {
      assert.equal(synth.spoken.length, i + 1);
      synth.spoken[i].onend?.();
    }
    assert.equal(ctrl.isSpeaking(), false);
    assert.equal(ctrl.getActiveUtteranceCount(), 0);
    assert.equal(states[0], true);
    assert.equal(states[states.length - 1], false);
  });

  it('waits for late-loading voiceschanged event and prefers en-IN -> en-GB/en-US -> en*', async () => {
    assert.equal(
      selectEnglishVoice([
        { lang: 'fr-FR' },
        { lang: 'en-US' },
        { lang: 'en-GB' },
        { lang: 'en-IN' },
      ])?.lang,
      'en-IN',
    );
    assert.equal(
      selectEnglishVoice([{ lang: 'de-DE' }, { lang: 'en-US' }, { lang: 'en-GB' }])?.lang,
      'en-GB',
    );
    assert.equal(selectEnglishVoice([{ lang: 'en-AU' }])?.lang, 'en-AU');
    assert.equal(selectEnglishVoice([{ lang: 'ja-JP' }]), null);

    const synth = createMockSynth([]);
    const ctrl = createReadAloudController({
      synth,
      UtteranceCtor: FakeUtterance,
      voiceWaitMs: 300,
    });

    const speakPromise = ctrl.speak('Pause and verify calmly.');
    setTimeout(() => {
      synth.triggerVoicesChanged([{ lang: 'en-US' }, { lang: 'en-IN' }]);
    }, 25);

    const ok = await speakPromise;
    assert.equal(ok, true);
    assert.equal(synth.spoken.length, 1);
    assert.equal(synth.spoken[0].voice?.lang, 'en-IN');
    assert.equal(synth.spoken[0].lang, 'en-IN');
  });

  it('stops cleanly on toggle/stop and cancels mid-sequence on result change', async () => {
    const synth = createMockSynth([{ lang: 'en-GB' }]);
    const ctrl = createReadAloudController({
      synth,
      UtteranceCtor: FakeUtterance,
    });

    const longText = 'Sentence one is calm and clear. '.repeat(12);
    await ctrl.speak(longText);
    assert.equal(ctrl.isSpeaking(), true);
    assert.equal(synth.spoken.length, 1);

    // Simulate user toggle or result change calling stop()
    ctrl.stop();
    assert.equal(ctrl.isSpeaking(), false);
    assert.equal(ctrl.getActiveUtteranceCount(), 0);
    assert.ok(synth.getCancelCount() >= 2);

    // Late onend from cancelled utterance must NOT start chunk 2
    synth.spoken[0].onend?.();
    assert.equal(synth.spoken.length, 1);
  });

  it('builds calm spoken script excluding technical details, hashes, scores, JSON, URLs, emoji, and formats 1930 + masked digits + panic mode', () => {
    const normalRes = makeSampleResult();
    const script = buildReadAloudScript(normalRes);

    assert.ok(script.includes('Pause right now'));
    assert.ok(script.includes('one nine three zero'));
    assert.ok(script.includes('star star star star'));
    assert.ok(script.includes('Verification check:'));
    assert.ok(!script.includes('deadbeef'));
    assert.ok(!script.includes('92'));
    assert.ok(!script.includes('gemini'));
    assert.ok(!script.includes('evil-phish.xyz'));
    assert.ok(!script.includes('https://'));
    assert.ok(!script.includes('{'));
    assert.ok(!script.includes('🚨'));
    assert.ok(formatTextForSpeech('Dial 1930 and mask ****').includes('one nine three zero'));

    // Panic mode reads ONLY calm instruction, stop action, and call action (no headline or verification question)
    const panicRes = makeSampleResult({
      engineMeta: {
        testQuestions: ['Private verification question should be skipped in panic mode.'],
        extras: { panicAdaptive: { distressDetected: true, cues: ['High ALL-CAPS'] } },
      },
    });
    const panicScript = buildReadAloudScript(panicRes);
    assert.ok(panicScript.includes('Take a calm breath'));
    assert.ok(panicScript.includes('Hang up immediately'));
    assert.ok(panicScript.includes('one nine three zero'));
    assert.ok(!panicScript.includes('Pause right now'));
    assert.ok(!panicScript.includes('Private verification question'));
  });

  it('degrades gracefully without crashing when browser is unsupported or no voices load', async () => {
    let notice = '';
    const unsupportedCtrl = createReadAloudController({
      synth: null,
      UtteranceCtor: null,
      onUnavailable: (msg) => {
        notice = msg;
      },
    });
    assert.equal(await unsupportedCtrl.speak('Hello'), false);
    assert.equal(notice, READ_ALOUD_UNAVAILABLE_MSG);

    let noVoiceNotice = '';
    const emptySynth = createMockSynth([]);
    const noVoiceCtrl = createReadAloudController({
      synth: emptySynth,
      UtteranceCtor: FakeUtterance,
      voiceWaitMs: 30,
      onUnavailable: (msg) => {
        noVoiceNotice = msg;
      },
    });
    assert.equal(await noVoiceCtrl.speak('Hello'), false);
    assert.equal(noVoiceNotice, READ_ALOUD_UNAVAILABLE_MSG);
    assert.equal(noVoiceCtrl.isSpeaking(), false);
  });
});

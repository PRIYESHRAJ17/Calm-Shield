// Subtle Web Audio hover tick synthesizer modeled after Dust's desktop hover sound engine.

let audioCtx: AudioContext | null = null;
let compressor: DynamicsCompressorNode | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureAudio(): boolean {
  if (typeof window === 'undefined') return false;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return false;
  try {
    if (!audioCtx) {
      audioCtx = new Ctx();
      compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-3, audioCtx.currentTime);
      compressor.ratio.setValueAtTime(20, audioCtx.currentTime);
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      compressor.connect(masterGain);
      masterGain.connect(audioCtx.destination);

      const length = Math.floor(audioCtx.sampleRate * 0.08);
      noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx.state === 'running';
  } catch {
    return false;
  }
}

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function playNoiseTick(mode: 'arcade' | 'soft') {
  if (isReducedMotionPreferred()) return;
  if (!ensureAudio() || !audioCtx || !compressor || !noiseBuffer) return;
  try {
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = audioCtx.createBiquadFilter();
    const env = audioCtx.createGain();

    if (mode === 'arcade') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.Q.setValueAtTime(5, now);

      const osc = audioCtx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(392, now);
      const oscGain = audioCtx.createGain();
      oscGain.gain.setValueAtTime(0.035, now);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
      osc.connect(oscGain);
      oscGain.connect(compressor);
      osc.start(now);
      osc.stop(now + 0.02);

      env.gain.setValueAtTime(0.12, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.013);
      src.connect(filter);
      filter.connect(env);
      env.connect(compressor);
      src.start(now);
      src.stop(now + 0.015);
    } else {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2000, now);

      env.gain.setValueAtTime(0.08, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
      src.connect(filter);
      filter.connect(env);
      env.connect(compressor);
      src.start(now);
      src.stop(now + 0.017);
    }
  } catch {
    // Ignore locked audio policies cleanly
  }
}

export function playPopTick() {
  if (isReducedMotionPreferred()) return;
  if (!ensureAudio() || !audioCtx || !compressor) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.065);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain);
    gain.connect(compressor);
    osc.start(now);
    osc.stop(now + 0.075);
  } catch {
    // Ignore locked audio policies cleanly
  }
}

export function playSwooshTick() {
  if (isReducedMotionPreferred()) return;
  if (!ensureAudio() || !audioCtx || !compressor) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(gain);
    gain.connect(compressor);
    osc.start(now);
    osc.stop(now + 0.16);
  } catch {
    // Ignore locked audio policies cleanly
  }
}

export function initHoverTicks(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let lastTriggerAt = 0;

  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    if (!window.matchMedia('(hover: hover)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const target = e.target as Element | null;
    const host = target?.closest('[data-tick-hover]');
    if (!host) return;
    if (e.relatedTarget instanceof Node && host.contains(e.relatedTarget)) return;

    const now = performance.now();
    if (now - lastTriggerAt < 80) return;
    lastTriggerAt = now;

    const attr = host.getAttribute('data-tick-hover') || '';
    const mode: 'arcade' | 'soft' = attr.includes('arcade') ? 'arcade' : 'soft';
    playNoiseTick(mode);
  };

  document.addEventListener('pointerover', onPointerOver, { passive: true });
  return () => {
    document.removeEventListener('pointerover', onPointerOver);
  };
}

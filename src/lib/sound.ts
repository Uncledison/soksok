/**
 * Web Audio API로 만드는 아주 가벼운 효과음
 * - playPop()     : '직접 끊기'에서 정답을 맞혔을 때 "통통" 두 번
 * - playOops()    : 틀렸을 때의 부드러운 낮은 소리
 * - playSuccess() : 모두 맞혔을 때의 짧은 아르페지오
 */

let ctx: AudioContext | null = null;

function audioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  start: number;
  duration: number;
  gain?: number;
  type?: OscillatorType;
}

function tone(c: AudioContext, { freq, endFreq, start, duration, gain = 0.3, type = 'sine' }: ToneOpts) {
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.03);
}

/** 통통 — 공이 두 번 튀는 느낌 */
export function playPop(): void {
  const c = audioCtx();
  if (!c) return;
  tone(c, { freq: 660, endFreq: 320, start: 0, duration: 0.14, gain: 0.32, type: 'sine' });
  tone(c, { freq: 520, endFreq: 260, start: 0.1, duration: 0.16, gain: 0.24, type: 'triangle' });
}

/** 틀렸을 때 — 살짝 낮게, 무섭지 않게 */
export function playOops(): void {
  const c = audioCtx();
  if (!c) return;
  tone(c, { freq: 220, endFreq: 150, start: 0, duration: 0.2, gain: 0.16, type: 'triangle' });
}

/** 축하 아르페지오 */
export function playSuccess(): void {
  const c = audioCtx();
  if (!c) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    tone(c, { freq: f, start: i * 0.09, duration: 0.22, gain: 0.2, type: 'sine' });
  });
  tone(c, { freq: 1568, start: 0.36, duration: 0.4, gain: 0.14, type: 'sine' });
}

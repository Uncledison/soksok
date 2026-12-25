/**
 * Web Speech API(ko-KR) 낭독 도우미 — 오디오 MP3 로드 실패 시 안전 폴백
 * - speakSentenceFallback(texts): 문장 전체를 한 번의 utterance로 자연스럽게 읽고,
 *   음절 가중치로 계산한 대략적 시각에 onChunk(index)를 불러 하이라이트를 따라가게 한다.
 * - speakChunks(texts): 특정 덩어리 하나만 읽을 때(구간 재생 폴백) 사용.
 * - stopSpeaking()으로 언제든 즉시 멈출 수 있다.
 */

let token = 0;

function pickKoreanVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  const voices = synth.getVoices();
  if (!voices.length) return null;
  const ko = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('ko'));
  if (!ko.length) return null;
  return (
    ko.find((v) => /google/i.test(v.name)) ??
    ko.find((v) => v.localService) ??
    ko[0]
  );
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** 한국어 음성 목록을 미리 불러 둔다 (첫 재생 때 목록이 비어 있지 않도록) */
export function warmUpSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    const synth = window.speechSynthesis;
    synth.getVoices();
    synth.addEventListener?.('voiceschanged', () => {
      synth.getVoices();
    });
  } catch {
    /* ignore */
  }
}

export function stopSpeaking(): void {
  token++;
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
}

export interface SpeakOptions {
  rate: number;
  onChunk?: (index: number | null) => void;
  onEnd?: () => void;
}

/** 특정 텍스트 배열을 덩어리마다 이어 읽는다 (구간 재생 폴백용) */
export function speakChunks(texts: string[], { rate, onChunk, onEnd }: SpeakOptions): void {
  if (!isSpeechSupported()) {
    onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  stopSpeaking();
  const my = ++token;
  const voice = pickKoreanVoice(synth);

  const speakAt = (idx: number) => {
    if (my !== token) return;
    if (idx >= texts.length) {
      onChunk?.(null);
      onEnd?.();
      return;
    }
    onChunk?.(idx);
    const u = new SpeechSynthesisUtterance(texts[idx]);
    u.lang = 'ko-KR';
    u.rate = rate;
    u.pitch = 1.04;
    if (voice) u.voice = voice;
    u.onend = () => {
      if (my !== token) return;
      speakAt(idx + 1);
    };
    u.onerror = () => {
      if (my !== token) return;
      speakAt(idx + 1);
    };
    try {
      synth.speak(u);
    } catch {
      speakAt(idx + 1);
    }
  };

  window.setTimeout(() => speakAt(0), 30);
}

function chunkWeight(text: string): number {
  const syllables = (text.match(/[가-힣A-Za-z0-9]/g) || []).length;
  const punct = (text.match(/[,.;:!?]/g) || []).length;
  return Math.max(1, syllables + punct * 1.5);
}

/**
 * 문장 전체를 utterance 1회로 자연스럽게 낭독하고,
 * 덩어리별 대략적 시각에 onChunk를 호출한다. (MP3 실패 시 폴백)
 */
export function speakSentenceFallback(
  texts: string[],
  { rate, onChunk, onEnd }: SpeakOptions,
): void {
  if (!isSpeechSupported()) {
    onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  stopSpeaking();
  const my = ++token;
  const voice = pickKoreanVoice(synth);
  const fullText = texts.join(' ');
  const weights = texts.map(chunkWeight);
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  // 한국어 뉴럴/브라우저 TTS 대략 속도: 초당 약 7음절(보통 1.0 기준)
  const estMs = Math.max(1200, (fullText.length * 185) / Math.max(0.5, rate));
  const timerIds: number[] = [];

  onChunk?.(0);
  let acc = 0;
  for (let i = 1; i < texts.length; i++) {
    acc += weights[i - 1];
    const at = (acc / totalWeight) * estMs;
    timerIds.push(
      window.setTimeout(() => {
        if (my === token) onChunk?.(i);
      }, at),
    );
  }

  const finish = () => {
    timerIds.forEach((id) => window.clearTimeout(id));
    if (my !== token) return;
    onChunk?.(null);
    onEnd?.();
  };

  const u = new SpeechSynthesisUtterance(fullText);
  u.lang = 'ko-KR';
  u.rate = rate;
  u.pitch = 1.04;
  if (voice) u.voice = voice;
  u.onend = finish;
  u.onerror = finish;
  try {
    synth.speak(u);
  } catch {
    finish();
  }
}

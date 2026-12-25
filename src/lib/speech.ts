/**
 * Web Speech API(ko-KR) 낭독 도우미
 * - 덩어리(texts) 배열을 순서대로 읽고, 읽기 시작할 때 onChunk(index)를 불러
 *   화면이 그 덩어리를 하이라이트할 수 있게 한다.
 * - stopSpeaking()으로 언제든 즉시 멈출 수 있다.
 */

let token = 0;

function pickKoreanVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  const voices = synth.getVoices();
  if (!voices.length) return null;
  const ko = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('ko'));
  if (!ko.length) return null;
  // 다운로드된 고품질 음성(Google 등)을 우선, 없으면 첫 번째 한국어 음성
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

/** texts를 0번부터 순서대로 낭독한다. 호출 시 이전 낭독은 자동으로 끊는다. */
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

  // 일부 브라우저는 cancel 직후 speak가 바로 먹지 않아 아주 짧게 텀을 둔다.
  window.setTimeout(() => speakAt(0), 30);
}

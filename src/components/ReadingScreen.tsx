import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ROLE_META, ROLE_ORDER, chunkTexts, sceneAt, tokenizeForCut } from '../data/stories';
import type { Sentence, Story } from '../data/stories';
import { AUDIO_TIMINGS } from '../data/audioTimings';
import { speakChunks, speakSentenceFallback, stopSpeaking } from '../lib/speech';
import { playOops, playPop, playSuccess } from '../lib/sound';
import type { StoryCutStat } from '../lib/storage';
import TopBar from './TopBar';
import { CheckIcon, PlayIcon, StopIcon } from './Icons';

export type ReadMode = 'color' | 'cut' | 'plain';

interface Props {
  story: Story;
  sentenceIdx: number;
  onSentenceChange: (index: number) => void;
  onBack: () => void;
  onQuiz: () => void;
  burstConfetti: () => void;
  onCutStat: (storyId: string, updater: (prev: StoryCutStat) => StoryCutStat) => void;
}

const MODES: { key: ReadMode; label: string }[] = [
  { key: 'color', label: '색깔 읽기' },
  { key: 'cut', label: '직접 끊기' },
  { key: 'plain', label: '그냥 읽기' },
];

const SLOW_RATE = 0.78;
const NORMAL_RATE = 1.0;
const AUTO_GAP_MS = 450;
const WRONG_HINT = '여기는 붙여서 읽어요! 다시 한 번';

/* ---------- 잠자리 슬립 타이머 ---------- */

type SleepOption = 'off' | 10 | 20 | 30 | 'end';

const SLEEP_OPTIONS: { key: SleepOption; label: string }[] = [
  { key: 'off', label: '꺼짐' },
  { key: 10, label: '10분' },
  { key: 20, label: '20분' },
  { key: 30, label: '30분' },
  { key: 'end', label: '이 이야기 끝나면' },
];

/** 타이머 종료 전 볼륨 페이드아웃 구간 (ms) */
const SLEEP_FADE_MS = 5000;
const SLEEP_TICK_MS = 200;

function formatRemain(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function configureAudio(a: HTMLAudioElement, rate: number) {
  const media = a as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
  };
  try {
    media.preservesPitch = true;
    media.webkitPreservesPitch = true;
  } catch {
    /* ignore */
  }
  try {
    a.playbackRate = rate;
  } catch {
    /* ignore */
  }
}

interface SceneLayer {
  id: number;
  src: string;
  label: string;
}

export default function ReadingScreen({
  story,
  sentenceIdx,
  onSentenceChange,
  onBack,
  onQuiz,
  burstConfetti,
  onCutStat,
}: Props) {
  const [mode, setMode] = useState<ReadMode>('color');
  const [activeChunk, setActiveChunk] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [slow, setSlow] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [allDone, setAllDone] = useState(false);

  // '직접 끊기' 게임 상태
  const [foundCuts, setFoundCuts] = useState<Set<number>>(() => new Set());
  const [wrongSlot, setWrongSlot] = useState<number | null>(null);
  const [hint, setHint] = useState('');
  const [cutSuccess, setCutSuccess] = useState(false);
  const [cutAccuracy, setCutAccuracy] = useState<number | null>(null);

  // 잠자리 슬립 타이머 상태
  const [sleepOption, setSleepOption] = useState<SleepOption>('off');
  const [sleepRemainMs, setSleepRemainMs] = useState<number | null>(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const [toast, setToast] = useState('');

  // 장면 삽화 크로스페이드 레이어 (이전 장면 위에 새 장면이 부드럽게 올라온다)
  const [sceneLayers, setSceneLayers] = useState<SceneLayer[]>(() => {
    const first = sceneAt(story, sentenceIdx);
    return [{ id: 0, src: first.image, label: first.label }];
  });
  const sceneIdRef = useRef(1);

  const timers = useRef<number[]>([]);
  const addTimer = (id: number) => timers.current.push(id);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const autoTimerRef = useRef<number | null>(null);
  const autoStartTimerRef = useRef<number | null>(null);
  const continueAutoRef = useRef(false);
  const playTokenRef = useRef(0);
  const activeChunkRef = useRef(0);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const wrongSlotTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const cardShakeTimerRef = useRef<number | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);

  // 슬립 타이머 ref
  const sleepRef = useRef<SleepOption>('off');
  const deadlineRef = useRef<number | null>(null);
  const sleepTickRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // 직접 끊기 정답률 집계 ref
  const tappedSlotsRef = useRef<Set<number>>(new Set());
  const wrongTapsRef = useRef(0);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const autoPlayRef = useRef(autoPlay);
  autoPlayRef.current = autoPlay;
  const slowRef = useRef(slow);
  slowRef.current = slow;
  const sentenceIdxRef = useRef(sentenceIdx);
  sentenceIdxRef.current = sentenceIdx;

  const sentence = story.sentences[sentenceIdx];
  const nextSentence = story.sentences[sentenceIdx + 1];
  const isLast = sentenceIdx === story.sentences.length - 1;
  const totalSentences = story.sentences.length;
  const scene = useMemo(() => sceneAt(story, sentenceIdx), [story, sentenceIdx]);

  const texts = useMemo(() => chunkTexts(sentence), [sentence]);
  const { tokens, boundaries, total } = useMemo(() => tokenizeForCut(sentence), [sentence]);

  /* ---------- 장면 전환 → 레이어 크로스페이드 ---------- */
  useEffect(() => {
    setSceneLayers((layers) => {
      const top = layers[layers.length - 1];
      if (top && top.src === scene.image && top.label === scene.label) return layers;
      const id = sceneIdRef.current++;
      return [...layers.slice(-1), { id, src: scene.image, label: scene.label }];
    });
  }, [scene.image, scene.label]);

  /* ---------- 토스트 ---------- */
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current != null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  const clearWrongEffects = useCallback(() => {
    if (wrongSlotTimerRef.current) {
      window.clearTimeout(wrongSlotTimerRef.current);
      wrongSlotTimerRef.current = null;
    }
    if (hintTimerRef.current) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    if (cardShakeTimerRef.current) {
      window.clearTimeout(cardShakeTimerRef.current);
      cardShakeTimerRef.current = null;
    }
    cardRef.current?.classList.remove('wrong-shake');
    setWrongSlot(null);
    setHint('');
  }, []);

  const resetCut = useCallback(() => {
    setFoundCuts(new Set());
    setCutSuccess(false);
    setCutAccuracy(null);
    tappedSlotsRef.current = new Set();
    wrongTapsRef.current = 0;
    clearWrongEffects();
  }, [clearWrongEffects]);

  const cancelRaf = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const restoreVolume = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    try {
      a.volume = 1;
    } catch {
      /* ignore */
    }
  }, []);

  const stopPlayback = useCallback(() => {
    playTokenRef.current++;
    cancelRaf();
    if (autoTimerRef.current != null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (autoStartTimerRef.current != null) {
      window.clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }
    const a = audioRef.current;
    if (a) {
      a.onended = null;
      a.onerror = null;
      a.onloadedmetadata = null;
      try {
        a.pause();
      } catch {
        /* ignore */
      }
    }
    stopSpeaking();
  }, [cancelRaf]);

  /** 재생 중 currentTime(ms)을 덩어리 타임스탬프와 비교해 활성 덩어리를 옮긴다. */
  const scheduleProgress = useCallback(
    (my: number, spans: [number, number][] | null, rangeEndMs: number | null) => {
      cancelRaf();
      const loop = () => {
        if (my !== playTokenRef.current) return;
        const a = audioRef.current;
        if (!a) return;
        const ms = (a.currentTime || 0) * 1000;
        if (rangeEndMs != null && ms >= rangeEndMs) {
          try {
            a.pause();
          } catch {
            /* ignore */
          }
          setSpeaking(false);
          rafRef.current = null;
          return;
        }
        if (spans) {
          let idx = 0;
          for (let i = 0; i < spans.length; i++) {
            if (ms >= spans[i][0]) idx = i;
          }
          if (idx !== activeChunkRef.current) {
            activeChunkRef.current = idx;
            setActiveChunk(idx);
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    },
    [cancelRaf],
  );

  const handleFullEnd = useCallback(() => {
    cancelRaf();
    const m = modeRef.current;
    const ap = autoPlayRef.current;
    const idx = sentenceIdxRef.current;
    const last = idx === story.sentences.length - 1;
    if (ap && m !== 'cut' && !last) {
      if (autoTimerRef.current != null) window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = window.setTimeout(() => {
        autoTimerRef.current = null;
        continueAutoRef.current = true;
        onSentenceChange(idx + 1);
      }, AUTO_GAP_MS);
      return;
    }
    setSpeaking(false);
    if (last && m !== 'cut') {
      setAllDone(true);
      // '이 이야기 끝나면' 타이머: 마지막 문장이 끝나면 여기서 멈추고 안내
      if (sleepRef.current === 'end') {
        sleepRef.current = 'off';
        setSleepOption('off');
        setSleepRemainMs(null);
        showToast('이야기가 끝났어요. 잘 자요!');
      }
    }
    activeChunkRef.current = 0;
    setActiveChunk(0);
  }, [cancelRaf, onSentenceChange, showToast, story.sentences.length]);

  const runSpeechFallback = useCallback(
    (my: number) => {
      cancelRaf();
      setSpeaking(true);
      speakSentenceFallback(texts, {
        rate: slowRef.current ? SLOW_RATE : NORMAL_RATE,
        onChunk: (i) => {
          if (my !== playTokenRef.current || i == null) return;
          activeChunkRef.current = i;
          setActiveChunk(i);
        },
        onEnd: () => {
          if (my !== playTokenRef.current) return;
          handleFullEnd();
        },
      });
    },
    [cancelRaf, handleFullEnd, texts],
  );

  /** 현재 문장 MP3를 처음부터 끝까지 자연스럽게 재생한다. */
  const playFull = useCallback(() => {
    stopPlayback();
    const my = ++playTokenRef.current;
    setAllDone(false);
    setSpeaking(true);
    activeChunkRef.current = 0;
    setActiveChunk(0);

    const timing = AUDIO_TIMINGS[story.id]?.[`s${sentenceIdx}`];
    const a = audioRef.current;
    if (!a || !timing) {
      runSpeechFallback(my);
      return;
    }

    let fellBack = false;
    const fallback = () => {
      if (my !== playTokenRef.current || fellBack) return;
      fellBack = true;
      try {
        a.pause();
      } catch {
        /* ignore */
      }
      runSpeechFallback(my);
    };

    a.onended = () => {
      if (my !== playTokenRef.current) return;
      cancelRaf();
      handleFullEnd();
    };
    a.onerror = fallback;
    a.onloadedmetadata = null;
    a.src = `/audio/${story.id}/s${sentenceIdx}.mp3`;
    configureAudio(a, slowRef.current ? SLOW_RATE : NORMAL_RATE);
    try {
      a.currentTime = 0;
    } catch {
      /* ignore */
    }
    const p = a.play();
    if (p) {
      p.catch((err: DOMException) => {
        if (err?.name === 'AbortError') return;
        fallback();
      });
    }
    scheduleProgress(my, timing.chunks, null);
  }, [cancelRaf, handleFullEnd, runSpeechFallback, scheduleProgress, sentenceIdx, stopPlayback, story.id]);

  /** 특정 덩어리의 [startMs, endMs] 구간만 짧은 여유(100ms)를 두고 재생한다. */
  const playChunkRange = useCallback(
    (i: number) => {
      stopPlayback();
      const my = ++playTokenRef.current;
      setAllDone(false);
      setSpeaking(true);
      activeChunkRef.current = i;
      setActiveChunk(i);

      const timing = AUDIO_TIMINGS[story.id]?.[`s${sentenceIdx}`];
      const span = timing?.chunks?.[i];
      const a = audioRef.current;
      if (!a || !timing || !span) {
        speakChunks([texts[i]], {
          rate: slowRef.current ? SLOW_RATE : NORMAL_RATE,
          onEnd: () => {
            if (my === playTokenRef.current) setSpeaking(false);
          },
        });
        return;
      }

      const startMs = Math.max(0, span[0] - 100);
      const endMs = Math.min(timing.durationMs, span[1] + 100);
      let fellBack = false;
      const fallback = () => {
        if (my !== playTokenRef.current || fellBack) return;
        fellBack = true;
        cancelRaf();
        try {
          a.pause();
        } catch {
          /* ignore */
        }
        speakChunks([texts[i]], {
          rate: slowRef.current ? SLOW_RATE : NORMAL_RATE,
          onEnd: () => {
            if (my === playTokenRef.current) setSpeaking(false);
          },
        });
      };

      a.onerror = fallback;
      a.onended = () => {
        if (my !== playTokenRef.current) return;
        cancelRaf();
        setSpeaking(false);
      };
      a.onloadedmetadata = () => {
        if (my !== playTokenRef.current) return;
        try {
          a.currentTime = startMs / 1000;
        } catch {
          /* ignore */
        }
        configureAudio(a, slowRef.current ? SLOW_RATE : NORMAL_RATE);
        const p = a.play();
        if (p) {
          p.catch((err: DOMException) => {
            if (err?.name === 'AbortError') return;
            fallback();
          });
        }
        scheduleProgress(my, null, endMs);
      };
      a.src = `/audio/${story.id}/s${sentenceIdx}.mp3`;
      configureAudio(a, slowRef.current ? SLOW_RATE : NORMAL_RATE);
      try {
        a.load();
      } catch {
        fallback();
      }
    },
    [cancelRaf, scheduleProgress, sentenceIdx, stopPlayback, story.id, texts],
  );

  /** 이전/다음 문장으로 이동 (잠금화면 컨트롤에서도 사용) */
  const jumpSentence = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= story.sentences.length) return;
      stopPlayback();
      continueAutoRef.current = true;
      onSentenceChange(idx);
    },
    [onSentenceChange, stopPlayback, story.sentences.length],
  );

  // 문장이 바뀌면 낭독을 멈추고 상태를 초기화한 뒤, 자동 이어듣기면 새 문장을 바로 재생한다.
  useEffect(() => {
    stopPlayback();
    setSpeaking(false);
    setAllDone(false);
    activeChunkRef.current = 0;
    setActiveChunk(0);
    resetCut();
    if (continueAutoRef.current) {
      continueAutoRef.current = false;
      if (autoPlayRef.current && modeRef.current !== 'cut') {
        autoStartTimerRef.current = window.setTimeout(() => {
          autoStartTimerRef.current = null;
          if (autoPlayRef.current && modeRef.current !== 'cut') playFull();
        }, 20);
      }
    }
  }, [sentenceIdx, playFull, resetCut, stopPlayback]);

  // 컴포넌트가 사라질 때 낭독·타이머 정리
  useEffect(() => {
    return () => {
      stopPlayback();
      clearWrongEffects();
      timers.current.forEach((id) => window.clearTimeout(id));
      if (sleepTickRef.current != null) window.clearInterval(sleepTickRef.current);
      if (toastTimerRef.current != null) window.clearTimeout(toastTimerRef.current);
    };
  }, [clearWrongEffects, stopPlayback]);

  // 느리게 토글은 재생 중에도 즉시 playbackRate에 반영
  useEffect(() => {
    const a = audioRef.current;
    if (a) configureAudio(a, slow ? SLOW_RATE : NORMAL_RATE);
  }, [slow]);

  // 연속 듣기를 끄면 예약된 다음 문장 넘김을 취소
  useEffect(() => {
    if (!autoPlay && autoTimerRef.current != null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
      continueAutoRef.current = false;
      setSpeaking(false);
    }
  }, [autoPlay]);

  /* ---------- 다음 문장 MP3 미리 불러오기 (연속 듣기 ON) ---------- */
  useEffect(() => {
    const nextIdx = sentenceIdx + 1;
    if (mode === 'cut' || !autoPlay || nextIdx >= story.sentences.length) return;
    if (!AUDIO_TIMINGS[story.id]?.[`s${nextIdx}`]) return;
    let pre: HTMLAudioElement | null = null;
    try {
      pre = new Audio();
      pre.preload = 'auto';
      pre.src = `/audio/${story.id}/s${nextIdx}.mp3`;
      pre.load();
      preloadRef.current = pre;
    } catch {
      pre = null;
    }
    return () => {
      if (preloadRef.current === pre) preloadRef.current = null;
    };
  }, [autoPlay, mode, sentenceIdx, story.id, story.sentences.length]);

  /* ---------- 잠금화면 · 알림 컨트롤 (Media Session API) ---------- */
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const art = new URL(scene.image, window.location.href).href;
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: story.title,
          artist: '쏙쏙 · 선히 선생님',
          album: `DAY ${story.day} · ${story.category}`,
          artwork: [{ src: art, sizes: '960x540', type: 'image/webp' }],
        });
      }
    } catch {
      /* ignore */
    }
  }, [story, scene.image]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        /* ignore */
      }
    };
    set('play', () => playFull());
    set('pause', () => {
      stopPlayback();
      setSpeaking(false);
    });
    set('previoustrack', () => jumpSentence(sentenceIdxRef.current - 1));
    set('nexttrack', () => jumpSentence(sentenceIdxRef.current + 1));
    return () => {
      set('play', null);
      set('pause', null);
      set('previoustrack', null);
      set('nexttrack', null);
    };
  }, [jumpSentence, playFull, stopPlayback]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = speaking ? 'playing' : 'paused';
    } catch {
      /* ignore */
    }
  }, [speaking]);

  /* ---------- 잠자리 슬립 타이머 ---------- */
  const stopSleepTick = useCallback(() => {
    if (sleepTickRef.current != null) {
      window.clearInterval(sleepTickRef.current);
      sleepTickRef.current = null;
    }
  }, []);

  const finishSleepTimer = useCallback(() => {
    stopSleepTick();
    deadlineRef.current = null;
    sleepRef.current = 'off';
    setSleepOption('off');
    setSleepRemainMs(null);
    stopPlayback();
    setSpeaking(false);
    restoreVolume();
    showToast('잘 자요! 타이머가 끝났어요');
  }, [restoreVolume, showToast, stopPlayback, stopSleepTick]);

  const chooseSleep = useCallback(
    (option: SleepOption) => {
      setTimerOpen(false);
      stopSleepTick();
      deadlineRef.current = null;
      sleepRef.current = option;
      setSleepOption(option);
      restoreVolume();
      if (option === 'off') {
        setSleepRemainMs(null);
        return;
      }
      if (option === 'end') {
        setSleepRemainMs(null);
        return;
      }
      const ms = option * 60_000;
      deadlineRef.current = Date.now() + ms;
      setSleepRemainMs(ms);
      sleepTickRef.current = window.setInterval(() => {
        const deadline = deadlineRef.current;
        if (deadline == null) return;
        const remain = deadline - Date.now();
        if (remain <= 0) {
          finishSleepTimer();
          return;
        }
        setSleepRemainMs(remain);
        const a = audioRef.current;
        if (remain <= SLEEP_FADE_MS && a) {
          // 종료 5초 전부터 볼륨을 1.0 → 0.0 으로 부드럽게 줄인다
          try {
            a.volume = Math.max(0, Math.min(1, remain / SLEEP_FADE_MS));
          } catch {
            /* ignore */
          }
        }
      }, SLEEP_TICK_MS);
    },
    [finishSleepTimer, restoreVolume, stopSleepTick],
  );

  const switchMode = (next: ReadMode) => {
    if (next === mode) return;
    stopPlayback();
    setSpeaking(false);
    setAllDone(false);
    setMode(next);
  };

  const handleListen = () => {
    if (speaking) {
      stopPlayback();
      setSpeaking(false);
      return;
    }
    playFull();
  };

  const handleChunkTap = (i: number) => {
    playChunkRange(i);
  };

  const handleNext = () => {
    continueAutoRef.current = false;
    stopPlayback();
    setSpeaking(false);
    if (isLast) onQuiz();
    else onSentenceChange(sentenceIdx + 1);
  };

  const handleBack = () => {
    continueAutoRef.current = false;
    stopPlayback();
    setSpeaking(false);
    onBack();
  };

  /** 직접 끊기 중 이전 문장으로 되돌아가기 (직접 끊기 모드는 유지) */
  const handlePrevSentence = () => {
    if (sentenceIdx <= 0) return;
    continueAutoRef.current = false;
    stopPlayback();
    setSpeaking(false);
    onSentenceChange(sentenceIdx - 1);
  };

  const triggerCardWrong = () => {
    const el = cardRef.current;
    if (!el) return;
    el.classList.remove('wrong-shake');
    void el.offsetWidth;
    el.classList.add('wrong-shake');
    if (cardShakeTimerRef.current) window.clearTimeout(cardShakeTimerRef.current);
    cardShakeTimerRef.current = window.setTimeout(() => {
      el.classList.remove('wrong-shake');
      cardShakeTimerRef.current = null;
    }, 470);
  };

  const handleSlot = (i: number) => {
    if (cutSuccess || foundCuts.has(i)) return;
    if (boundaries[i]) {
      playPop();
      clearWrongEffects();
      const firstTry = !tappedSlotsRef.current.has(i);
      tappedSlotsRef.current.add(i);
      const nextFound = new Set(foundCuts);
      nextFound.add(i);
      setFoundCuts(nextFound);
      setHint('');
      // 정답률 집계: 시도 횟수 · 맞힌 횟수 · 첫 시도 정답
      onCutStat(story.id, (st) => ({
        ...st,
        attempts: st.attempts + 1,
        correct: st.correct + 1,
        solvedSlots: st.solvedSlots + 1,
        firstTrySlots: st.firstTrySlots + (firstTry ? 1 : 0),
      }));
      if (nextFound.size === total) {
        setCutSuccess(true);
        const wrong = wrongTapsRef.current;
        const sentenceAccuracy =
          total + wrong > 0 ? Math.round((total / (total + wrong)) * 100) : 100;
        setCutAccuracy(sentenceAccuracy);
        onCutStat(story.id, (st) => ({
          ...st,
          bestAccuracy: Math.max(st.bestAccuracy, sentenceAccuracy),
          lastAccuracy: sentenceAccuracy,
          sentencesSolved: st.sentencesSolved + 1,
        }));
        addTimer(window.setTimeout(() => playSuccess(), 160));
        burstConfetti();
      }
    } else {
      playOops();
      tappedSlotsRef.current.add(i);
      wrongTapsRef.current += 1;
      onCutStat(story.id, (st) => ({ ...st, attempts: st.attempts + 1 }));
      try {
        navigator.vibrate?.(50);
      } catch {
        /* ignore */
      }
      setWrongSlot(i);
      setHint(WRONG_HINT);
      triggerCardWrong();
      if (wrongSlotTimerRef.current) window.clearTimeout(wrongSlotTimerRef.current);
      wrongSlotTimerRef.current = window.setTimeout(() => {
        setWrongSlot((cur) => (cur === i ? null : cur));
        wrongSlotTimerRef.current = null;
      }, 450);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = window.setTimeout(() => {
        setHint('');
        hintTimerRef.current = null;
      }, 1200);
    }
  };

  const styleForRole = (role: keyof typeof ROLE_META): CSSProperties =>
    ({
      '--rc': ROLE_META[role].line,
      '--rt': ROLE_META[role].text,
    }) as CSSProperties;

  /** 색깔 읽기 / 그냥 읽기 문장 한 줄 */
  const renderSentence = (sent: Sentence, isCurrent: boolean) => {
    const chunkCount = sent.chunks.length;
    return (
      <p className={`sentence ${isCurrent ? 'current' : 'next'}`} key={isCurrent ? 'cur' : 'next'}>
        {sent.chunks.map((ch, i) => {
          const meta = ROLE_META[ch.role];
          const showColor = mode === 'color';
          const isActive = isCurrent && showColor && i === activeChunk;
          return (
            <Fragment key={i}>
              {showColor ? (
                <span
                  className={`chunk ${isActive ? 'is-active' : ''}`}
                  style={styleForRole(ch.role)}
                  onClick={isCurrent ? () => handleChunkTap(i) : undefined}
                  role={isCurrent ? 'button' : undefined}
                  tabIndex={isCurrent ? 0 : undefined}
                  aria-label={isCurrent ? `${meta.label}: ${ch.text}` : undefined}
                  onKeyDown={
                    isCurrent
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleChunkTap(i);
                          }
                        }
                      : undefined
                  }
                >
                  {ch.text}
                </span>
              ) : (
                <span className="plain-chunk">{ch.text}</span>
              )}
              {showColor && i < chunkCount - 1 && (
                <span className="slash" aria-hidden="true">
                  /
                </span>
              )}
              {!showColor && i < chunkCount - 1 && ' '}
            </Fragment>
          );
        })}
      </p>
    );
  };

  const active = sentence.chunks[activeChunk] ?? sentence.chunks[0];
  const activeMeta = ROLE_META[active.role];
  const sleepActive = sleepOption !== 'off';

  return (
    <div className="screen reading-screen">
      <audio ref={audioRef} preload="auto" hidden />
      <TopBar
        badge={`DAY ${story.day} · ${story.category}`}
        title={story.title}
        step={`${sentenceIdx + 1} / ${totalSentences}`}
        onBack={handleBack}
      />

      <div className="hero">
        {sceneLayers.map((layer, i) => (
          <img
            key={layer.id}
            className={`hero-layer ${layer.id !== 0 ? 'enter' : ''} ${
              i === sceneLayers.length - 1 ? 'top' : ''
            }`}
            src={layer.src}
            alt={layer.label}
            draggable={false}
          />
        ))}
        <span className="hero-chip">{scene.label}</span>
        <button
          type="button"
          className={`sleep-btn ${sleepActive ? 'active' : ''}`}
          aria-label="잠자리 타이머"
          aria-haspopup="dialog"
          aria-expanded={timerOpen}
          onClick={() => setTimerOpen((v) => !v)}
        >
          <span className="sleep-moon" aria-hidden="true">
            🌙
          </span>
          {sleepOption === 'end' ? (
            <span className="sleep-time">이야기 끝</span>
          ) : typeof sleepOption === 'number' && sleepRemainMs != null ? (
            <span className="sleep-time">{formatRemain(sleepRemainMs)}</span>
          ) : null}
        </button>
      </div>

      {timerOpen && (
        <>
          <button
            type="button"
            className="sleep-backdrop"
            aria-label="타이머 닫기"
            onClick={() => setTimerOpen(false)}
          />
          <div className="sleep-pop" role="dialog" aria-label="잠자리 타이머 선택">
            <p className="sleep-pop-title">
              <span aria-hidden="true">🌙</span> 잠자리 타이머
            </p>
            <div className="sleep-options" role="radiogroup" aria-label="타이머 시간">
              {SLEEP_OPTIONS.map((opt) => {
                const on = sleepOption === opt.key;
                return (
                  <button
                    key={String(opt.key)}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`sleep-opt ${on ? 'on' : ''}`}
                    onClick={() => chooseSleep(opt.key)}
                  >
                    <span>{opt.label}</span>
                    {on && <CheckIcon size={13} strokeWidth={3.4} />}
                  </button>
                );
              })}
            </div>
            <p className="sleep-pop-hint">끝나기 5초 전에 소리가 서서히 작아져요</p>
          </div>
        </>
      )}

      <div className="tabs" role="tablist" aria-label="읽기 모드">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={mode === m.key}
            className={`tab ${mode === m.key ? 'active' : ''}`}
            onClick={() => switchMode(m.key)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="legend" aria-label="색깔 의미">
        <div className="legend-roles">
          {ROLE_ORDER.map((role) => (
            <span key={role} className="legend-item">
              <i style={{ background: ROLE_META[role].dot }} />
              {ROLE_META[role].label}
            </span>
          ))}
        </div>
        {mode !== 'cut' && (
          <button
            type="button"
            className={`auto-chip ${autoPlay ? 'on' : ''}`}
            aria-pressed={autoPlay}
            title="문장이 끝나면 다음 문장도 이어서 들려줘요"
            onClick={() => setAutoPlay((v) => !v)}
          >
            <i className="auto-dot" aria-hidden="true" />
            연속 듣기
          </button>
        )}
      </div>

      <div ref={cardRef} className="reader-card">
        {mode === 'cut' ? (
          <div className="cut-area">
            <p className="cut-guide">
              어절 사이를 눌러 끊어 읽을 곳에 <b>/</b>를 그어 보세요!
            </p>
            <p className="cut-sentence">
              {tokens.map((tk, i) => (
                <Fragment key={i}>
                  <span
                    className={`cut-word ${speaking && activeChunk === tk.chunk ? 'speaking' : ''}`}
                  >
                    {tk.word}
                  </span>
                  {i < tokens.length - 1 && (
                    <button
                      type="button"
                      className={`cut-slot ${foundCuts.has(i) ? 'found' : ''} ${
                        wrongSlot === i ? 'wrong' : ''
                      }`}
                      aria-label={`${tk.word} 다음에 끊어 읽기`}
                      onClick={() => handleSlot(i)}
                    >
                      {foundCuts.has(i) ? (
                        <span className="slash-mark">/</span>
                      ) : wrongSlot === i ? (
                        <span className="wrong-mark">×</span>
                      ) : (
                        '/'
                      )}
                    </button>
                  )}
                </Fragment>
              ))}
            </p>

            {cutSuccess ? (
              <div className="cut-success" role="status">
                <div className="cut-success-head">
                  <span className="cut-badge">
                    <span className="badge-slash">/</span>
                    끊어 읽기 성공!
                  </span>
                  {cutAccuracy != null && (
                    <span className="cut-accuracy">정확도 {cutAccuracy}%</span>
                  )}
                </div>
                <div className="cut-success-actions">
                  {sentenceIdx > 0 && (
                    <button
                      type="button"
                      className="cut-prev-btn"
                      onClick={handlePrevSentence}
                    >
                      ‹ 이전
                    </button>
                  )}
                  <button type="button" className="cut-next-btn" onClick={handleNext}>
                    {isLast ? '확인 퀴즈 ›' : '다음 문장 ›'}
                  </button>
                </div>
              </div>
            ) : (
              <div className={`now-pill cut-count ${hint ? 'has-hint' : ''}`}>
                <span className={`cut-hint ${hint ? 'show' : ''}`}>{hint}</span>
                {!hint && (
                  <span>
                    찾은 곳 <b>{foundCuts.size}</b> <span className="count-slash">/</span> {total}
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="sentence-area">
              {renderSentence(sentence, true)}
              {nextSentence && renderSentence(nextSentence, false)}
            </div>
            {active && (
              <div className={`now-pill ${allDone ? 'all-done' : ''}`} aria-live="polite">
                {allDone ? (
                  <span className="now-done">끝까지 다 들었어요!</span>
                ) : (
                  <>
                    {mode === 'color' && (
                      <i className="now-dot" style={{ background: activeMeta.dot }} />
                    )}
                    {mode === 'color' ? (
                      <>
                        지금 읽는 중: <b style={{ color: activeMeta.text }}>{activeMeta.label}</b> —{' '}
                        {active.text}
                      </>
                    ) : (
                      <>지금 읽는 중: {active.text}</>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <div className="controls">
        <button
          type="button"
          className={`ctrl slow ${slow ? 'on' : ''}`}
          aria-pressed={slow}
          onClick={() => setSlow((v) => !v)}
        >
          {slow ? '보통' : '느리게'}
        </button>
        <button
          type="button"
          className={`ctrl listen ${speaking ? 'speaking' : ''}`}
          onClick={handleListen}
        >
          {speaking ? (
            <>
              <StopIcon size={13} /> 정지
            </>
          ) : (
            <>
              <PlayIcon size={15} /> 듣기
            </>
          )}
        </button>
        <button
          type="button"
          className={`ctrl next ${allDone || cutSuccess ? 'emphasized' : ''}`}
          onClick={handleNext}
        >
          {isLast ? '확인 퀴즈 ›' : '다음 ›'}
        </button>
      </div>

      <div className={`sleep-toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">
        {toast || '\u00A0'}
      </div>
    </div>
  );
}

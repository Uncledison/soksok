import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ROLE_META, ROLE_ORDER, chunkTexts, tokenizeForCut } from '../data/stories';
import type { Sentence, Story } from '../data/stories';
import { AUDIO_TIMINGS } from '../data/audioTimings';
import { speakChunks, speakSentenceFallback, stopSpeaking } from '../lib/speech';
import { playOops, playPop, playSuccess } from '../lib/sound';
import TopBar from './TopBar';
import { PlayIcon, StopIcon } from './Icons';

export type ReadMode = 'color' | 'cut' | 'plain';

interface Props {
  story: Story;
  sentenceIdx: number;
  onSentenceChange: (index: number) => void;
  onBack: () => void;
  onQuiz: () => void;
  burstConfetti: () => void;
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

export default function ReadingScreen({
  story,
  sentenceIdx,
  onSentenceChange,
  onBack,
  onQuiz,
  burstConfetti,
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

  const texts = useMemo(() => chunkTexts(sentence), [sentence]);
  const { tokens, boundaries, total } = useMemo(() => tokenizeForCut(sentence), [sentence]);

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
    clearWrongEffects();
  }, [clearWrongEffects]);

  const cancelRaf = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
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
    }
    activeChunkRef.current = 0;
    setActiveChunk(0);
  }, [cancelRaf, onSentenceChange, story.sentences.length]);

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
      const nextFound = new Set(foundCuts);
      nextFound.add(i);
      setFoundCuts(nextFound);
      setHint('');
      if (nextFound.size === total) {
        setCutSuccess(true);
        addTimer(window.setTimeout(() => playSuccess(), 160));
        burstConfetti();
      }
    } else {
      playOops();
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
        <img src={story.image} alt={story.imageLabel} draggable={false} />
        <span className="hero-chip">{story.imageLabel}</span>
      </div>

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

            {cutSuccess && (
              <div className="cut-badge" role="status">
                <span className="badge-slash">/</span>
                끊어 읽기 성공!
              </div>
            )}

            <div className={`now-pill cut-count ${hint ? 'has-hint' : ''}`}>
              <span className={`cut-hint ${hint ? 'show' : ''}`}>{hint}</span>
              {!hint && (
                <span>
                  찾은 곳 <b>{foundCuts.size}</b> <span className="count-slash">/</span> {total}
                </span>
              )}
            </div>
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
          className={`ctrl next ${allDone ? 'emphasized' : ''}`}
          onClick={handleNext}
        >
          {isLast ? '확인 퀴즈 ›' : '다음 ›'}
        </button>
      </div>
    </div>
  );
}

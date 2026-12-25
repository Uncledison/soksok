import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ROLE_META, ROLE_ORDER, chunkTexts, tokenizeForCut } from '../data/stories';
import type { Sentence, Story } from '../data/stories';
import { speakChunks, stopSpeaking } from '../lib/speech';
import { playOops, playPop, playSuccess } from '../lib/sound';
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
}

const MODES: { key: ReadMode; label: string }[] = [
  { key: 'color', label: '색깔 읽기' },
  { key: 'cut', label: '직접 끊기' },
  { key: 'plain', label: '그냥 읽기' },
];

const SLOW_RATE = 0.72;
const NORMAL_RATE = 0.95;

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

  // '직접 끊기' 게임 상태
  const [foundCuts, setFoundCuts] = useState<Set<number>>(() => new Set());
  const [wrongSlot, setWrongSlot] = useState<number | null>(null);
  const [hint, setHint] = useState('');
  const [cutSuccess, setCutSuccess] = useState(false);

  const timers = useRef<number[]>([]);
  const addTimer = (id: number) => timers.current.push(id);

  const sentence = story.sentences[sentenceIdx];
  const nextSentence = story.sentences[sentenceIdx + 1];
  const isLast = sentenceIdx === story.sentences.length - 1;
  const totalSentences = story.sentences.length;

  const texts = useMemo(() => chunkTexts(sentence), [sentence]);
  const { tokens, boundaries, total } = useMemo(() => tokenizeForCut(sentence), [sentence]);

  const resetCut = useCallback(() => {
    setFoundCuts(new Set());
    setWrongSlot(null);
    setHint('');
    setCutSuccess(false);
  }, []);

  // 문장이 바뀌면 낭독을 멈추고 상태를 초기화한다
  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
    setActiveChunk(0);
    resetCut();
  }, [sentenceIdx, resetCut]);

  // 컴포넌트가 사라질 때 낭독·타이머 정리
  useEffect(() => {
    const ids = timers.current;
    return () => {
      stopSpeaking();
      ids.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const rate = slow ? SLOW_RATE : NORMAL_RATE;

  const switchMode = (next: ReadMode) => {
    if (next === mode) return;
    stopSpeaking();
    setSpeaking(false);
    setMode(next);
  };

  const handleListen = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakChunks(texts, {
      rate,
      onChunk: (i) => {
        if (i !== null && mode !== 'plain') setActiveChunk(i);
      },
      onEnd: () => {
        setSpeaking(false);
        if (mode === 'color') setActiveChunk(0);
      },
    });
  };

  const handleChunkTap = (i: number) => {
    setActiveChunk(i);
    setSpeaking(true);
    speakChunks([texts[i]], {
      rate,
      onEnd: () => setSpeaking(false),
    });
  };

  const handleNext = () => {
    stopSpeaking();
    setSpeaking(false);
    if (isLast) onQuiz();
    else onSentenceChange(sentenceIdx + 1);
  };

  const handleBack = () => {
    stopSpeaking();
    setSpeaking(false);
    onBack();
  };

  const handleSlot = (i: number) => {
    if (cutSuccess || foundCuts.has(i)) return;
    if (boundaries[i]) {
      playPop();
      const nextFound = new Set(foundCuts);
      nextFound.add(i);
      setFoundCuts(nextFound);
      setHint('');
      if (nextFound.size === total) {
        setCutSuccess(true);
        setHint('');
        addTimer(window.setTimeout(() => playSuccess(), 160));
        burstConfetti();
      }
    } else {
      playOops();
      setWrongSlot(i);
      setHint('여기는 붙여서 읽어요. 다시 한 번!');
      addTimer(window.setTimeout(() => setWrongSlot((cur) => (cur === i ? null : cur)), 520));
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
        {ROLE_ORDER.map((role) => (
          <span key={role} className="legend-item">
            <i style={{ background: ROLE_META[role].dot }} />
            {ROLE_META[role].label}
          </span>
        ))}
      </div>

      <div className="reader-card">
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
                      {foundCuts.has(i) ? <CheckIcon size={15} strokeWidth={3.6} /> : '/'}
                    </button>
                  )}
                </Fragment>
              ))}
            </p>

            {cutSuccess && (
              <div className="cut-badge" role="status">
                <CheckIcon size={15} strokeWidth={3.6} />
                끊어 읽기 성공!
              </div>
            )}

            <div className={`now-pill cut-count ${hint ? 'has-hint' : ''}`}>
              <span className={`cut-hint ${hint ? 'show' : ''}`}>{hint}</span>
              {!hint && (
                <span>
                  찾은 곳 <b>{foundCuts.size}</b> / {total}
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
            {mode === 'color' && active && (
              <div className="now-pill" aria-live="polite">
                <i className="now-dot" style={{ background: activeMeta.dot }} />
                지금 읽는 중: <b style={{ color: activeMeta.text }}>{activeMeta.label}</b> —{' '}
                {active.text}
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
        <button type="button" className="ctrl next" onClick={handleNext}>
          {isLast ? '확인 퀴즈 ›' : '다음 ›'}
        </button>
      </div>
    </div>
  );
}

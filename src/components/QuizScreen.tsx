import { useEffect, useRef, useState } from 'react';
import { ROLE_META } from '../data/stories';
import type { Role, Story } from '../data/stories';
import { playOops, playPop } from '../lib/sound';
import TopBar from './TopBar';
import { CheckIcon } from './Icons';

interface Props {
  story: Story;
  onBack: () => void;
  onComplete: () => void;
}

interface OptionView {
  text: string;
  role: Role | null;
}

export default function QuizScreen({ story, onBack, onComplete }: Props) {
  const [qIndex, setQIndex] = useState(0);
  const [correctIdx, setCorrectIdx] = useState<number | null>(null);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [hint, setHint] = useState('');
  const [hintGood, setHintGood] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const ids = timers.current;
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, []);

  const isChoice = qIndex === 0;
  const choice = story.quiz.choice;
  const tap = story.quiz.tap;

  const prompt = isChoice ? choice.prompt : tap.prompt;
  const answer = isChoice ? choice.answer : tap.answer;
  const options: OptionView[] = isChoice
    ? choice.options.map((text) => ({ text, role: null }))
    : tap.options.map((o) => ({ text: o.text, role: o.role }));

  const handleAnswer = (i: number) => {
    if (correctIdx !== null) return;
    if (i === answer) {
      playPop();
      setCorrectIdx(i);
      setWrongIdx(null);
      setHintGood(true);
      setHint(isChoice ? '정답이에요!' : '바로 그거예요!');
      const id = window.setTimeout(() => {
        if (isChoice) {
          setQIndex(1);
          setCorrectIdx(null);
          setWrongIdx(null);
          setHint('');
          setHintGood(false);
        } else {
          onComplete();
        }
      }, 800);
      timers.current.push(id);
    } else {
      playOops();
      setWrongIdx(i);
      setHintGood(false);
      setHint(isChoice ? '다시 한 번 생각해 볼까요?' : '본문을 떠올리며 다시 찾아봐요!');
      const id = window.setTimeout(
        () => setWrongIdx((cur) => (cur === i ? null : cur)),
        520,
      );
      timers.current.push(id);
    }
  };

  return (
    <div className="screen quiz-screen">
      <TopBar
        badge="확인 퀴즈"
        title={story.title}
        step={`${qIndex + 1} / 2`}
        onBack={onBack}
      />

      <div className="q-card">
        <span className="q-kicker">
          {isChoice ? '문제 1 · 누가, 왜?' : '문제 2 · 본문에서 찾기'}
        </span>
        <h2 className="q-title">{prompt}</h2>

        <div className="q-options" role="group" aria-label="보기">
          {options.map((opt, i) => {
            const isCorrect = correctIdx === i;
            const isWrong = wrongIdx === i;
            return (
              <button
                key={`${qIndex}-${i}`}
                type="button"
                className={`opt ${isCorrect ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}`}
                onClick={() => handleAnswer(i)}
                disabled={correctIdx !== null}
              >
                {opt.role && (
                  <i className="opt-dot" style={{ background: ROLE_META[opt.role].dot }} />
                )}
                <span className="opt-text">{opt.text}</span>
                {isCorrect && (
                  <span className="opt-check" aria-hidden="true">
                    <CheckIcon size={14} strokeWidth={3.6} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p
          className={`q-hint ${hint ? 'show' : ''} ${hintGood ? 'good' : ''}`}
          role="status"
          aria-live="polite"
        >
          {hint || '\u00A0'}
        </p>

        <button type="button" className="q-back" onClick={onBack}>
          ‹ 본문 다시 보기
        </button>
      </div>
    </div>
  );
}

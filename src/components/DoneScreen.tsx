import { STORIES } from '../data/stories';
import type { Story } from '../data/stories';
import { overallAccuracy } from '../lib/storage';
import type { StoryCutStat } from '../lib/storage';
import { CheckIcon } from './Icons';

interface Props {
  story: Story;
  completed: string[];
  cutStat?: StoryCutStat;
  hasNext: boolean;
  onHome: () => void;
  onReread: () => void;
  onNext: () => void;
}

/** 읽기 + 확인 퀴즈를 모두 마친 뒤의 축하·스탬프 화면 */
export default function DoneScreen({ story, completed, cutStat, hasNext, onHome, onReread, onNext }: Props) {
  const doneCount = STORIES.filter((s) => completed.includes(s.id)).length;
  const accuracy = overallAccuracy(cutStat);
  const firstTry = cutStat?.firstTrySlots ?? 0;

  return (
    <div className="screen done-screen">
      <div className="done-body">
        <span className="done-top-badge">
          DAY {story.day} · {story.category}
        </span>

        <div className="done-stamp" aria-hidden="true">
          <div className="stamp-inner">
            <CheckIcon size={40} strokeWidth={3} />
            <span className="stamp-day">DAY {story.day}</span>
            <span className="stamp-word">완료</span>
          </div>
        </div>

        <h1 className="done-title">참 잘했어요!</h1>
        <p className="done-desc">
          「{story.title}」를 끝까지 읽고
          <br />
          확인 퀴즈도 모두 맞혔어요.
        </p>

        <div className="done-stamps" aria-label="모은 스탬프">
          {STORIES.map((s) => {
            const done = completed.includes(s.id);
            return (
              <div key={s.id} className={`mini-stamp ${done ? 'done' : ''}`}>
                <span className="mini-day">DAY {s.day}</span>
                {done ? (
                  <CheckIcon size={14} strokeWidth={3.6} />
                ) : (
                  <span className="mini-none">·</span>
                )}
              </div>
            );
          })}
        </div>
        <p className="done-progress">
          모은 스탬프 {doneCount} / {STORIES.length}
        </p>

        {accuracy != null && (
          <div className="done-accuracy" aria-label={`끊어 읽기 정확도 ${accuracy}%`}>
            <span className="done-accuracy-label">끊어 읽기 정확도</span>
            <b className="done-accuracy-value">{accuracy}%</b>
            {firstTry > 0 && <span className="done-accuracy-sub">첫 시도 정답 {firstTry}개</span>}
          </div>
        )}
      </div>

      <div className="done-actions">
        <button type="button" className="btn-soft" onClick={onHome}>
          처음으로
        </button>
        <button type="button" className="btn-primary" onClick={onReread}>
          다시 읽기
        </button>
        {hasNext && (
          <button type="button" className="btn-blue" onClick={onNext}>
            다음 이야기
          </button>
        )}
      </div>
    </div>
  );
}

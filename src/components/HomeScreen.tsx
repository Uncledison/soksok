import { STORIES } from '../data/stories';
import type { CutStatsMap, ProgressMap } from '../lib/storage';
import { ArrowRight, CheckIcon } from './Icons';

interface Props {
  completed: string[];
  progress: ProgressMap;
  stats: CutStatsMap;
  onOpen: (storyIndex: number) => void;
}

export default function HomeScreen({ completed, progress, stats, onOpen }: Props) {
  const doneCount = STORIES.filter((s) => completed.includes(s.id)).length;

  return (
    <div className="screen home-screen">
      <header className="home-head">
        <div className="home-title-wrap">
          <h1 className="home-title">
            쏙쏙<span className="title-dot">.</span>
          </h1>
          <p className="home-sub">하루 한 편 끊어 읽기</p>
        </div>
        <div className="stamp-box" aria-label={`완료 스탬프 ${doneCount} / ${STORIES.length}`}>
          <div className="stamp-dots" aria-hidden="true">
            {STORIES.map((s) => {
              const done = completed.includes(s.id);
              return (
                <span key={s.id} className={`stamp-dot ${done ? 'done' : ''}`}>
                  {done ? <CheckIcon size={9} strokeWidth={4} /> : null}
                </span>
              );
            })}
          </div>
          <span className="stamp-count">
            {doneCount} / {STORIES.length}
          </span>
          <span className="stamp-label">완료 스탬프</span>
        </div>
      </header>

      <ul className="story-list">
        {STORIES.map((story, i) => {
          const done = completed.includes(story.id);
          const saved = progress[story.id];
          const inProgress = !done && typeof saved === 'number' && saved > 0;
          const stat = stats[story.id];
          const best = stat && stat.bestAccuracy > 0 ? stat.bestAccuracy : null;
          return (
            <li key={story.id}>
              <button
                type="button"
                className={`story-card ${done ? 'done' : ''} ${inProgress ? 'in-progress' : ''}`}
                onClick={() => onOpen(i)}
                aria-label={`DAY ${story.day} ${story.title} ${
                  done ? '다시 읽기' : inProgress ? '이어 읽기' : '읽으러 가기'
                }`}
              >
                <div className="story-thumb">
                  <img src={story.image} alt="" loading="lazy" draggable={false} />
                  {done && (
                    <span className="thumb-check" aria-hidden="true">
                      <CheckIcon size={12} strokeWidth={3.6} />
                    </span>
                  )}
                  {inProgress && <span className="thumb-resume">읽는 중</span>}
                </div>
                <div className="story-info">
                  <span className="day-chip">
                    DAY {story.day} · {story.category}
                  </span>
                  <strong className="story-name">{story.title}</strong>
                  <span className="story-desc">{story.subtitle}</span>
                  <div className="story-meta">
                    {best != null && (
                      <span className="accuracy-badge" title="직접 끊기 최고 정답률">
                        정확도 {best}%
                      </span>
                    )}
                    {inProgress && (
                      <span className="resume-chip">
                        {saved + 1} / {story.sentences.length}문장
                      </span>
                    )}
                    <span className="story-cta">
                      {done ? '다시 읽기' : inProgress ? '이어 읽기' : '읽으러 가기'}
                      <ArrowRight />
                    </span>
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="home-tip">하루 5분, 눈으로 끊어 읽으면 뜻이 쏙쏙!</p>
    </div>
  );
}

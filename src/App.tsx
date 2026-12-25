import { useCallback, useEffect, useState } from 'react';
import { STORIES } from './data/stories';
import HomeScreen from './components/HomeScreen';
import ReadingScreen from './components/ReadingScreen';
import QuizScreen from './components/QuizScreen';
import DoneScreen from './components/DoneScreen';
import Confetti from './components/Confetti';
import {
  emptyCutStat,
  loadCompleted,
  loadCutStats,
  loadProgress,
  saveCompleted,
  saveCutStats,
  saveProgress,
} from './lib/storage';
import type { CutStatsMap, ProgressMap, StoryCutStat } from './lib/storage';
import { stopSpeaking, warmUpSpeech } from './lib/speech';
import { playSuccess } from './lib/sound';

type View = 'home' | 'read' | 'quiz' | 'done';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [storyIdx, setStoryIdx] = useState(0);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [completed, setCompleted] = useState<string[]>(() => loadCompleted());
  const [progress, setProgress] = useState<ProgressMap>(() => loadProgress());
  const [stats, setStats] = useState<CutStatsMap>(() => loadCutStats());
  const [confettiKey, setConfettiKey] = useState(0);

  const story = STORIES[storyIdx];
  const storyId = story.id;
  const hasNext = storyIdx < STORIES.length - 1;
  // 지금 존재하는 이야기만 스탬프로 센다
  const completedValid = completed.filter((id) => STORIES.some((s) => s.id === id));

  const burst = useCallback(() => setConfettiKey((k) => k + 1), []);

  useEffect(() => {
    warmUpSpeech();
  }, []);

  const clearStoryProgress = useCallback((id: string) => {
    setProgress((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      saveProgress(next);
      return next;
    });
  }, []);

  const openStory = (idx: number) => {
    stopSpeaking();
    const target = STORIES[idx];
    const isDone = completed.includes(target.id);
    const saved = loadProgress()[target.id];
    setStoryIdx(idx);
    // 완료하지 않은 이야기는 읽던 문장부터 이어서 연다
    setSentenceIdx(!isDone && saved && saved > 0 && saved < target.sentences.length ? saved : 0);
    setView('read');
  };

  const goHome = () => {
    stopSpeaking();
    setView('home');
  };

  const handleSentenceChange = useCallback(
    (idx: number) => {
      setSentenceIdx(idx);
      setProgress((prev) => {
        if (prev[storyId] === idx) return prev;
        const next = { ...prev, [storyId]: idx };
        saveProgress(next);
        return next;
      });
    },
    [storyId],
  );

  const handleComplete = () => {
    setCompleted((prev) => {
      if (prev.includes(story.id)) return prev;
      const next = [...prev, story.id];
      saveCompleted(next);
      return next;
    });
    clearStoryProgress(story.id);
    setView('done');
    playSuccess();
    burst();
  };

  const handleReread = () => {
    stopSpeaking();
    clearStoryProgress(story.id);
    setSentenceIdx(0);
    setView('read');
  };

  const handleNextStory = () => {
    stopSpeaking();
    if (hasNext) {
      setStoryIdx(storyIdx + 1);
      setSentenceIdx(0);
      setView('read');
    } else {
      setView('home');
    }
  };

  /** 직접 끊기 정답률 갱신 (localStorage soksok.stats.v1) */
  const updateCutStat = useCallback(
    (storyId: string, updater: (prev: StoryCutStat) => StoryCutStat) => {
      setStats((prev) => {
        const cur = prev[storyId] ?? emptyCutStat();
        const next = { ...prev, [storyId]: updater(cur) };
        saveCutStats(next);
        return next;
      });
    },
    [],
  );

  return (
    <div className="desk">
      <div className="frame">
        {view === 'home' && (
          <HomeScreen
            completed={completedValid}
            progress={progress}
            stats={stats}
            onOpen={openStory}
          />
        )}

        {view === 'read' && (
          <ReadingScreen
            key={story.id}
            story={story}
            sentenceIdx={sentenceIdx}
            onSentenceChange={handleSentenceChange}
            onBack={goHome}
            onQuiz={() => setView('quiz')}
            burstConfetti={burst}
            onCutStat={updateCutStat}
          />
        )}

        {view === 'quiz' && (
          <QuizScreen story={story} onBack={() => setView('read')} onComplete={handleComplete} />
        )}

        {view === 'done' && (
          <DoneScreen
            story={story}
            completed={completedValid}
            cutStat={stats[story.id]}
            hasNext={hasNext}
            onHome={goHome}
            onReread={handleReread}
            onNext={handleNextStory}
          />
        )}

        <Confetti burstKey={confettiKey} />
      </div>
      <p className="desk-caption">쏙쏙 · 하루 한 편 끊어 읽기</p>
    </div>
  );
}

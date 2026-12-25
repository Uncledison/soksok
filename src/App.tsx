import { useCallback, useEffect, useState } from 'react';
import { STORIES } from './data/stories';
import HomeScreen from './components/HomeScreen';
import ReadingScreen from './components/ReadingScreen';
import QuizScreen from './components/QuizScreen';
import DoneScreen from './components/DoneScreen';
import Confetti from './components/Confetti';
import { loadCompleted, saveCompleted } from './lib/storage';
import { stopSpeaking, warmUpSpeech } from './lib/speech';
import { playSuccess } from './lib/sound';

type View = 'home' | 'read' | 'quiz' | 'done';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [storyIdx, setStoryIdx] = useState(0);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [completed, setCompleted] = useState<string[]>(() => loadCompleted());
  const [confettiKey, setConfettiKey] = useState(0);

  const story = STORIES[storyIdx];
  const hasNext = storyIdx < STORIES.length - 1;
  // 지금 존재하는 이야기만 스탬프로 센다
  const completedValid = completed.filter((id) => STORIES.some((s) => s.id === id));

  const burst = useCallback(() => setConfettiKey((k) => k + 1), []);

  useEffect(() => {
    warmUpSpeech();
  }, []);

  const openStory = (idx: number) => {
    stopSpeaking();
    setStoryIdx(idx);
    setSentenceIdx(0);
    setView('read');
  };

  const goHome = () => {
    stopSpeaking();
    setView('home');
  };

  const handleComplete = () => {
    setCompleted((prev) => {
      if (prev.includes(story.id)) return prev;
      const next = [...prev, story.id];
      saveCompleted(next);
      return next;
    });
    setView('done');
    playSuccess();
    burst();
  };

  const handleReread = () => {
    stopSpeaking();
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

  return (
    <div className="desk">
      <div className="frame">
        {view === 'home' && <HomeScreen completed={completedValid} onOpen={openStory} />}

        {view === 'read' && (
          <ReadingScreen
            key={story.id}
            story={story}
            sentenceIdx={sentenceIdx}
            onSentenceChange={setSentenceIdx}
            onBack={goHome}
            onQuiz={() => setView('quiz')}
            burstConfetti={burst}
          />
        )}

        {view === 'quiz' && (
          <QuizScreen story={story} onBack={() => setView('read')} onComplete={handleComplete} />
        )}

        {view === 'done' && (
          <DoneScreen
            story={story}
            completed={completedValid}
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

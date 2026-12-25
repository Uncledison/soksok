import { ChevronLeft } from './Icons';

interface Props {
  badge: string;
  title: string;
  step: string;
  onBack: () => void;
}

/** 읽기·퀴즈 화면 공통 상단 바: ‹ 뒤로가기 | DAY 배지 + 제목 | 진행률 */
export default function TopBar({ badge, title, step, onBack }: Props) {
  return (
    <header className="topbar">
      <button type="button" className="back-btn" aria-label="뒤로 가기" onClick={onBack}>
        <ChevronLeft />
      </button>
      <div className="topbar-center">
        <span className="day-badge">{badge}</span>
        <h1 className="story-title">{title}</h1>
      </div>
      <span className="step-pill" aria-label={`진행률 ${step}`}>
        {step}
      </span>
    </header>
  );
}

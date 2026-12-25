/** 완료 스탬프 · 읽던 위치 · 직접 끊기 정답률 저장 (localStorage) */

const STAMPS_KEY = 'soksok.stamps.v1';
const PROGRESS_KEY = 'soksok.progress.v1';
const STATS_KEY = 'soksok.stats.v1';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 저장 공간이 막혀 있으면 조용히 넘어간다 */
  }
}

/* ---------- 완료 스탬프 ---------- */

export function loadCompleted(): string[] {
  try {
    const raw = safeGet(STAMPS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string');
    return [];
  } catch {
    return [];
  }
}

export function saveCompleted(ids: string[]): void {
  safeSet(STAMPS_KEY, JSON.stringify(ids));
}

/* ---------- 읽던 위치 (진행 중 표시 · 이어 읽기) ---------- */

export type ProgressMap = Record<string, number>;

export function loadProgress(): ProgressMap {
  try {
    const raw = safeGet(PROGRESS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: ProgressMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveProgress(map: ProgressMap): void {
  safeSet(PROGRESS_KEY, JSON.stringify(map));
}

/* ---------- 직접 끊기 정답률 (soksok.stats.v1) ---------- */

export interface StoryCutStat {
  /** 직접 끊기 슬롯을 누른 총 횟수 (맞음 + 틀림) */
  attempts: number;
  /** 그중 맞게 누른 횟수 */
  correct: number;
  /** 틀린 적 없이 첫 탭으로 맞춘 슬롯 수 (첫 시도 정답) */
  firstTrySlots: number;
  /** 지금까지 찾아낸 정답 슬롯 수 */
  solvedSlots: number;
  /** 문장별 최고 정확도 (%) — 홈 카드 '최고 정답률' 배지 */
  bestAccuracy: number;
  /** 가장 최근에 성공한 문장의 정확도 (%) */
  lastAccuracy: number | null;
  /** 끊어 읽기 성공 횟수 (문장 단위) */
  sentencesSolved: number;
}

export type CutStatsMap = Record<string, StoryCutStat>;

export function emptyCutStat(): StoryCutStat {
  return {
    attempts: 0,
    correct: 0,
    firstTrySlots: 0,
    solvedSlots: 0,
    bestAccuracy: 0,
    lastAccuracy: null,
    sentencesSolved: 0,
  };
}

/** 저장된 값을 안전하게 StoryCutStat 모양으로 맞춘다 */
function normalizeStat(raw: unknown): StoryCutStat {
  const base = emptyCutStat();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  return {
    attempts: num(r.attempts),
    correct: num(r.correct),
    firstTrySlots: num(r.firstTrySlots),
    solvedSlots: num(r.solvedSlots),
    bestAccuracy: Math.min(100, num(r.bestAccuracy)),
    lastAccuracy:
      typeof r.lastAccuracy === 'number' && Number.isFinite(r.lastAccuracy)
        ? Math.max(0, Math.min(100, r.lastAccuracy))
        : null,
    sentencesSolved: num(r.sentencesSolved),
  };
}

export function loadCutStats(): CutStatsMap {
  try {
    const raw = safeGet(STATS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: CutStatsMap = {};
    for (const [id, v] of Object.entries(parsed as Record<string, unknown>)) {
      out[id] = normalizeStat(v);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveCutStats(map: CutStatsMap): void {
  safeSet(STATS_KEY, JSON.stringify(map));
}

/** 이야기 전체의 '끊어 읽기 정확도' (%) — 맞게 누른 탭 / 전체 탭. 시도가 없으면 null */
export function overallAccuracy(stat: StoryCutStat | undefined | null): number | null {
  if (!stat || stat.attempts <= 0) return null;
  return Math.round((stat.correct / stat.attempts) * 100);
}

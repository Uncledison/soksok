/** 완료 스탬프 저장 (localStorage) */

const KEY = 'soksok.stamps.v1';

export function loadCompleted(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string');
    return [];
  } catch {
    return [];
  }
}

export function saveCompleted(ids: string[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* 저장 공간이 막혀 있으면 조용히 넘어간다 */
  }
}

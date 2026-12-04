import { useSyncExternalStore } from 'react';

export interface LessonProgress {
  visited?: boolean;
  score?: number;
  total?: number;
}
export type Progress = Record<string, LessonProgress>;

const KEY = 'quanta-learn-progress-v1';

function load(): Progress {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Progress;
  } catch {
    return {};
  }
}

let state: Progress = load();
const listeners = new Set<() => void>();

function set(next: Progress) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: progress lives for this session only */
  }
  listeners.forEach((l) => l());
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export function markVisited(id: string) {
  if (state[id]?.visited) return;
  set({ ...state, [id]: { ...state[id], visited: true } });
}

export function recordQuiz(id: string, score: number, total: number) {
  const prev = state[id]?.score ?? -1;
  if (score < prev) return; // keep the best score
  set({ ...state, [id]: { ...state[id], visited: true, score, total } });
}

export function resetProgress() {
  set({});
}

export const isComplete = (p?: LessonProgress) => !!p && p.total !== undefined && p.score === p.total;

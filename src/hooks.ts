import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const easeInOut = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

/** Animate a value t from 0 → 1. `play` calls onDone when finished. */
export function useTween() {
  const [t, setT] = useState(1);
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);

  const play = useCallback((duration: number, onDone?: () => void) => {
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    setPlaying(true);
    setT(0);
    const tick = (now: number) => {
      const p = duration <= 0 ? 1 : Math.min(1, (now - start) / duration);
      setT(easeInOut(p));
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else {
        setPlaying(false);
        onDone?.();
      }
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setPlaying(false);
    setT(1);
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { t, playing, play, stop };
}

/** Calls `fn` on every animation frame while `active`, with elapsed seconds since last frame. */
export function useFrame(active: boolean, fn: (dt: number) => void) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!active) return;
    let id = 0;
    let last = performance.now();
    const loop = (now: number) => {
      fnRef.current(Math.min(0.1, (now - last) / 1000));
      last = now;
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [active]);
}

/* ---------------- hash routing ---------------- */

function subscribeHash(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export function useHashRoute(): string {
  return useSyncExternalStore(subscribeHash, () => window.location.hash.replace(/^#/, '') || '/');
}

export function go(path: string) {
  window.location.hash = path;
  window.scrollTo({ top: 0 });
}

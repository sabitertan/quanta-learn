import { useEffect, useRef, useState } from 'react';
import { basisLabel, sampleIndex } from '../quantum/simulator';

interface Props {
  counts: number[];
  n: number;
  expected?: number[];
  hideZero?: boolean;
}

export function Histogram({ counts, n, expected, hideZero }: Props) {
  const total = counts.reduce((a, b) => a + b, 0);
  const idx = counts.map((_, i) => i).filter((i) => !hideZero || counts[i] > 0 || (expected?.[i] ?? 0) > 1e-6);
  return (
    <div className="histo">
      <div className="histo-bars">
        {idx.map((i) => {
          const frac = total ? counts[i] / total : 0;
          return (
            <div key={i} className="histo-col">
              <div className="histo-val mono">{counts[i]}</div>
              <div className="histo-track">
                <div className="histo-fill" style={{ height: `${frac * 100}%` }} />
                {expected && <div className="histo-expected" style={{ bottom: `${expected[i] * 100}%` }} title="Theory" />}
              </div>
              <div className="histo-label mono">{basisLabel(i, n)}</div>
            </div>
          );
        })}
      </div>
      <div className="histo-foot muted">
        {total} shot{total === 1 ? '' : 's'}
        {expected && ' · dashed line = what theory predicts'}
      </div>
    </div>
  );
}

/** Fills a histogram progressively so learners see randomness settle into probabilities. */
export function useShotRunner(n: number) {
  const [counts, setCounts] = useState<number[]>(() => new Array(1 << n).fill(0));
  const [running, setRunning] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setCounts(new Array(1 << n).fill(0));
  }, [n]);
  useEffect(() => () => clearInterval(timer.current), []);

  const run = (probsOrSampler: number[] | (() => number), shots: number, ms = 1200) => {
    clearInterval(timer.current);
    const sample = typeof probsOrSampler === 'function' ? probsOrSampler : () => sampleIndex(probsOrSampler);
    const fresh = new Array(1 << n).fill(0);
    setCounts(fresh);
    const frames = Math.max(1, Math.min(Math.round(ms / 40), shots));
    const per = Math.ceil(shots / frames);
    let done = 0;
    setRunning(true);
    timer.current = window.setInterval(() => {
      const k = Math.min(per, shots - done);
      for (let i = 0; i < k; i++) fresh[sample()]++;
      done += k;
      setCounts([...fresh]);
      if (done >= shots) {
        clearInterval(timer.current);
        setRunning(false);
      }
    }, ms / frames);
  };
  const clear = () => {
    clearInterval(timer.current);
    setRunning(false);
    setCounts(new Array(1 << n).fill(0));
  };
  return { counts, run, running, clear };
}

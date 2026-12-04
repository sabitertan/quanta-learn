import { useEffect, useRef, useState } from 'react';
import { CircuitBuilder } from '../components/CircuitBuilder';
import { QuizQuestion } from '../components/Quiz';
import { useTween } from '../hooks';
import { Callout, M, Section } from './common';

const N = 8;
type Op = 'superpose' | 'oracle' | 'diffuse';

function GroverDemo() {
  const [marked, setMarked] = useState(5);
  const [amps, setAmps] = useState<number[]>(() => [1, 0, 0, 0, 0, 0, 0, 0]);
  const [prev, setPrev] = useState<number[]>(amps);
  const [log, setLog] = useState<string[]>([]);
  const [queue, setQueue] = useState<Op[]>([]);
  const { t, playing, play } = useTween();
  const ampsRef = useRef(amps);
  ampsRef.current = amps;

  const shown = amps.map((a, i) => prev[i] + (a - prev[i]) * t);
  const mean = shown.reduce((s, a) => s + a, 0) / N;
  const rounds = log.filter((l) => l === 'diffuse').length;

  const doOp = (op: Op) => {
    const cur = ampsRef.current;
    let next: number[];
    if (op === 'superpose') next = new Array(N).fill(1 / Math.sqrt(N));
    else if (op === 'oracle') next = cur.map((a, i) => (i === marked ? -a : a));
    else {
      const m = cur.reduce((s, a) => s + a, 0) / N;
      next = cur.map((a) => 2 * m - a);
    }
    setPrev(cur);
    setAmps(next);
    setLog((l) => [...l, op]);
    play(op === 'diffuse' ? 1100 : 700);
  };

  useEffect(() => {
    if (playing || queue.length === 0) return;
    const id = setTimeout(() => {
      doOp(queue[0]);
      setQueue((q) => q.slice(1));
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, queue]);

  const reset = (m = marked) => {
    const z = [1, 0, 0, 0, 0, 0, 0, 0];
    setMarked(m);
    setAmps(z);
    setPrev(z);
    setLog([]);
    setQueue([]);
  };

  const started = log.includes('superpose');
  const W = 560;
  const H = 260;
  const mid = H / 2;
  const scale = (H / 2 - 24) / 1;
  const bw = W / N;

  return (
    <div className="demo card">
      <div className="row gap wrap">
        <span className="eyebrow">Click a bar to hide the “answer” there · marked = |{marked.toString(2).padStart(3, '0')}⟩</span>
      </div>
      <div className="grover-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="grover">
          <line x1={0} x2={W} y1={mid} y2={mid} className="axis" />
          {shown.map((a, i) => {
            const h = a * scale;
            return (
              <g key={i} onClick={() => !playing && reset(i)} style={{ cursor: 'pointer' }}>
                <rect x={i * bw} y={0} width={bw} height={H} fill="transparent" />
                <rect
                  x={i * bw + 12}
                  y={h >= 0 ? mid - h : mid}
                  width={bw - 24}
                  height={Math.abs(h)}
                  rx={4}
                  className={i === marked ? 'bar marked' : 'bar'}
                />
                <text x={i * bw + bw / 2} y={H - 4} textAnchor="middle" className="bar-label">
                  {i.toString(2).padStart(3, '0')}
                </text>
                <text x={i * bw + bw / 2} y={h >= 0 ? mid - h - 6 : mid - h + 14} textAnchor="middle" className="bar-val">
                  {a.toFixed(2)}
                </text>
              </g>
            );
          })}
          {started && (
            <>
              <line x1={0} x2={W} y1={mid - mean * scale} y2={mid - mean * scale} className="mean-line" />
              <text x={W - 4} y={mid - mean * scale - 5} textAnchor="end" className="mean-label">
                mean
              </text>
            </>
          )}
        </svg>
      </div>
      <div className="row gap wrap">
        <button className="btn" onClick={() => doOp('superpose')} disabled={playing || started}>
          1 · H on all (superpose)
        </button>
        <button className="btn" onClick={() => doOp('oracle')} disabled={playing || !started}>
          2 · Oracle: flip the sign of the answer
        </button>
        <button className="btn" onClick={() => doOp('diffuse')} disabled={playing || !started}>
          3 · Diffusion: reflect about the mean
        </button>
        <button
          className="btn ghost"
          disabled={playing || queue.length > 0}
          onClick={() => {
            reset();
            setQueue(['superpose', 'oracle', 'diffuse', 'oracle', 'diffuse']);
          }}
        >
          ▶ Auto-run 2 rounds
        </button>
        <button className="btn ghost sm" onClick={() => reset()} disabled={playing}>
          Reset
        </button>
      </div>
      <div className="grover-stats">
        <div>
          Rounds done: <b>{rounds}</b>
        </div>
        <div>
          P(find answer) = <b className="c-lime">{(amps[marked] ** 2 * 100).toFixed(1)}%</b>
        </div>
        <div className="muted">Best for 8 items: ⌊π/4·√8⌋ = 2 rounds (94.5%). Try a 3rd round — it overshoots!</div>
      </div>
    </div>
  );
}

export function GroverLesson() {
  return (
    <>
      <Section title="Searching a box of unlabelled items" kicker="Your first algorithm">
        <p>
          Imagine N closed boxes and only one holds the prize. Classically you open them one by one: on average{' '}
          <M>N/2</M> tries, worst case <M>N</M>. <b>Grover's algorithm</b> finds it in about <M>(π/4)·√N</M> steps.
        </p>
        <p>
          The speed-up does not come from “checking all boxes at once” (a common myth — measuring a superposition just
          gives a random box). It comes from <b>amplitude amplification</b>: a repeated two-step dance that pumps
          amplitude into the right answer through interference.
        </p>
        <ol>
          <li>
            <b>Oracle</b> — a circuit that recognises the answer flips the sign of its amplitude. The probabilities
            do not change yet (squaring hides the sign)…
          </li>
          <li>
            <b>Diffusion</b> — reflect every amplitude about the average. Because the marked one is now below the mean,
            it bounces far above it, while all others shrink.
          </li>
        </ol>
        <GroverDemo />
      </Section>
      <Section title="How big is the win?">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Items N</th>
                <th>Classical (average N/2)</th>
                <th>Grover (≈ π/4·√N)</th>
              </tr>
            </thead>
            <tbody>
              {[8, 1_000, 1_000_000, 1_000_000_000_000].map((n) => (
                <tr key={n}>
                  <td className="mono">{n.toLocaleString()}</td>
                  <td className="mono">{(n / 2).toLocaleString()}</td>
                  <td className="mono c-lime">{Math.floor((Math.PI / 4) * Math.sqrt(n)).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Callout tone="lime" title="Interview one-liner">
          “Grover gives a quadratic speed-up — about √N oracle calls instead of N — because each round rotates the state
          a little closer to the answer via interference.”
        </Callout>
      </Section>
      <Section title="Grover as a real circuit (4 items)" kicker="Step through">
        <p>
          With 2 qubits (4 items) a single round lands on the answer with 100% probability. Column 2 is the oracle
          (a controlled-Z marks <M>|11⟩</M>); columns 3–7 are the diffusion step. Step through and watch the{' '}
          <M>|11⟩</M> bar turn light blue (negative phase) and then grow.
        </p>
        <CircuitBuilder preset="grover" maxQubits={2} showPresets={false} />
      </Section>
    </>
  );
}

export const quizGrover: QuizQuestion[] = [
  {
    q: 'Roughly how many oracle calls does Grover need to search 1,000,000 items?',
    options: ['1,000,000', '500,000', 'about 785', 'exactly 1'],
    answer: 2,
    explain: '(π/4)·√1,000,000 = (π/4)·1000 ≈ 785.',
  },
  {
    q: 'What does the oracle step do?',
    options: ['Measures the answer', 'Flips the sign (phase) of the answer’s amplitude', 'Deletes wrong answers', 'Copies the answer to every qubit'],
    answer: 1,
    explain: 'It marks the answer with a −1 phase. Diffusion then turns that phase difference into a larger probability.',
  },
  {
    q: 'What happens if you run too many Grover rounds?',
    options: ['Probability stays at 100%', 'You overshoot and the success probability drops again', 'The computer crashes', 'It becomes a classical search'],
    answer: 1,
    explain: 'Grover is a rotation. Rotate past the answer and you move away from it.',
  },
];

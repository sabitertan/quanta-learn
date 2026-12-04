import { useState } from 'react';
import { useTween } from '../hooks';
import { ONE, ZERO } from '../quantum/complex';
import { GATES, GATE_IDS, GateId, apply2, gateMatrix, mat2ToRows } from '../quantum/gates';
import { State, blochVector, fidelity, lerpState, measureQubit, probabilities } from '../quantum/simulator';
import { BlochSphere } from './BlochSphere';
import { Histogram, useShotRunner } from './Histogram';
import { MatrixMultiply } from './MatrixMultiply';
import { StateBars } from './StateBars';

export interface Challenge {
  label: string;
  target: State;
}

interface Props {
  gates?: GateId[];
  showMatrix?: boolean;
  showMeasure?: boolean;
  challenges?: Challenge[];
}

const ZERO_STATE: State = [ONE, ZERO];

export function SingleQubitLab({ gates = GATE_IDS, showMatrix = false, showMeasure = true, challenges }: Props) {
  const [base, setBase] = useState<State>(ZERO_STATE);
  const [pending, setPending] = useState<GateId | null>(null);
  const [collapseTo, setCollapseTo] = useState<State | null>(null);
  const [last, setLast] = useState<{ id: GateId; before: State; after: State } | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<0 | 1 | null>(null);
  const [solved, setSolved] = useState<Set<number>>(new Set());
  const { t, playing, play } = useTween();
  const shots = useShotRunner(1);

  const shown: State = pending
    ? apply2(gateMatrix(pending, t), base as [typeof ONE, typeof ONE])
    : collapseTo
      ? lerpState(base, collapseTo, t)
      : base;

  const settle = (next: State) => {
    setBase(next);
    if (challenges) {
      challenges.forEach((c, i) => {
        if (fidelity(next, c.target) > 0.999) setSolved((s) => new Set(s).add(i));
      });
    }
  };

  const applyGate = (g: GateId) => {
    if (playing) return;
    const after = apply2(gateMatrix(g), base as [typeof ONE, typeof ONE]);
    setOutcome(null);
    setPending(g);
    setHistory((h) => [...h, g]);
    setLast({ id: g, before: base, after });
    play(900, () => {
      setPending(null);
      settle(after);
    });
  };

  const measureOnce = () => {
    if (playing) return;
    const res = measureQubit(base, 1, 0, Math.random());
    setOutcome(res.outcome);
    setCollapseTo(res.state);
    setHistory((h) => [...h, `M→${res.outcome}`]);
    play(600, () => {
      setCollapseTo(null);
      settle(res.state);
    });
  };

  const reset = () => {
    if (playing) return;
    setBase(ZERO_STATE);
    setHistory([]);
    setLast(null);
    setOutcome(null);
    shots.clear();
  };

  return (
    <div className="lab card">
      <div className="lab-grid">
        <div className="lab-sphere">
          <BlochSphere v={blochVector(shown, 1, 0)} size={260} />
          <div className="history mono">
            <span className="chip">|0⟩</span>
            {history.map((h, i) => (
              <span key={i} className={`chip ${h.startsWith('M') ? 'chip-m' : ''}`}>
                {h}
              </span>
            ))}
          </div>
        </div>
        <div className="lab-side">
          <div className="gate-row">
            {gates.map((g) => (
              <button
                key={g}
                className={`gate-btn ${pending === g ? 'active' : ''}`}
                style={{ ['--gc' as string]: GATES[g].color }}
                onClick={() => applyGate(g)}
                disabled={playing}
                title={GATES[g].long}
              >
                <span className="gate-sym">{g}</span>
                <span className="gate-name">{GATES[g].short}</span>
              </button>
            ))}
            <button className="btn ghost sm" onClick={reset} disabled={playing}>
              ↺ Reset to |0⟩
            </button>
          </div>
          <StateBars state={shown} n={1} />
          {showMeasure && (
            <div className="measure-box">
              <div className="row gap">
                <button className="btn" onClick={measureOnce} disabled={playing}>
                  Measure once
                </button>
                <button className="btn ghost" onClick={() => shots.run(probabilities(base), 1000)} disabled={playing || shots.running}>
                  Prepare &amp; measure ×1000
                </button>
                {outcome !== null && (
                  <span className={`outcome o${outcome}`}>
                    Result: <b>{outcome}</b> — the state collapsed to |{outcome}⟩
                  </span>
                )}
              </div>
              {shots.counts.some((c) => c > 0) && <Histogram counts={shots.counts} n={1} expected={probabilities(base)} />}
            </div>
          )}
        </div>
      </div>
      {showMatrix && last && (
        <MatrixMultiply
          title={`${GATES[last.id].name} as a matrix: new state = gate × old state`}
          matrix={mat2ToRows(gateMatrix(last.id))}
          input={last.before}
          output={last.after}
          rowLabels={['→ amplitude of |0⟩', '→ amplitude of |1⟩']}
        />
      )}
      {showMatrix && !last && <div className="hint">Apply a gate to see it as a matrix multiplication.</div>}
      {challenges && (
        <div className="challenges">
          <div className="eyebrow">Challenges — starting from |0⟩, reach:</div>
          <div className="row gap wrap">
            {challenges.map((c, i) => (
              <span key={i} className={`challenge ${solved.has(i) ? 'done' : ''}`}>
                {solved.has(i) ? '✓ ' : '○ '}
                {c.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

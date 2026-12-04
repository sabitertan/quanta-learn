import { useEffect, useMemo, useState } from 'react';
import { useTween } from '../hooks';
import { GATES, GATE_IDS, GateId } from '../quantum/gates';
import {
  Cell,
  Circuit,
  applyColumnPartial,
  blochVector,
  columnIsEmpty,
  columnMatrix,
  describeColumn,
  isGate,
  ket,
  probabilities,
  randomGrid,
  runCircuit,
  sampleCircuit,
} from '../quantum/simulator';
import { BlochSphere } from './BlochSphere';
import { Histogram, useShotRunner } from './Histogram';
import { MatrixMultiply } from './MatrixMultiply';
import { StateBars } from './StateBars';

type Tool = GateId | 'C' | 'M' | 'erase';

const STEPS = 8;

function emptyGrid(n: number, steps = STEPS): Cell[][] {
  return Array.from({ length: steps }, () => Array.from({ length: n }, () => null as Cell));
}

function fromCols(n: number, cols: Partial<Record<number, Cell>>[]): Circuit {
  const grid = emptyGrid(n);
  cols.forEach((c, k) => Object.entries(c).forEach(([q, cell]) => (grid[k][Number(q)] = cell ?? null)));
  return { n, grid };
}

export const PRESETS: Record<string, { label: string; blurb: string; circuit: Circuit }> = {
  superposition: {
    label: 'Superposition',
    blurb: 'One Hadamard: a 50/50 coin that has not been flipped yet.',
    circuit: fromCols(1, [{ 0: 'H' }]),
  },
  interference: {
    label: 'Interference (H·Z·H)',
    blurb: 'H splits, Z flips the sign of |1⟩, H recombines — the paths cancel so you ALWAYS read 1.',
    circuit: fromCols(1, [{ 0: 'H' }, { 0: 'Z' }, { 0: 'H' }]),
  },
  bell: {
    label: 'Bell state',
    blurb: 'H then CNOT: two qubits that always agree. Watch both Bloch arrows vanish into the centre.',
    circuit: fromCols(2, [{ 0: 'H' }, { 0: 'C', 1: 'X' }]),
  },
  ghz: {
    label: 'GHZ (3 qubits)',
    blurb: 'Entanglement spreading down a chain: you read 000 or 111, never anything else.',
    circuit: fromCols(3, [{ 0: 'H' }, { 0: 'C', 1: 'X' }, { 1: 'C', 2: 'X' }]),
  },
  uniform: {
    label: 'All superposed',
    blurb: 'H on every qubit: all 8 outcomes equally likely. The state vector doubles with each qubit.',
    circuit: fromCols(3, [{ 0: 'H', 1: 'H', 2: 'H' }]),
  },
  grover: {
    label: 'Grover (find |11⟩)',
    blurb: 'Oracle (CZ) marks |11⟩, diffusion amplifies it. With 4 items one round finds it with 100% certainty.',
    circuit: fromCols(2, [
      { 0: 'H', 1: 'H' },
      { 0: 'C', 1: 'Z' },
      { 0: 'H', 1: 'H' },
      { 0: 'X', 1: 'X' },
      { 0: 'C', 1: 'Z' },
      { 0: 'X', 1: 'X' },
      { 0: 'H', 1: 'H' },
    ]),
  },
  midmeasure: {
    label: 'Measure mid-way',
    blurb: 'Measuring q0 after H collapses it — then CNOT copies the classical result. Re-roll to see both outcomes.',
    circuit: fromCols(2, [{ 0: 'H' }, { 0: 'M' }, { 0: 'C', 1: 'X' }]),
  },
};

interface Props {
  preset?: keyof typeof PRESETS;
  maxQubits?: number;
  showPresets?: boolean;
}

export function CircuitBuilder({ preset = 'bell', maxQubits = 4, showPresets = true }: Props) {
  const [circuit, setCircuit] = useState<Circuit>(() => structuredClone(PRESETS[preset].circuit));
  const [tool, setTool] = useState<Tool>('H');
  const [randoms, setRandoms] = useState(() => randomGrid(STEPS, 4));
  const [step, setStep] = useState(0); // number of columns already applied
  const [animCol, setAnimCol] = useState<number | null>(null);
  const [autoplay, setAutoplay] = useState(false);
  const [blurb, setBlurb] = useState(PRESETS[preset].blurb);
  const { t, play, stop } = useTween();
  const n = circuit.n;
  const shots = useShotRunner(n);

  const run = useMemo(() => runCircuit(circuit, randoms), [circuit, randoms]);
  const lastCol = useMemo(() => {
    let k = -1;
    circuit.grid.forEach((c, i) => !columnIsEmpty(c) && (k = i));
    return k + 1;
  }, [circuit]);

  const shown =
    animCol !== null
      ? applyColumnPartial(run.states[animCol], n, circuit.grid[animCol], randoms[animCol], t)
      : run.states[Math.min(step, STEPS)];

  const nextCol = () => {
    for (let k = step; k < STEPS; k++) if (!columnIsEmpty(circuit.grid[k])) return k;
    return -1;
  };

  const stepForward = () => {
    if (animCol !== null) return;
    const k = nextCol();
    if (k < 0) {
      setStep(STEPS);
      setAutoplay(false);
      return;
    }
    setAnimCol(k);
    play(1000, () => {
      setAnimCol(null);
      setStep(k + 1);
    });
  };

  const stepBack = () => {
    if (animCol !== null) return;
    for (let k = Math.min(step, STEPS) - 1; k >= 0; k--) {
      if (!columnIsEmpty(circuit.grid[k])) {
        setStep(k);
        return;
      }
    }
    setStep(0);
  };

  useEffect(() => {
    if (!autoplay || animCol !== null) return;
    if (step >= lastCol) {
      setAutoplay(false);
      return;
    }
    const id = setTimeout(stepForward, 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, animCol, step, lastCol]);

  const edit = (k: number, q: number) => {
    stop();
    setAnimCol(null);
    setAutoplay(false);
    setCircuit((c) => {
      const grid = c.grid.map((col) => col.slice());
      const cur = grid[k][q];
      grid[k][q] = tool === 'erase' || cur === tool ? null : tool;
      return { ...c, grid };
    });
    setStep((s) => Math.max(s, k + 1));
    shots.clear();
  };

  const setQubits = (nq: number) => {
    stop();
    setAnimCol(null);
    setCircuit((c) => ({
      n: nq,
      grid: c.grid.map((col) => Array.from({ length: nq }, (_, q) => col[q] ?? null)),
    }));
    setStep(0);
  };

  const loadPreset = (key: string) => {
    stop();
    setAnimCol(null);
    setAutoplay(false);
    setCircuit(structuredClone(PRESETS[key].circuit));
    setBlurb(PRESETS[key].blurb);
    setStep(0);
    shots.clear();
  };

  const clearAll = () => {
    stop();
    setAnimCol(null);
    setCircuit({ n, grid: emptyGrid(n) });
    setStep(0);
    setBlurb('Empty circuit. Pick a tool and click on a wire to place it.');
    shots.clear();
  };

  // Which column to describe / show as a matrix
  const focusCol = animCol ?? (() => {
    for (let k = Math.min(step, STEPS) - 1; k >= 0; k--) if (!columnIsEmpty(circuit.grid[k])) return k;
    return null;
  })();
  const focusHasMeasure = focusCol !== null && circuit.grid[focusCol].includes('M');
  const finalState = run.states[STEPS];
  const hasMid = circuit.grid.some((c) => c.includes('M'));
  const atEnd = step >= lastCol && animCol === null;

  const tools: { id: Tool; label: string; title: string }[] = [
    ...GATE_IDS.map((g) => ({ id: g as Tool, label: g, title: `${GATES[g].name}: ${GATES[g].short}` })),
    { id: 'C', label: '●', title: 'Control dot: other gates in this column only act where this qubit is 1 (● + X = CNOT)' },
    { id: 'M', label: 'M', title: 'Measure this qubit mid-circuit' },
    { id: 'erase', label: '⌫', title: 'Eraser' },
  ];

  return (
    <div className="cb card">
      <div className="cb-top">
        {showPresets && (
          <div className="row gap wrap">
            <span className="eyebrow">Examples</span>
            {Object.entries(PRESETS).map(([k, p]) => (
              <button key={k} className="btn ghost sm" onClick={() => loadPreset(k)}>
                {p.label}
              </button>
            ))}
          </div>
        )}
        <div className="row gap wrap">
          <span className="eyebrow">Qubits</span>
          {Array.from({ length: maxQubits }, (_, i) => i + 1).map((k) => (
            <button key={k} className={`btn sm ${k === n ? '' : 'ghost'}`} onClick={() => setQubits(k)}>
              {k}
            </button>
          ))}
          <button className="btn ghost sm" onClick={clearAll}>
            Clear
          </button>
        </div>
      </div>
      {blurb && <div className="cb-blurb">{blurb}</div>}

      <div className="palette">
        {tools.map((tl) => (
          <button
            key={tl.id}
            className={`tool ${tool === tl.id ? 'active' : ''}`}
            onClick={() => setTool(tl.id)}
            title={tl.title}
            style={tl.id in GATES ? { ['--gc' as string]: GATES[tl.id as GateId].color } : undefined}
          >
            {tl.label}
          </button>
        ))}
        <span className="muted small">Pick a tool, then click a slot on a wire. ● + X in the same column = CNOT.</span>
      </div>

      <div className="cb-scroll">
        <div className="circuit" style={{ gridTemplateColumns: `64px repeat(${STEPS}, 56px) 80px` }}>
          {Array.from({ length: n }, (_, q) => (
            <Row
              key={q}
              q={q}
              n={n}
              grid={circuit.grid}
              step={step}
              animCol={animCol}
              outcomes={run.outcomes}
              onCell={edit}
              p1={probabilities(shown).reduce((acc, p, i) => (i & (1 << (n - 1 - q)) ? acc + p : acc), 0)}
            />
          ))}
          {/* control connectors */}
          {circuit.grid.map((col, k) => {
            const involved = col.flatMap((c, q) => (c === 'C' || isGate(c) ? [q] : []));
            if (!col.includes('C') || involved.length < 2) return null;
            const top = Math.min(...involved);
            const bot = Math.max(...involved);
            return (
              <div
                key={`v${k}`}
                className="connector"
                style={{ gridColumn: k + 2, gridRow: `${top + 1} / ${bot + 2}` }}
              />
            );
          })}
          {/* play head */}
          <div
            className="playhead"
            style={{
              gridColumn: (animCol ?? Math.min(step, STEPS)) + 2,
              gridRow: `1 / ${n + 1}`,
              transform: animCol !== null ? `translateX(${t * 56}px)` : undefined,
            }}
          />
        </div>
      </div>

      <div className="cb-controls">
        <button className="btn ghost sm" onClick={() => { stop(); setAnimCol(null); setAutoplay(false); setStep(0); }}>
          ⏮ Start
        </button>
        <button className="btn ghost sm" onClick={stepBack} disabled={animCol !== null || step === 0}>
          ◀ Back
        </button>
        <button className="btn sm" onClick={stepForward} disabled={animCol !== null || atEnd}>
          Step ▶
        </button>
        <button className="btn sm" onClick={() => { if (atEnd) setStep(0); setAutoplay(true); }} disabled={autoplay}>
          ▶▶ Play all
        </button>
        {hasMid && (
          <button className="btn ghost sm" onClick={() => setRandoms(randomGrid(STEPS, 4))}>
            🎲 Re-roll measurements
          </button>
        )}
        <span className="cb-desc">
          {focusCol === null ? (
            <>Ready at the start: every qubit is |0⟩.</>
          ) : (
            <>
              <b>Step {focusCol + 1}:</b> {describeColumn(circuit.grid[focusCol], run.outcomes[focusCol])}
            </>
          )}
        </span>
      </div>

      <div className="cb-panels">
        <div className="panel">
          <div className="eyebrow">Each qubit on its own (Bloch spheres)</div>
          <div className="row wrap gap center">
            {Array.from({ length: n }, (_, q) => (
              <BlochSphere key={q} v={blochVector(shown, n, q)} size={n > 2 ? 150 : 180} label={`q${q}`} compact={n > 2} />
            ))}
          </div>
        </div>
        <div className="panel">
          <div className="eyebrow">The whole register: state vector with {1 << n} amplitudes</div>
          <StateBars state={shown} n={n} showAmplitude={n <= 3} />
        </div>
      </div>

      {focusCol !== null && n <= 3 && !focusHasMeasure && (
        <MatrixMultiply
          title={`Step ${focusCol + 1} as one ${1 << n}×${1 << n} matrix acting on the whole state vector`}
          matrix={columnMatrix(n, circuit.grid[focusCol])}
          input={run.states[focusCol]}
          output={run.states[focusCol + 1]}
          rowLabels={Array.from({ length: 1 << n }, (_, i) => `→ ${ket(i, n)}`)}
        />
      )}
      {focusHasMeasure && (
        <div className="hint">
          Measurement is not a matrix multiplication — it is a random jump: the state collapses to agree with the
          result, and the remaining amplitudes are rescaled.
        </div>
      )}

      <div className="panel readout">
        <div className="row gap wrap">
          <div className="eyebrow">Read the outcome — measure every qubit at the end</div>
          {[1, 100, 1000].map((s) => (
            <button
              key={s}
              className="btn sm"
              disabled={shots.running}
              onClick={() => shots.run(() => {
                const counts = sampleCircuit(circuit, 1);
                return counts.findIndex((c) => c > 0);
              }, s, s === 1 ? 200 : 1400)}
            >
              Run {s} shot{s > 1 ? 's' : ''}
            </button>
          ))}
        </div>
        <p className="muted small">
          A real quantum computer never shows you the amplitudes above — only these random bit-strings. Run many
          shots and the counts reveal the probabilities.
        </p>
        {shots.counts.some((c) => c > 0) && (
          <Histogram counts={shots.counts} n={n} expected={hasMid ? undefined : probabilities(finalState)} hideZero={n > 3} />
        )}
      </div>
    </div>
  );
}

interface RowProps {
  q: number;
  n: number;
  grid: Cell[][];
  step: number;
  animCol: number | null;
  outcomes: (0 | 1 | null)[][];
  onCell: (k: number, q: number) => void;
  p1: number;
}

function Row({ q, grid, step, animCol, outcomes, onCell, p1 }: RowProps) {
  return (
    <>
      <div className="wire-label mono" style={{ gridRow: q + 1, gridColumn: 1 }}>
        q{q} <span className="muted">|0⟩</span>
      </div>
      {grid.map((col, k) => {
        const c = col[q];
        const hasControl = col.includes('C');
        const done = k < step && animCol === null ? true : animCol !== null && k < animCol;
        const active = animCol === k;
        const out = outcomes[k]?.[q];
        return (
          <button
            key={k}
            className={`slot ${done ? 'done' : ''} ${active ? 'active' : ''}`}
            style={{ gridRow: q + 1, gridColumn: k + 2 }}
            onClick={() => onCell(k, q)}
            aria-label={`step ${k + 1}, qubit ${q}`}
          >
            <span className="wire" />
            {c === 'C' && <span className="ctrl" />}
            {c === 'M' && (
              <span className="g g-m">
                M{done && out !== null && out !== undefined ? <sub>{out}</sub> : null}
              </span>
            )}
            {isGate(c) &&
              (c === 'X' && hasControl ? (
                <span className="target">⊕</span>
              ) : (
                <span className="g" style={{ ['--gc' as string]: GATES[c].color }}>
                  {c}
                </span>
              ))}
          </button>
        );
      })}
      <div className="wire-end mono" style={{ gridRow: q + 1, gridColumn: STEPS + 2 }} title="Probability this qubit reads 1">
        P(1)={Math.round(p1 * 100)}%
      </div>
    </>
  );
}

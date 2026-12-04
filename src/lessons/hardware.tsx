import { useMemo, useState } from 'react';
import { BlochSphere } from '../components/BlochSphere';
import { QuizQuestion } from '../components/Quiz';
import { useFrame } from '../hooks';
import { Vec3 } from '../quantum/simulator';
import { Callout, M, Section, Slider } from './common';

/* ================================================================== */
/* Lesson 9 — Noise, T1 & T2, real hardware                            */
/* ================================================================== */

function DecoherenceDemo() {
  const [init, setInit] = useState<'one' | 'plus'>('plus');
  const [T1, setT1] = useState(100);
  const [T2, setT2] = useState(60);
  const [precess, setPrecess] = useState(true);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const tMax = 4 * Math.max(T1, T2);

  useFrame(playing, (dt) =>
    setTime((t) => {
      const nt = t + (dt * tMax) / 7;
      if (nt >= tMax) {
        setPlaying(false);
        return tMax;
      }
      return nt;
    }),
  );

  const vecAt = (t: number): Vec3 => {
    const z0 = init === 'one' ? -1 : 0;
    const r0 = init === 'one' ? 0 : 1;
    const z = 1 - (1 - z0) * Math.exp(-t / T1);
    const r = r0 * Math.exp(-t / T2);
    const phi = precess ? (t / 25) * 2 * Math.PI * 0.5 : 0;
    return { x: r * Math.cos(phi), y: r * Math.sin(phi), z };
  };
  const v = vecAt(time);
  const trail = useMemo(() => Array.from({ length: 80 }, (_, i) => vecAt((time * i) / 79)), [time, T1, T2, init, precess]); // eslint-disable-line react-hooks/exhaustive-deps

  // chart
  const W = 380;
  const H = 170;
  const pad = 26;
  const X = (t: number) => pad + (t / tMax) * (W - pad - 8);
  const Y = (y: number) => H - pad - y * (H - pad - 10);
  const curve = (f: (t: number) => number) =>
    Array.from({ length: 120 }, (_, i) => {
      const t = (i / 119) * tMax;
      return `${X(t).toFixed(1)},${Y(f(t)).toFixed(1)}`;
    }).join(' ');
  const p1 = (t: number) => (1 - vecAt(t).z) / 2;
  const coh = (t: number) => {
    const w = vecAt(t);
    return Math.hypot(w.x, w.y);
  };

  return (
    <div className="demo card">
      <div className="row gap wrap">
        <span className="eyebrow">Start in</span>
        <button className={`btn sm mono ${init === 'one' ? '' : 'ghost'}`} onClick={() => { setInit('one'); setTime(0); }}>
          |1⟩ (shows T1)
        </button>
        <button className={`btn sm mono ${init === 'plus' ? '' : 'ghost'}`} onClick={() => { setInit('plus'); setTime(0); }}>
          |+⟩ (shows T2)
        </button>
        <label className="check">
          <input type="checkbox" checked={precess} onChange={(e) => setPrecess(e.target.checked)} /> precession
        </label>
      </div>
      <div className="demo-grid">
        <div>
          <Slider label="T1 (µs)" value={T1} min={20} max={200} onChange={(v) => { setT1(v); setT2((t2) => Math.min(t2, 2 * v)); }} />
          <Slider label="T2 (µs)" value={T2} min={5} max={2 * T1} onChange={setT2} />
          <Slider label="time (µs)" value={Math.round(time)} min={0} max={Math.round(tMax)} onChange={(v) => { setPlaying(false); setTime(v); }} />
          <div className="row gap" style={{ margin: '8px 0 12px' }}>
            <button className="btn sm" onClick={() => { if (time >= tMax) setTime(0); setPlaying(!playing); }}>
              {playing ? '❚❚ Pause' : '▶ Let it decay'}
            </button>
            <button className="btn ghost sm" onClick={() => { setPlaying(false); setTime(0); }}>
              Reset
            </button>
          </div>
          <div className="chart-wrap">
            <svg viewBox={`0 0 ${W} ${H}`} className="chart">
              <line x1={pad} y1={Y(0)} x2={W - 8} y2={Y(0)} className="axis" />
              <line x1={pad} y1={Y(0)} x2={pad} y2={Y(1)} className="axis" />
              <text x={pad - 4} y={Y(1) + 4} textAnchor="end" className="tick">1</text>
              <text x={pad - 4} y={Y(0) + 4} textAnchor="end" className="tick">0</text>
              <text x={W - 8} y={H - 6} textAnchor="end" className="tick">time →</text>
              <polyline points={curve(p1)} className="line lime" />
              <polyline points={curve(coh)} className="line blue" />
              <line x1={X(time)} x2={X(time)} y1={Y(0)} y2={Y(1)} className="playline" />
              <line x1={X(T1)} x2={X(T1)} y1={Y(0)} y2={Y(1)} className="mark" />
              <text x={X(T1) + 3} y={Y(1) + 10} className="tick">T1</text>
              <line x1={X(T2)} x2={X(T2)} y1={Y(0)} y2={Y(1)} className="mark" />
              <text x={X(T2) + 3} y={Y(1) + 22} className="tick">T2</text>
            </svg>
            <div className="legend small">
              <span className="c-lime">━ P(1): energy left (T1)</span> <span className="c-blue">━ coherence: phase left (T2)</span>
            </div>
          </div>
        </div>
        <BlochSphere v={v} trail={trail} size={270} color={init === 'one' ? 'var(--red)' : 'var(--blue)'} />
      </div>
    </div>
  );
}

export function NoiseLesson() {
  return (
    <>
      <Section title="Qubits forget" kicker="Why hardware is hard">
        <p>
          Real qubits are tiny physical systems (a superconducting circuit, a trapped ion, an atom…). The environment
          constantly nudges them, so a quantum state slowly <b>decoheres</b> into ordinary classical randomness. Two
          numbers describe how fast:
        </p>
        <div className="mini-cards">
          <div className="mini card accent-red">
            <b>T1 — energy relaxation</b>
            <span>
              How long a qubit holds its <b>energy</b>. An excited <M>|1⟩</M> decays toward <M>|0⟩</M>. On the sphere: the
              arrow falls to the north pole.
            </span>
          </div>
          <div className="mini card accent-blue">
            <b>T2 — dephasing</b>
            <span>
              How long a qubit keeps its <b>phase</b>. Superpositions lose their phase relationship. On the sphere: the
              arrow shrinks toward the vertical axis. Always <M>T2 ≤ 2·T1</M>.
            </span>
          </div>
        </div>
        <DecoherenceDemo />
        <Callout tone="lime" title="Rule of thumb">
          Your whole circuit has to finish well within T2. Gate time ÷ coherence time tells you roughly how many
          operations you get before the noise wins.
        </Callout>
      </Section>

      <Section title="Reducing noise in results" kicker="Practical toolkit">
        <div className="mini-cards">
          <div className="mini card accent-lime">
            <b>Shorter circuits</b>
            <span>Fewer gates — especially two-qubit gates, which are ~10× noisier — means less time to decohere.</span>
          </div>
          <div className="mini card accent-blue">
            <b>Better qubit choice</b>
            <span>Use calibration data: map your circuit onto the qubits and couplers with the best T1/T2 and gate fidelity.</span>
          </div>
          <div className="mini card accent-purple">
            <b>Error mitigation</b>
            <span>
              Post-process instead of correcting: readout-error correction, zero-noise extrapolation (run at amplified
              noise and extrapolate back to zero), dynamical decoupling.
            </span>
          </div>
        </div>
      </Section>

      <Section title="Comparing hardware types" kicker="Know their hardware">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Platform</th>
                <th>Gate speed</th>
                <th>Connectivity</th>
                <th>Coherence</th>
                <th>Scaling challenge</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>Superconducting</b></td>
                <td>Very fast (tens of ns)</td>
                <td>Nearest-neighbour on a chip</td>
                <td>~100 µs – ms</td>
                <td>Wiring &amp; cooling to ~10 mK, fabrication variation</td>
              </tr>
              <tr>
                <td><b>Trapped ions</b></td>
                <td>Slower (µs)</td>
                <td>All-to-all within a trap</td>
                <td>Seconds or more</td>
                <td>Gates slow down as chains grow; shuttling ions</td>
              </tr>
              <tr>
                <td><b>Neutral atoms</b></td>
                <td>Slower (µs)</td>
                <td>Reconfigurable — atoms can be moved</td>
                <td>Seconds (ground states)</td>
                <td>Atom loss, slower cycle times</td>
              </tr>
              <tr>
                <td><b>Photonic</b></td>
                <td>Speed-of-light</td>
                <td>Defined by optical network</td>
                <td>Photons barely decohere</td>
                <td>Photon loss, probabilistic two-qubit gates</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="muted small">Typical orders of magnitude — check a company's latest papers before an interview.</p>
      </Section>
    </>
  );
}

export const quizNoise: QuizQuestion[] = [
  {
    q: 'What does T1 measure?',
    options: ['How long a qubit keeps its phase', 'How long a qubit keeps its energy before |1⟩ relaxes to |0⟩', 'The time of one gate', 'The temperature of the fridge'],
    answer: 1,
    explain: 'T1 is energy relaxation time. T2 is the dephasing (phase-memory) time.',
  },
  {
    q: 'Which is always true?',
    options: ['T2 ≤ 2·T1', 'T1 = T2', 'T2 > 10·T1', 'T1 ≤ T2 / 4'],
    answer: 0,
    explain: 'Energy relaxation also destroys phase, so phase can never last longer than 2·T1.',
  },
  {
    q: 'Which is NOT a way to reduce noise in results?',
    options: ['Use fewer two-qubit gates', 'Pick the best-calibrated qubits', 'Zero-noise extrapolation', 'Make the circuit as deep as possible'],
    answer: 3,
    explain: 'Deeper circuits take longer and add more noise. Shorter is better.',
  },
];

/* ================================================================== */
/* Lesson 10 — Error correction                                        */
/* ================================================================== */

interface Trial {
  logical: 0 | 1;
  received: (0 | 1)[];
  flipped: boolean[];
  s: [number, number];
  fix: number;
  decoded: 0 | 1;
}

function sendOnce(logical: 0 | 1, p: number): Trial {
  const flipped = [0, 1, 2].map(() => Math.random() < p);
  const received = flipped.map((f) => (f ? 1 - logical : logical) as 0 | 1);
  const s: [number, number] = [received[0] ^ received[1], received[1] ^ received[2]];
  const fix = s[0] && !s[1] ? 0 : s[0] && s[1] ? 1 : !s[0] && s[1] ? 2 : -1;
  const corrected = received.slice();
  if (fix >= 0) corrected[fix] = (1 - corrected[fix]) as 0 | 1;
  return { logical, received, flipped, s, fix, decoded: corrected[0] };
}

function RepetitionCode() {
  const [logical, setLogical] = useState<0 | 1>(0);
  const [p, setP] = useState(0.1);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [stats, setStats] = useState<{ n: number; raw: number; coded: number } | null>(null);

  const runMany = () => {
    let raw = 0;
    let coded = 0;
    const n = 10000;
    for (let i = 0; i < n; i++) {
      if (Math.random() < p) raw++;
      if (sendOnce(logical, p).decoded !== logical) coded++;
    }
    setStats({ n, raw, coded });
  };

  const W = 360;
  const H = 180;
  const pad = 30;
  const X = (x: number) => pad + (x / 0.5) * (W - pad - 10);
  const Y = (y: number) => H - pad - (y / 0.5) * (H - pad - 10);
  const pts = (f: (x: number) => number) =>
    Array.from({ length: 60 }, (_, i) => {
      const x = (i / 59) * 0.5;
      return `${X(x).toFixed(1)},${Y(f(x)).toFixed(1)}`;
    }).join(' ');
  const logicalErr = (x: number) => 3 * x * x - 2 * x * x * x;

  return (
    <div className="demo card">
      <div className="row gap wrap">
        <span className="eyebrow">Logical bit</span>
        {[0, 1].map((b) => (
          <button key={b} className={`btn sm ${logical === b ? '' : 'ghost'}`} onClick={() => { setLogical(b as 0 | 1); setTrial(null); setStats(null); }}>
            {b}
          </button>
        ))}
      </div>
      <Slider label="Flip chance p" value={p} min={0} max={0.5} step={0.01} onChange={(v) => { setP(v); setStats(null); }} />
      <div className="ec-pipeline">
        <div className="ec-stage">
          <div className="eyebrow">1 · Encode</div>
          <div className="bits mono">
            {[0, 1, 2].map((i) => (
              <span key={i} className="pbit">{logical}</span>
            ))}
          </div>
        </div>
        <div className="ec-arrow">→ noise →</div>
        <div className="ec-stage">
          <div className="eyebrow">2 · Received</div>
          <div className="bits mono">
            {trial
              ? trial.received.map((b, i) => (
                  <span key={i} className={`pbit ${trial.flipped[i] ? 'flipped' : ''}`}>{b}</span>
                ))
              : [0, 1, 2].map((i) => <span key={i} className="pbit ghost">?</span>)}
          </div>
        </div>
        <div className="ec-arrow">→</div>
        <div className="ec-stage">
          <div className="eyebrow">3 · Syndrome</div>
          <div className="mono small">
            {trial ? (
              <>
                q0⊕q1 = {trial.s[0]}, q1⊕q2 = {trial.s[1]}
                <br />
                {trial.fix >= 0 ? `→ flip q${trial.fix}` : '→ no error seen'}
              </>
            ) : (
              '—'
            )}
          </div>
        </div>
        <div className="ec-arrow">→</div>
        <div className="ec-stage">
          <div className="eyebrow">4 · Decoded</div>
          {trial ? (
            <div className={`outcome ${trial.decoded === logical ? 'ok' : 'bad'}`}>
              {trial.decoded} {trial.decoded === logical ? '✓ saved' : '✗ too many flips'}
            </div>
          ) : (
            '—'
          )}
        </div>
      </div>
      <div className="row gap wrap">
        <button className="btn" onClick={() => setTrial(sendOnce(logical, p))}>
          Send once
        </button>
        <button className="btn ghost" onClick={runMany}>
          Send 10,000 times
        </button>
        {stats && (
          <span className="small">
            Unprotected bit wrong: <b className="c-red">{((stats.raw / stats.n) * 100).toFixed(2)}%</b> · With 3-qubit
            code: <b className="c-lime">{((stats.coded / stats.n) * 100).toFixed(2)}%</b>
          </span>
        )}
      </div>
      <div className="chart-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="chart">
          <line x1={pad} y1={Y(0)} x2={W - 10} y2={Y(0)} className="axis" />
          <line x1={pad} y1={Y(0)} x2={pad} y2={Y(0.5)} className="axis" />
          <text x={W - 10} y={H - 8} textAnchor="end" className="tick">physical error p →</text>
          <text x={pad - 4} y={Y(0.5) + 4} textAnchor="end" className="tick">50%</text>
          <polyline points={pts((x) => x)} className="line red" strokeDasharray="5 4" />
          <polyline points={pts(logicalErr)} className="line lime" />
          <circle cx={X(p)} cy={Y(p)} r={4} className="dot red" />
          <circle cx={X(p)} cy={Y(logicalErr(p))} r={4} className="dot lime" />
        </svg>
        <div className="legend small">
          <span className="c-red">━ one bare qubit: p</span> <span className="c-lime">━ encoded: 3p² − 2p³</span>
        </div>
      </div>
    </div>
  );
}

export function ErrorCorrectionLesson() {
  return (
    <>
      <Section title="Many noisy qubits → one stable qubit" kicker="Why we need it">
        <p>
          Even the best qubits today make an error roughly once every thousand operations. Useful algorithms need
          billions of operations. Better hardware alone will not close that gap — we need <b>quantum error correction
          (QEC)</b>: spread one <b>logical qubit</b> across many <b>physical qubits</b>, so that small errors can be
          detected and undone.
        </p>
        <p>
          The simplest idea is the <b>repetition code</b>: store a bit three times and take a majority vote. If at most
          one copy flips, you still recover the right answer.
        </p>
        <RepetitionCode />
        <Callout tone="purple" title="Below threshold">
          The code only helps when <M>p</M> is small enough (here, below 50%). Real codes like the{' '}
          <b>surface code</b> have a threshold around 1%: below it, adding more physical qubits makes the logical
          qubit <i>exponentially</i> better.
        </Callout>
      </Section>
      <Section title="Why the quantum version is trickier">
        <ul>
          <li>
            <b>You can't copy a qubit</b> (the no-cloning theorem). Instead of copies, the encoding uses entanglement:{' '}
            <M>α|0⟩ + β|1⟩ → α|000⟩ + β|111⟩</M>.
          </li>
          <li>
            <b>You can't look at the data</b> without collapsing it. QEC measures only <b>parities</b> (“do q0 and q1
            agree?”) using extra helper qubits — the <b>syndrome</b> — which reveals the error but not the data.
          </li>
          <li>
            <b>There are phase errors too.</b> A Z error flips a sign rather than a bit. Real codes (Shor code, surface
            code) catch both bit flips and phase flips.
          </li>
        </ul>
      </Section>
    </>
  );
}

export const quizErrorCorrection: QuizQuestion[] = [
  {
    q: 'In a 3-bit repetition code, how many flips can be corrected?',
    options: ['0', '1', '2', '3'],
    answer: 1,
    explain: 'Majority vote survives one flip. Two flips fool the vote.',
  },
  {
    q: 'How does quantum error correction find errors without destroying the state?',
    options: ['It measures every data qubit', 'It measures parities (syndromes) via helper qubits, not the data itself', 'It copies the qubit first', 'It does not — errors are just ignored'],
    answer: 1,
    explain: 'Syndrome measurements reveal which error happened but carry no information about α and β.',
  },
  {
    q: 'What is a “logical qubit”?',
    options: ['A qubit made of logic gates', 'One error-protected qubit encoded across many physical qubits', 'A classical bit', 'The first qubit in a circuit'],
    answer: 1,
    explain: 'Many noisy physical qubits work together to act as one stable logical qubit.',
  },
];

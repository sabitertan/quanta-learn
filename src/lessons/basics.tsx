import { useState } from 'react';
import { BlochSphere } from '../components/BlochSphere';
import { CircuitBuilder } from '../components/CircuitBuilder';
import { Histogram, useShotRunner } from '../components/Histogram';
import { QuizQuestion } from '../components/Quiz';
import { SingleQubitLab } from '../components/SingleQubitLab';
import { StateBars } from '../components/StateBars';
import { useFrame } from '../hooks';
import { fmtReal } from '../quantum/complex';
import { blochVector, probabilities, stateFromAngles } from '../quantum/simulator';
import { Callout, M, Section, Slider } from './common';

/* ================================================================== */
/* Lesson 1 — Bits vs qubits                                           */
/* ================================================================== */

export function BitsVsQubits() {
  const [bit, setBit] = useState<0 | 1>(0);
  const [theta, setTheta] = useState(90);
  const [collapsed, setCollapsed] = useState<0 | 1 | null>(null);
  const shots = useShotRunner(1);

  const th = collapsed === null ? (theta * Math.PI) / 180 : collapsed ? Math.PI : 0;
  const state = stateFromAngles(th, 0);
  const a = Math.cos(th / 2);
  const b = Math.sin(th / 2);

  const measure = () => {
    const outcome = Math.random() < b * b ? 1 : 0;
    setCollapsed(outcome);
  };

  return (
    <>
      <Section title="A classical bit is a switch" kicker="Start here">
        <p>
          Every normal computer stores information in <b>bits</b>. A bit is always exactly one of two things:{' '}
          <M>0</M> or <M>1</M>. Click the switch — there is no in-between.
        </p>
        <div className="bit-demo">
          <button className={`bit-switch b${bit}`} onClick={() => setBit(bit ? 0 : 1)} aria-label="Toggle bit">
            <span className="knob">{bit}</span>
          </button>
          <span className="muted">
            The bit is <b>{bit}</b>. If you look at it, you see {bit}. Always.
          </span>
        </div>
      </Section>

      <Section title="A qubit carries two amplitudes" kicker="The big idea">
        <p>
          A <b>qubit</b> (quantum bit) can be in a <b>superposition</b>: a blend of <M>|0⟩</M> and <M>|1⟩</M> at the
          same time. We write it as
        </p>
        <div className="formula">
          |ψ⟩ = <span className="c-blue">α</span>|0⟩ + <span className="c-lime">β</span>|1⟩
        </div>
        <p>
          <M>α</M> and <M>β</M> are called <b>amplitudes</b>. They are not probabilities themselves — you{' '}
          <i>square</i> them to get probabilities: <M>P(0) = |α|²</M>, <M>P(1) = |β|²</M>. Because something has to
          happen, they always add up to 1.
        </p>
        <div className="demo card">
          <div className="demo-grid">
            <div>
              <Slider
                label="Blend"
                value={theta}
                min={0}
                max={180}
                onChange={(v) => {
                  setTheta(v);
                  setCollapsed(null);
                }}
                unit="°"
              />
              <div className="formula small">
                |ψ⟩ = <span className="c-blue">{fmtReal(a)}</span>|0⟩ + <span className="c-lime">{fmtReal(b)}</span>|1⟩
              </div>
              <div className="prob-pair">
                <div>
                  P(0) = |α|² = <b>{(a * a * 100).toFixed(0)}%</b>
                </div>
                <div>
                  P(1) = |β|² = <b>{(b * b * 100).toFixed(0)}%</b>
                </div>
              </div>
              <StateBars state={state} n={1} />
              <div className="row gap wrap" style={{ marginTop: 12 }}>
                <button className="btn" onClick={measure} disabled={collapsed !== null}>
                  👁 Look at it (measure)
                </button>
                {collapsed !== null && (
                  <>
                    <span className={`outcome o${collapsed}`}>
                      You saw <b>{collapsed}</b>. The superposition is gone — it is now |{collapsed}⟩.
                    </span>
                    <button className="btn ghost sm" onClick={() => setCollapsed(null)}>
                      Prepare a fresh qubit
                    </button>
                  </>
                )}
              </div>
            </div>
            <BlochSphere v={blochVector(state, 1, 0)} size={220} compact />
          </div>
        </div>
        <Callout tone="lime" title="Measurement changes the qubit">
          Looking at a qubit forces it to pick <M>0</M> or <M>1</M> at random (weighted by the probabilities). After
          that, it <b>stays</b> what you saw. This is called <b>collapse</b>. You only ever get one classical bit out.
        </Callout>
      </Section>

      <Section title="So where do the probabilities show up?">
        <p>
          One measurement gives one random bit, so to “see” a superposition you prepare the same qubit many times and
          measure each copy. Each copy is called a <b>shot</b>.
        </p>
        <div className="demo card">
          <div className="row gap wrap">
            <button className="btn" onClick={() => shots.run(probabilities(stateFromAngles((theta * Math.PI) / 180, 0)), 500, 4000)} disabled={shots.running}>
              Run 500 shots at {theta}°
            </button>
            <span className="muted small">Change the blend slider above and run again.</span>
          </div>
          {shots.counts.some((c) => c > 0) && (
            <Histogram counts={shots.counts} n={1} expected={probabilities(stateFromAngles((theta * Math.PI) / 180, 0))} />
          )}
        </div>
      </Section>
    </>
  );
}

export const quizBits: QuizQuestion[] = [
  {
    q: 'A qubit is in the state 0.6|0⟩ + 0.8|1⟩. What is the probability of measuring 1?',
    options: ['0.8 (80%)', '0.64 (64%)', '0.36 (36%)', '50% — superposition is always 50/50'],
    answer: 1,
    explain: 'Probability is the amplitude squared: 0.8² = 0.64. (And 0.6² + 0.8² = 0.36 + 0.64 = 1.)',
  },
  {
    q: 'You measure a qubit in superposition and get 1. You measure it again straight away. What do you get?',
    options: ['A new random result', 'Always 1', 'Always 0', 'Nothing — it is destroyed'],
    answer: 1,
    explain: 'Measurement collapses the qubit to |1⟩, so measuring again gives 1 every time.',
  },
  {
    q: 'Why do we run a quantum program many times (many “shots”)?',
    options: [
      'To warm up the hardware',
      'Each run gives one random outcome; many runs reveal the probabilities',
      'To make the qubits more entangled',
      'It is only needed for classical computers',
    ],
    answer: 1,
    explain: 'One shot = one random bit-string. Counting many shots estimates the probability distribution.',
  },
];

/* ================================================================== */
/* Lesson 2 — The Bloch sphere                                         */
/* ================================================================== */

const PRESET_STATES: { label: string; theta: number; phi: number }[] = [
  { label: '|0⟩', theta: 0, phi: 0 },
  { label: '|1⟩', theta: 180, phi: 0 },
  { label: '|+⟩', theta: 90, phi: 0 },
  { label: '|−⟩', theta: 90, phi: 180 },
  { label: '|+i⟩', theta: 90, phi: 90 },
  { label: '|−i⟩', theta: 90, phi: 270 },
];

export function BlochLesson() {
  const [theta, setTheta] = useState(60);
  const [phi, setPhi] = useState(30);
  const [spin, setSpin] = useState(false);
  useFrame(spin, (dt) => setPhi((p) => (p + dt * 90) % 360));

  const state = stateFromAngles((theta * Math.PI) / 180, (phi * Math.PI) / 180);
  const v = blochVector(state, 1, 0);

  return (
    <>
      <Section title="Every qubit state is a point on a sphere" kicker="Picture it">
        <p>
          Amplitudes are <b>complex numbers</b>: they have a size <i>and</i> a direction (a <b>phase</b>). That sounds
          scary, but for a single qubit everything fits on a globe called the <b>Bloch sphere</b>:
        </p>
        <ul>
          <li>
            <b>North pole</b> = <M>|0⟩</M>, <b>south pole</b> = <M>|1⟩</M>.
          </li>
          <li>
            <b>Latitude (θ)</b> sets the probabilities: the closer to a pole, the likelier that outcome.
          </li>
          <li>
            <b>Longitude (φ)</b> is the phase: it does not change probabilities, but it matters when states{' '}
            <i>interfere</i> (next lesson).
          </li>
        </ul>
        <div className="formula small">
          |ψ⟩ = cos(θ/2)|0⟩ + e<sup>iφ</sup>·sin(θ/2)|1⟩
        </div>
        <div className="demo card">
          <div className="demo-grid">
            <div>
              <Slider label="θ latitude" value={theta} min={0} max={180} onChange={setTheta} unit="°" />
              <Slider label="φ longitude" value={Math.round(phi)} min={0} max={359} onChange={(p) => { setSpin(false); setPhi(p); }} unit="°" />
              <div className="row gap wrap" style={{ margin: '10px 0' }}>
                {PRESET_STATES.map((p) => (
                  <button
                    key={p.label}
                    className="btn ghost sm mono"
                    onClick={() => {
                      setSpin(false);
                      setTheta(p.theta);
                      setPhi(p.phi);
                    }}
                  >
                    {p.label}
                  </button>
                ))}
                <button className={`btn sm ${spin ? '' : 'ghost'}`} onClick={() => setSpin(!spin)}>
                  {spin ? '■ Stop' : '⟳ Spin the phase'}
                </button>
              </div>
              <StateBars state={state} n={1} />
              <div className="muted small">
                Bloch vector: x={v.x.toFixed(2)}, y={v.y.toFixed(2)}, z={v.z.toFixed(2)}
              </div>
            </div>
            <BlochSphere v={v} size={280} />
          </div>
        </div>
        <Callout tone="purple" title="Try this">
          Press <b>Spin the phase</b>. The arrow circles the sphere and the bar colours change, but the{' '}
          <b>percentages stay fixed</b>. Phase is invisible to a single measurement — yet it is what makes quantum
          algorithms work.
        </Callout>
      </Section>
      <Section title="The six famous states">
        <div className="mini-cards">
          <div className="mini card accent-blue">
            <b className="mono">|0⟩, |1⟩</b>
            <span>The poles. Same as classical 0 and 1.</span>
          </div>
          <div className="mini card accent-lime">
            <b className="mono">|+⟩, |−⟩</b>
            <span>Equator, front/back. Both 50/50 — they differ only by the sign of |1⟩.</span>
          </div>
          <div className="mini card accent-purple">
            <b className="mono">|+i⟩, |−i⟩</b>
            <span>Equator, left/right. Also 50/50, with phase ±i.</span>
          </div>
        </div>
      </Section>
    </>
  );
}

export const quizBloch: QuizQuestion[] = [
  {
    q: 'Where is |1⟩ on the Bloch sphere?',
    options: ['North pole', 'South pole', 'On the equator', 'At the centre'],
    answer: 1,
    explain: '|0⟩ is the north pole and |1⟩ is the south pole.',
  },
  {
    q: 'Both |+⟩ and |−⟩ give 50% / 50%. What is different about them?',
    options: ['Nothing, they are identical', 'Their phase (the sign of the |1⟩ amplitude)', 'Their number of qubits', 'One of them is classical'],
    answer: 1,
    explain: '|+⟩ = (|0⟩+|1⟩)/√2 and |−⟩ = (|0⟩−|1⟩)/√2 — same probabilities, opposite phase.',
  },
  {
    q: 'Rotating the arrow around the vertical (Z) axis changes…',
    options: ['P(0) and P(1)', 'Only the phase', 'The number of qubits', 'Nothing at all'],
    answer: 1,
    explain: 'Latitude fixes the probabilities; spinning around Z only changes longitude, i.e. phase.',
  },
];

/* ================================================================== */
/* Lesson 3 — Superposition, measurement & interference                */
/* ================================================================== */

function InterferenceTree() {
  const W = 520;
  const H = 230;
  const nodes = {
    start: { x: 40, y: 115, label: '|0⟩' },
    m0: { x: 230, y: 55, label: '|0⟩' },
    m1: { x: 230, y: 175, label: '|1⟩' },
    e0: { x: 440, y: 55, label: '|0⟩' },
    e1: { x: 440, y: 175, label: '|1⟩' },
  };
  const edges: [keyof typeof nodes, keyof typeof nodes, string, boolean][] = [
    ['start', 'm0', '+1/√2', true],
    ['start', 'm1', '+1/√2', true],
    ['m0', 'e0', '+1/√2', true],
    ['m0', 'e1', '+1/√2', true],
    ['m1', 'e0', '+1/√2', true],
    ['m1', 'e1', '−1/√2', false],
  ];
  return (
    <div className="tree-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="tree">
        <text x={135} y={18} className="tree-h">first H</text>
        <text x={335} y={18} className="tree-h">second H</text>
        {edges.map(([a, b, lbl, pos], i) => {
          const A = nodes[a];
          const B = nodes[b];
          const mx = (A.x + B.x) / 2;
          const my = (A.y + B.y) / 2;
          return (
            <g key={i}>
              <line x1={A.x + 22} y1={A.y} x2={B.x - 22} y2={B.y} className={`tree-edge ${pos ? 'pos' : 'neg'} flow`} />
              <text x={mx} y={my - 6} className={`tree-amp ${pos ? 'pos' : 'neg'}`} textAnchor="middle">
                {lbl}
              </text>
            </g>
          );
        })}
        {Object.values(nodes).map((nd, i) => (
          <g key={i}>
            <circle cx={nd.x} cy={nd.y} r={20} className="tree-node" />
            <text x={nd.x} y={nd.y + 5} textAnchor="middle" className="tree-label">
              {nd.label}
            </text>
          </g>
        ))}
        <text x={472} y={60} className="tree-sum pos">½ + ½ = 1</text>
        <text x={472} y={180} className="tree-sum neg">½ − ½ = 0</text>
      </svg>
    </div>
  );
}

export function SuperpositionLesson() {
  return (
    <>
      <Section title="The Hadamard gate makes a superposition" kicker="Your first gate">
        <p>
          A <b>gate</b> is an operation on qubits. The most famous one is the <b>Hadamard (H)</b> gate. Starting from{' '}
          <M>|0⟩</M>, it creates the perfectly balanced state <M>|+⟩ = (|0⟩ + |1⟩)/√2</M>. Watch the arrow swing from
          the north pole to the equator.
        </p>
        <SingleQubitLab gates={['H', 'X']} />
        <Callout tone="blue" title="Things to try">
          <ol>
            <li>
              Press <b>H</b>, then <b>Prepare &amp; measure ×1000</b> — roughly 500 zeros and 500 ones.
            </li>
            <li>
              Press <b>Measure once</b> — the arrow snaps to a pole. Superposition gone.
            </li>
            <li>
              Reset, then press <b>H twice</b>. Where did the superposition go? 👇
            </li>
          </ol>
        </Callout>
      </Section>

      <Section title="Interference: amplitudes can cancel" kicker="Why quantum is different">
        <p>
          Two H gates in a row bring you <b>back to |0⟩ with 100% certainty</b>. A coin flipped twice is still random,
          so how? Follow every path through the two gates. Amplitudes along a path multiply; paths that end in the same
          place <b>add up</b> — and because amplitudes can be negative, they can cancel:
        </p>
        <InterferenceTree />
        <p>
          Paths into <M>|0⟩</M> add (<b>constructive</b> interference); paths into <M>|1⟩</M> cancel (
          <b>destructive</b> interference). Every quantum algorithm is a choreography of interference: make wrong
          answers cancel and right answers reinforce.
        </p>
        <p>
          Now step through <b>H → Z → H</b>. The Z gate flips the sign of the <M>|1⟩</M> path, which swaps which
          outcome cancels — the result is always <M>1</M>:
        </p>
        <CircuitBuilder preset="interference" maxQubits={1} showPresets={false} />
      </Section>
    </>
  );
}

export const quizSuperposition: QuizQuestion[] = [
  {
    q: 'You apply H to |0⟩ and measure. What do you expect over 1000 shots?',
    options: ['1000 zeros', 'About 500 zeros and 500 ones', '1000 ones', 'About 707 zeros'],
    answer: 1,
    explain: 'H|0⟩ = (|0⟩+|1⟩)/√2, so each outcome has probability (1/√2)² = ½.',
  },
  {
    q: 'You apply H, then H again, to |0⟩. What do you measure?',
    options: ['50/50 random', 'Always 0', 'Always 1', 'It depends on the hardware'],
    answer: 1,
    explain: 'The two paths to |1⟩ have opposite signs and cancel; the paths to |0⟩ add up to 1.',
  },
  {
    q: 'What does “destructive interference” mean?',
    options: [
      'The qubit is destroyed by noise',
      'Amplitudes with opposite signs cancel, lowering a probability',
      'Two measurements disagree',
      'The quantum computer overheats',
    ],
    answer: 1,
    explain: 'Amplitudes can be negative (or complex), so contributions from different paths can cancel out.',
  },
];

import { useState } from 'react';
import { CircuitBuilder } from '../components/CircuitBuilder';
import { QuizQuestion } from '../components/Quiz';
import { Callout, M, Section } from './common';

/* ================================================================== */
/* Lesson 6 — Entanglement & the Bell state                            */
/* ================================================================== */

interface Trial {
  q0: 0 | 1;
  q1: 0 | 1;
  kind: 'bell' | 'product';
}

function CorrelationDemo() {
  const [trials, setTrials] = useState<Trial[]>([]);
  const bit = (): 0 | 1 => (Math.random() < 0.5 ? 0 : 1);
  const add = (kind: Trial['kind'], count = 1) => {
    const fresh: Trial[] = Array.from({ length: count }, () => {
      const q0 = bit();
      return { kind, q0, q1: kind === 'bell' ? q0 : bit() };
    });
    setTrials((t) => [...fresh.reverse(), ...t].slice(0, 400));
  };
  const stats = (kind: Trial['kind']) => {
    const ts = trials.filter((t) => t.kind === kind);
    const same = ts.filter((t) => t.q0 === t.q1).length;
    return { n: ts.length, pct: ts.length ? Math.round((same / ts.length) * 100) : 0 };
  };
  const b = stats('bell');
  const p = stats('product');
  return (
    <div className="demo card">
      <div className="row gap wrap">
        <button className="btn" onClick={() => add('bell')}>
          Make a Bell pair &amp; measure both
        </button>
        <button className="btn ghost" onClick={() => add('bell', 50)}>
          ×50
        </button>
        <button className="btn ghost" onClick={() => add('product', 50)}>
          Compare: two separate H coins ×50
        </button>
        <button className="btn ghost sm" onClick={() => setTrials([])}>
          Clear
        </button>
      </div>
      <div className="corr-stats">
        <div className="mini card accent-lime">
          <b>Bell pairs</b>
          <span>
            {b.n} trials · qubits agreed <b className="c-lime">{b.pct}%</b> of the time
          </span>
        </div>
        <div className="mini card accent-red">
          <b>Independent coins</b>
          <span>
            {p.n} trials · agreed <b className="c-red">{p.pct}%</b> of the time
          </span>
        </div>
      </div>
      <div className="trial-strip mono">
        {trials.slice(0, 60).map((t, i) => (
          <span key={trials.length - i} className={`trial ${t.kind} ${t.q0 === t.q1 ? 'same' : 'diff'}`}>
            {t.q0}
            {t.q1}
          </span>
        ))}
      </div>
      <p className="muted small">
        Each result alone is a fair coin flip — but for Bell pairs the two coins <b>always</b> match.
      </p>
    </div>
  );
}

export function EntanglementLesson() {
  return (
    <>
      <Section title="When qubits share one state" kicker="The quantum superpower">
        <p>
          Some multi-qubit states <b>cannot</b> be written as “qubit 0 is this, qubit 1 is that”. The most famous is
          the <b>Bell state</b>:
        </p>
        <div className="formula">|Φ⁺⟩ = (|00⟩ + |11⟩) / √2</div>
        <p>
          Try the tensor-product trick from the last lesson: there are no single-qubit states whose product gives this
          vector (you would need the <M>|01⟩</M> and <M>|10⟩</M> amplitudes to be 0 while <M>|00⟩</M> and{' '}
          <M>|11⟩</M> are not — impossible). The qubits are <b>entangled</b>: they only have a joint description.
        </p>
      </Section>

      <Section title="Build a Bell state: H, then CNOT" kicker="Step through it">
        <p>
          The recipe is two gates. <b>H</b> puts q0 into superposition. <b>CNOT</b> (control ● on q0, target ⊕ on q1)
          flips q1 <i>only in the branch where q0 is 1</i>. Press <b>Step ▶</b> and watch:
        </p>
        <ul>
          <li>After H: amplitudes on |00⟩ and |10⟩. q0's arrow is on the equator; q1 is still |0⟩.</li>
          <li>
            During CNOT: the |10⟩ amplitude flows into |11⟩, and <b>both Bloch arrows shrink into the centre</b>. Neither
            qubit has a state of its own any more — all the information is in the correlation.
          </li>
          <li>Run 1000 shots: only <M>00</M> and <M>11</M> ever appear.</li>
        </ul>
        <CircuitBuilder preset="bell" maxQubits={3} showPresets={false} />
        <Callout tone="purple" title="Try the GHZ state">
          Switch to 3 qubits and add a second CNOT (● on q1, X on q2) in step 3. Now three qubits always agree: 000 or
          111.
        </Callout>
      </Section>

      <Section title="Perfect correlation, random results" kicker="Experiment">
        <CorrelationDemo />
        <Callout tone="red" title="Common misconception">
          Entanglement does <b>not</b> let you send messages faster than light. Each person sees a perfectly random
          bit; the correlation only shows up when they compare notes over a normal channel.
        </Callout>
      </Section>
    </>
  );
}

export const quizEntanglement: QuizQuestion[] = [
  {
    q: 'Which two gates create the Bell state (|00⟩+|11⟩)/√2 from |00⟩?',
    options: ['X then Z', 'H on q0, then CNOT from q0 to q1', 'H on both qubits', 'Two CNOTs'],
    answer: 1,
    explain: 'H makes (|00⟩+|10⟩)/√2, then CNOT flips q1 where q0=1: (|00⟩+|11⟩)/√2.',
  },
  {
    q: 'You measure q0 of a Bell pair and get 1. What will q1 give?',
    options: ['0', '1', 'Random 50/50', 'An error'],
    answer: 1,
    explain: 'The only outcomes are 00 and 11, so q1 must match q0.',
  },
  {
    q: 'Why does each qubit’s Bloch arrow shrink to the centre in a Bell state?',
    options: [
      'The qubits lost energy',
      'Each qubit alone has no definite state — the information lives in the correlation',
      'The simulation has a bug',
      'The CNOT gate measured them',
    ],
    answer: 1,
    explain: 'For a maximally entangled pair, each qubit on its own looks completely random: its Bloch vector has length 0.',
  },
];

/* ================================================================== */
/* Lesson 7 — Circuit lab                                              */
/* ================================================================== */

export function CircuitLesson() {
  return (
    <>
      <Section title="Reading a quantum circuit" kicker="Putting it together">
        <p>A quantum circuit is a score for qubits. Read it like music:</p>
        <ul>
          <li>
            Each <b>horizontal wire</b> is a qubit, starting in <M>|0⟩</M> on the left.
          </li>
          <li>
            Time flows <b>left to right</b>. Each column is one step.
          </li>
          <li>
            <b>Boxes</b> are gates. A <b>●</b> connected to another gate makes it <i>controlled</i>.
          </li>
          <li>
            <b>M</b> is a measurement. At the very end, every qubit is measured to give a bit-string.
          </li>
        </ul>
        <Callout tone="blue" title="How to use the lab">
          Load an example, then press <b>Step ▶</b> repeatedly. For every step you see each qubit's Bloch sphere, the
          full state vector, and the step written as one big matrix. Finish with <b>Run 1000 shots</b> to see what a
          real device would report.
        </Callout>
      </Section>
      <Section title="Circuit lab" kicker="Build anything">
        <CircuitBuilder preset="ghz" />
      </Section>
      <Section title="Challenges">
        <ol className="challenge-list">
          <li>Make a circuit that always outputs <M>11</M>. (Hint: no H needed.)</li>
          <li>
            Make the other Bell state <M>(|01⟩ + |10⟩)/√2</M> — outputs <M>01</M> and <M>10</M> only.
          </li>
          <li>Load “Grover (find |11⟩)” and figure out which column is the oracle.</li>
          <li>Put an M on q0 between the H and the CNOT of a Bell circuit. What happens to the entanglement?</li>
        </ol>
      </Section>
    </>
  );
}

export const quizCircuits: QuizQuestion[] = [
  {
    q: 'In a circuit diagram, which direction does time flow?',
    options: ['Right to left', 'Left to right', 'Top to bottom', 'There is no time order'],
    answer: 1,
    explain: 'Gates are applied left to right; the leftmost gate happens first.',
  },
  {
    q: 'What does a ● connected to an X gate mean?',
    options: ['Measure then flip', 'Flip the target only when the control qubit is 1 (CNOT)', 'Always flip both qubits', 'Delete the qubit'],
    answer: 1,
    explain: 'A control dot makes the gate conditional: CNOT flips the target only in branches where the control is 1.',
  },
  {
    q: 'A circuit puts 3 qubits in a uniform superposition. Over 8000 shots, roughly how many times will you see 101?',
    options: ['0', '1000', '4000', '8000'],
    answer: 1,
    explain: 'There are 8 equally likely outcomes, so each appears about 8000 / 8 = 1000 times.',
  },
];

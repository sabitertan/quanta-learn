import { useEffect, useState } from 'react';
import { go } from '../hooks';
import { Accent, lessonById } from '../lessons';

interface Q {
  type: 'Basics' | 'Coding' | 'Research' | 'You';
  q: string;
  hint: string;
  answer: string;
  lesson?: string;
}

const ACCENT: Record<Q['type'], Accent> = { Basics: 'blue', Coding: 'lime', Research: 'purple', You: 'red' };

const QUESTIONS: Q[] = [
  {
    type: 'Basics',
    q: 'Explain superposition and entanglement simply.',
    hint: 'Use a plain example, no jargon.',
    answer:
      'Superposition: a qubit can hold amplitudes for 0 and 1 at once, like a spinning coin that has not landed; measuring makes it land. Entanglement: two qubits share one state, like two coins that always land the same way even though each landing is random. You can’t describe either coin on its own.',
    lesson: 'entanglement',
  },
  {
    type: 'Basics',
    q: 'What do T1 and T2 mean for a qubit?',
    hint: 'How long a qubit keeps its energy and its phase.',
    answer:
      'T1 is the energy-relaxation time: how long |1⟩ survives before decaying to |0⟩. T2 is the dephasing time: how long a superposition keeps a stable phase. T2 ≤ 2·T1. Together with gate time they bound how deep a circuit can be.',
    lesson: 'noise',
  },
  {
    type: 'Basics',
    q: 'Why is simulating 50 qubits so hard?',
    hint: 'The state grows as 2 to the power of n.',
    answer:
      'An n-qubit state needs 2ⁿ complex amplitudes. At 50 qubits that is ~10¹⁵ numbers — about 16 PB at double precision — and every gate updates all of them. Tricks like tensor networks help for low-entanglement circuits, but general simulation scales exponentially.',
    lesson: 'registers',
  },
  {
    type: 'Coding',
    q: 'Build a Bell state circuit.',
    hint: 'A Hadamard gate, then a CNOT.',
    answer:
      'Start in |00⟩. Apply H to q0 → (|00⟩+|10⟩)/√2. Apply CNOT with q0 as control, q1 as target → (|00⟩+|11⟩)/√2. Measuring gives 00 or 11 with 50% each — never 01 or 10. In Qiskit: qc.h(0); qc.cx(0, 1); qc.measure_all().',
    lesson: 'entanglement',
  },
  {
    type: 'Coding',
    q: "Where does Grover's speed-up come from?",
    hint: 'About square-root fewer steps than a classical search.',
    answer:
      'From amplitude amplification. The oracle flips the sign of the target’s amplitude; diffusion reflects all amplitudes about the mean, growing the target a bit each round. After ~(π/4)√N rounds the target dominates — a quadratic speed-up over N/2 classical checks. Too many rounds overshoot.',
    lesson: 'grover',
  },
  {
    type: 'Coding',
    q: 'How would you reduce noise in results?',
    hint: 'Error mitigation, shorter circuits, better qubit choice.',
    answer:
      'Shorten the circuit (fewer two-qubit gates, smarter transpilation), map onto the best-calibrated qubits and couplers, and apply error mitigation: readout-error correction, zero-noise extrapolation, dynamical decoupling. Use enough shots to keep statistical error below the effect you care about.',
    lesson: 'noise',
  },
  {
    type: 'Research',
    q: 'What is error correction, and why do we need it?',
    hint: 'Many noisy qubits act as one stable qubit.',
    answer:
      'Physical error rates (~10⁻³) are far too high for algorithms needing billions of operations. QEC encodes one logical qubit in many physical ones and measures parity checks (syndromes) to detect and fix bit- and phase-flips without reading the data. Below a threshold, bigger codes give exponentially lower logical error.',
    lesson: 'qec',
  },
  {
    type: 'Research',
    q: 'Compare two hardware types.',
    hint: 'Speed, connectivity, error rates, scaling.',
    answer:
      'Superconducting qubits: very fast gates (tens of ns) but nearest-neighbour connectivity, shorter coherence and they need dilution refrigerators. Trapped ions: slower gates (µs) but all-to-all connectivity, very long coherence and high fidelities; scaling needs shuttling or linking traps.',
    lesson: 'noise',
  },
  {
    type: 'You',
    q: 'Walk us through a project.',
    hint: 'Problem, approach, result, what you learned.',
    answer:
      'Use a STAR-style structure in under two minutes: the problem and why it mattered, your approach (tools, circuits, decisions you made), the measurable result, and one thing you would do differently. Have a circuit or plot ready to sketch.',
  },
  {
    type: 'You',
    q: 'Why quantum, and why us?',
    hint: 'Link your skills to their hardware or mission.',
    answer:
      'Connect a genuine motivation (a problem you want solved) to something specific about the company: their qubit platform, a recent paper, their roadmap. Then map your skills onto what they need right now.',
  },
];

function Timer() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null || left <= 0) return;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  const mm = left === null ? '2:00' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <div className="timer card accent-lime">
      <div>
        <div className="eyebrow">Practise out loud</div>
        <div className={`timer-val mono ${left === 0 ? 'c-red' : 'c-lime'}`}>{left === 0 ? "Time's up!" : mm}</div>
      </div>
      <button className="btn sm" onClick={() => setLeft(120)}>
        {left === null ? 'Start 2-min answer' : 'Restart'}
      </button>
    </div>
  );
}

export function Interview() {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <div className="interview">
      <header className="iv-head">
        <div>
          <div className="eyebrow">Quantum careers · interview prep</div>
          <h1>
            <span className="c-lime">10 quantum interview</span> questions you should prepare for
          </h1>
          <p className="lead">From basics to coding to research. Answer each one out loud first, then compare.</p>
        </div>
        <Timer />
      </header>
      <div className="iv-grid">
        {QUESTIONS.map((q, i) => {
          const l = q.lesson ? lessonById(q.lesson) : undefined;
          return (
            <div key={i} className={`iv-card card accent-${ACCENT[q.type]}`}>
              <div className="eyebrow">
                {String(i + 1).padStart(2, '0')} · {q.type}
              </div>
              <h3>{q.q}</h3>
              <p className="iv-hint">{q.hint}</p>
              {open.has(i) && <p className="iv-answer">{q.answer}</p>}
              <div className="row gap wrap">
                <button className="btn ghost sm" onClick={() => toggle(i)}>
                  {open.has(i) ? 'Hide model answer' : 'Show model answer'}
                </button>
                {l && (
                  <button className="btn ghost sm" onClick={() => go(`/lesson/${l.id}`)}>
                    Study: {l.title} →
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="eyebrow section-label">How to prepare</div>
      <div className="mini-cards">
        <div className="mini card accent-blue">
          <b>Practise out loud</b>
          <span>Explain each answer in under 2 minutes.</span>
        </div>
        <div className="mini card accent-lime">
          <b>Code from memory</b>
          <span>
            Write a Bell state and Grover search without notes — then check yourself in the{' '}
            <a href="#/lab">circuit lab</a>.
          </span>
        </div>
        <div className="mini card accent-purple">
          <b>Know their hardware</b>
          <span>Read the company's papers and blog first.</span>
        </div>
      </div>
    </div>
  );
}

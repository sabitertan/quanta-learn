import { useEffect, useState } from 'react';
import { MatrixMultiply } from '../components/MatrixMultiply';
import { QuizQuestion } from '../components/Quiz';
import { SingleQubitLab } from '../components/SingleQubitLab';
import { C, Complex, fmtC, mul } from '../quantum/complex';
import { GATES, GATE_IDS, GateId, gateMatrix, mat2ToRows } from '../quantum/gates';
import { Cell, applyColumn, basisState, columnMatrix, ket } from '../quantum/simulator';
import { Callout, M, Section, Slider } from './common';

/* ================================================================== */
/* Lesson 4 — Gates are matrices                                       */
/* ================================================================== */

function MiniMatrix({ id }: { id: GateId }) {
  const rows = mat2ToRows(gateMatrix(id));
  return (
    <div className="mini-matrix mono">
      {rows.flat().map((z, i) => (
        <span key={i}>{fmtC(z, 2)}</span>
      ))}
    </div>
  );
}

const R = Math.SQRT1_2;

export function GatesLesson() {
  return (
    <>
      <Section title="A state is a vector, a gate is a matrix" kicker="The maths, gently">
        <p>
          Write the amplitudes of a qubit as a column: <M>|ψ⟩ = [α, β]ᵀ</M>. So <M>|0⟩ = [1, 0]ᵀ</M> and{' '}
          <M>|1⟩ = [0, 1]ᵀ</M>. Every single-qubit gate is a 2×2 matrix, and applying the gate is just
          matrix × vector:
        </p>
        <div className="formula">new state = U × old state</div>
        <p>
          Gate matrices are <b>unitary</b>: they never change the total probability (it stays 1), and every gate can be
          undone. On the Bloch sphere, every single-qubit gate is simply a <b>rotation</b>.
        </p>
        <div className="gate-cards">
          {GATE_IDS.map((g) => (
            <div key={g} className="gate-card card" style={{ ['--gc' as string]: GATES[g].color }}>
              <div className="row gap">
                <span className="g big">{g}</span>
                <b>{GATES[g].name}</b>
              </div>
              <MiniMatrix id={g} />
              <p className="small muted">{GATES[g].long}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Gate playground" kicker="Interactive">
        <p>
          Click gates and watch three views of the same thing: the <b>rotation</b> on the sphere, the{' '}
          <b>amplitudes</b>, and the <b>matrix multiplication</b> that produced them. Press “Explain row by row” to see
          each new amplitude being built.
        </p>
        <SingleQubitLab
          showMatrix
          showMeasure={false}
          challenges={[
            { label: '|1⟩', target: [C(0), C(1)] },
            { label: '|−⟩', target: [C(R), C(-R)] },
            { label: '|+i⟩', target: [C(R), C(0, R)] },
            { label: '|−i⟩', target: [C(R), C(0, -R)] },
          ]}
        />
        <Callout tone="lime" title="Hint">
          |−⟩ can be reached two ways: X then H, or H then Z. Different circuits, same result — compilers use this
          trick to make circuits shorter.
        </Callout>
      </Section>
    </>
  );
}

export const quizGates: QuizQuestion[] = [
  {
    q: 'What does the X gate do to |0⟩?',
    options: ['Leaves it as |0⟩', 'Turns it into |1⟩', 'Makes it 50/50', 'Adds a phase of −1'],
    answer: 1,
    explain: 'X is the quantum NOT: it swaps the amplitudes of |0⟩ and |1⟩.',
  },
  {
    q: 'You apply Z to |0⟩. What changes?',
    options: ['It becomes |1⟩', 'Nothing observable — Z only flips the sign of |1⟩, which has amplitude 0', 'It becomes |+⟩', 'The qubit is measured'],
    answer: 1,
    explain: 'Z = diag(1, −1). |0⟩ has no |1⟩ part, so nothing happens. On |+⟩, though, Z gives |−⟩.',
  },
  {
    q: 'Why must quantum gates be unitary matrices?',
    options: ['So they run faster', 'So total probability stays 1 and every gate is reversible', 'So they can copy qubits', 'It is just a convention'],
    answer: 1,
    explain: 'Unitary matrices preserve the length of the state vector (total probability) and have an inverse.',
  },
];

/* ================================================================== */
/* Lesson 5 — Many qubits: the state vector                             */
/* ================================================================== */

const SINGLE: Record<string, Complex[]> = {
  '|0⟩': [C(1), C(0)],
  '|1⟩': [C(0), C(1)],
  '|+⟩': [C(R), C(R)],
  '|−⟩': [C(R), C(-R)],
};

function TensorDemo() {
  const [a, setA] = useState('|+⟩');
  const [b, setB] = useState('|0⟩');
  const [k, setK] = useState<number | null>(null);
  const [auto, setAuto] = useState(false);
  const A = SINGLE[a];
  const B = SINGLE[b];
  const prod = [0, 1, 2, 3].map((i) => mul(A[i >> 1], B[i & 1]));

  useEffect(() => {
    if (!auto) return;
    let i = 0;
    setK(0);
    const id = setInterval(() => {
      i++;
      if (i > 3) {
        clearInterval(id);
        setAuto(false);
        setK(null);
      } else setK(i);
    }, 1100);
    return () => clearInterval(id);
  }, [auto]);

  const Vec = ({ v, hl, color, labels }: { v: Complex[]; hl: number | null; color: string; labels: string[] }) => (
    <div className="tvec">
      {v.map((z, i) => (
        <div key={i} className={`tcell mono ${hl === i ? 'hl' : ''}`} style={{ ['--tc' as string]: color }}>
          <span className="tlbl">{labels[i]}</span>
          {fmtC(z, 2)}
        </div>
      ))}
    </div>
  );

  return (
    <div className="demo card">
      <div className="row gap wrap">
        <span className="eyebrow">qubit 0</span>
        {Object.keys(SINGLE).map((s) => (
          <button key={s} className={`btn sm mono ${a === s ? '' : 'ghost'}`} onClick={() => setA(s)}>
            {s}
          </button>
        ))}
        <span className="eyebrow" style={{ marginLeft: 16 }}>
          qubit 1
        </span>
        {Object.keys(SINGLE).map((s) => (
          <button key={s} className={`btn sm mono ${b === s ? '' : 'ghost'}`} onClick={() => setB(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="tensor" onMouseLeave={() => !auto && setK(null)}>
        <Vec v={A} hl={k === null ? null : k >> 1} color="var(--blue)" labels={['0', '1']} />
        <span className="mm-op">⊗</span>
        <Vec v={B} hl={k === null ? null : k & 1} color="var(--lime)" labels={['0', '1']} />
        <span className="mm-op">=</span>
        <div className="tvec">
          {prod.map((z, i) => (
            <div key={i} className={`tcell mono ${k === i ? 'hl' : ''}`} style={{ ['--tc' as string]: 'var(--purple)' }} onMouseEnter={() => !auto && setK(i)}>
              <span className="tlbl">{ket(i, 2)}</span>
              {fmtC(z, 2)}
            </div>
          ))}
        </div>
      </div>
      <div className="mm-footer">
        {k !== null ? (
          <span className="mono mm-formula">
            amplitude of {ket(k, 2)} = (q0's amp of {k >> 1}) × (q1's amp of {k & 1}) = {fmtC(A[k >> 1], 2)} × {fmtC(B[k & 1], 2)} ={' '}
            <b>{fmtC(prod[k], 3)}</b>
          </span>
        ) : (
          <span className="muted">Hover an entry on the right, or animate.</span>
        )}
        <button className="btn ghost sm" onClick={() => setAuto(true)} disabled={auto}>
          ▶ Animate the product
        </button>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB'];
  let u = 0;
  let v = bytes;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[u]}`;
}

function GrowthDemo() {
  const [n, setN] = useState(3);
  const count = 2 ** n;
  const shown = Math.min(count, 4096);
  return (
    <div className="demo card">
      <Slider label="Qubits" value={n} min={1} max={12} onChange={setN} />
      <div className="growth-stats">
        <div>
          <span className="big-num c-lime">{count.toLocaleString()}</span>
          <span className="muted">amplitudes</span>
        </div>
        <div>
          <span className="big-num c-blue">{formatBytes(count * 16)}</span>
          <span className="muted">memory (16 bytes per complex number)</span>
        </div>
      </div>
      <div className={`growth-grid n${Math.min(n, 12)}`}>
        {Array.from({ length: shown }, (_, i) => (
          <span key={i} style={{ animationDelay: `${Math.min(i, 400) * 2}ms` }} />
        ))}
      </div>
      <p className="muted small">Each square is one amplitude. Add one qubit and the vector doubles.</p>
    </div>
  );
}

function GateOnRegister() {
  const [gate, setGate] = useState<GateId>('H');
  const [target, setTarget] = useState(0);
  const [input, setInput] = useState(0);
  const col: Cell[] = [null, null];
  col[target] = gate;
  const inState = basisState(2, input);
  const out = applyColumn(inState, 2, col, [0, 0]).state;
  return (
    <div className="demo card">
      <div className="row gap wrap">
        <span className="eyebrow">gate</span>
        {(['H', 'X', 'Z'] as GateId[]).map((g) => (
          <button key={g} className={`btn sm ${gate === g ? '' : 'ghost'}`} onClick={() => setGate(g)}>
            {g}
          </button>
        ))}
        <span className="eyebrow" style={{ marginLeft: 12 }}>
          on
        </span>
        {[0, 1].map((q) => (
          <button key={q} className={`btn sm ${target === q ? '' : 'ghost'}`} onClick={() => setTarget(q)}>
            q{q}
          </button>
        ))}
        <span className="eyebrow" style={{ marginLeft: 12 }}>
          input
        </span>
        {[0, 1, 2, 3].map((i) => (
          <button key={i} className={`btn sm mono ${input === i ? '' : 'ghost'}`} onClick={() => setInput(i)}>
            {ket(i, 2)}
          </button>
        ))}
      </div>
      <MatrixMultiply
        title={`${target === 0 ? `${gate} ⊗ I` : `I ⊗ ${gate}`}: the 2×2 gate becomes a 4×4 matrix on the full state`}
        matrix={columnMatrix(2, col)}
        input={inState}
        output={out}
        rowLabels={[0, 1, 2, 3].map((i) => `→ ${ket(i, 2)}`)}
      />
    </div>
  );
}

export function RegisterLesson() {
  return (
    <>
      <Section title="Two qubits = four amplitudes" kicker="Scaling up">
        <p>
          With two qubits there are four possible readings: <M>00, 01, 10, 11</M>. The quantum state has an amplitude
          for <b>each</b> of them, stacked into one vector:
        </p>
        <div className="formula small">|ψ⟩ = a|00⟩ + b|01⟩ + c|10⟩ + d|11⟩</div>
        <p>
          When the qubits are independent, you build this vector with the <b>tensor product</b> (⊗): every amplitude of
          qubit 0 times every amplitude of qubit 1. Pick some states and watch it happen:
        </p>
        <TensorDemo />
        <Callout tone="purple" title="Reading order in this course">
          In a ket like <M>|01⟩</M>, the left digit is <b>q0</b> and the right digit is <b>q1</b>. (Qiskit uses the
          reverse order — a classic interview gotcha.)
        </Callout>
      </Section>

      <Section title="Why simulating 50 qubits is so hard" kicker="Interview favourite">
        <p>
          <b>n</b> qubits need <b>2ⁿ</b> amplitudes. Every extra qubit doubles the memory a classical computer needs to
          store the state:
        </p>
        <GrowthDemo />
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Qubits</th>
                <th>Amplitudes (2ⁿ)</th>
                <th>Memory to store the state</th>
              </tr>
            </thead>
            <tbody>
              {[10, 20, 30, 40, 50, 300].map((q) => (
                <tr key={q} className={q === 50 ? 'hl' : ''}>
                  <td className="mono">{q}</td>
                  <td className="mono">{q === 300 ? '≈ 2×10⁹⁰' : (2 ** q).toLocaleString()}</td>
                  <td>{q === 300 ? 'More numbers than atoms in the observable universe' : formatBytes(2 ** q * 16)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          50 qubits ≈ <b>16 petabytes</b> just to hold the state — and every gate has to update all of it. That
          exponential wall is exactly why quantum hardware is interesting.
        </p>
      </Section>

      <Section title="A gate on one qubit is a matrix on all of them" kicker="See the matrix">
        <p>
          The computer stores one big vector, so a gate on qubit 0 has to be written as a 4×4 matrix (<M>H ⊗ I</M>)
          that acts on the whole thing. Notice how it pairs up amplitudes that differ only in the target qubit's bit:
        </p>
        <GateOnRegister />
      </Section>
    </>
  );
}

export const quizRegister: QuizQuestion[] = [
  {
    q: 'How many amplitudes describe the state of 5 qubits?',
    options: ['5', '10', '25', '32'],
    answer: 3,
    explain: '2⁵ = 32 — one amplitude for each possible 5-bit outcome.',
  },
  {
    q: 'Why is simulating 50 qubits so hard for a classical computer?',
    options: [
      'Qubits are too small to see',
      'The state vector has 2⁵⁰ ≈ 10¹⁵ amplitudes — petabytes of memory',
      'Classical computers cannot do complex numbers',
      'It is not hard, laptops do it routinely',
    ],
    answer: 1,
    explain: 'The state grows as 2ⁿ. At 50 qubits that is about 16 PB to store, and every gate touches all of it.',
  },
  {
    q: 'q0 is |1⟩ and q1 is |0⟩. Which basis state has amplitude 1?',
    options: ['|00⟩', '|01⟩', '|10⟩', '|11⟩'],
    answer: 2,
    explain: 'In our ordering the left digit is q0, so q0=1, q1=0 → |10⟩.',
  },
];

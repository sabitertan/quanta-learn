/**
 * A tiny state-vector simulator.
 *
 * Convention: qubit 0 is the LEFT-most bit of a ket, so for 2 qubits the basis order is
 * |00⟩, |01⟩, |10⟩, |11⟩ and |q0 q1⟩. (Qiskit uses the opposite order — worth knowing!)
 */
import { C, Complex, ONE, ZERO, abs2, add, conj, lerpC, mul, scale } from './complex';
import { GATES, GateId, Mat2, gateMatrix } from './gates';

export type State = Complex[];
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const bitMask = (n: number, q: number) => 1 << (n - 1 - q);

export function zeroState(n: number): State {
  const s: State = Array.from({ length: 1 << n }, () => ZERO);
  s[0] = ONE;
  return s;
}

export function basisState(n: number, index: number): State {
  const s: State = Array.from({ length: 1 << n }, () => ZERO);
  s[index] = ONE;
  return s;
}

export function basisLabel(i: number, n: number): string {
  return i.toString(2).padStart(n, '0');
}

export function ket(i: number, n: number): string {
  return `|${basisLabel(i, n)}⟩`;
}

/** Apply a 2×2 gate to `target`, only where every qubit in `controls` is 1. */
export function applyGate(state: State, n: number, target: number, m: Mat2, controls: number[] = []): State {
  const out = state.slice();
  const tMask = bitMask(n, target);
  const cMask = controls.reduce((acc, q) => acc | bitMask(n, q), 0);
  for (let i = 0; i < state.length; i++) {
    if (i & tMask) continue;
    if ((i & cMask) !== cMask) continue;
    const j = i | tMask;
    const a = state[i];
    const b = state[j];
    out[i] = add(mul(m[0], a), mul(m[1], b));
    out[j] = add(mul(m[2], a), mul(m[3], b));
  }
  return out;
}

export function probabilities(state: State): number[] {
  return state.map(abs2);
}

export function normalize(state: State): State {
  const norm = Math.sqrt(state.reduce((acc, z) => acc + abs2(z), 0));
  return norm === 0 ? state : state.map((z) => scale(z, 1 / norm));
}

export function lerpState(a: State, b: State, t: number): State {
  return normalize(a.map((z, i) => lerpC(z, b[i], t)));
}

/** Probability that qubit q reads 1. */
export function probOne(state: State, n: number, q: number): number {
  const mask = bitMask(n, q);
  let p = 0;
  state.forEach((z, i) => {
    if (i & mask) p += abs2(z);
  });
  return p;
}

/**
 * The Bloch vector of one qubit inside a (possibly entangled) register.
 * Built from the qubit's reduced density matrix: length 1 = pure, length 0 = maximally entangled.
 */
export function blochVector(state: State, n: number, q: number): Vec3 {
  const mask = bitMask(n, q);
  let r00 = 0;
  let r11 = 0;
  let r01 = C(0);
  for (let i = 0; i < state.length; i++) {
    if (i & mask) continue;
    const a = state[i];
    const b = state[i | mask];
    r00 += abs2(a);
    r11 += abs2(b);
    r01 = add(r01, mul(a, conj(b)));
  }
  return { x: 2 * r01.re, y: -2 * r01.im, z: r00 - r11 };
}

/** Bloch vector → amplitudes of a single qubit (for |v| = 1). */
export function stateFromAngles(theta: number, phi: number): State {
  return [C(Math.cos(theta / 2)), scale(C(Math.cos(phi), Math.sin(phi)), Math.sin(theta / 2))];
}

/** Measure qubit q using random number r ∈ [0,1). Returns the outcome and collapsed state. */
export function measureQubit(state: State, n: number, q: number, r: number): { outcome: 0 | 1; state: State } {
  const p1 = probOne(state, n, q);
  const outcome: 0 | 1 = r < 1 - p1 ? 0 : 1;
  const mask = bitMask(n, q);
  const collapsed = state.map((z, i) => (((i & mask) !== 0) === (outcome === 1) ? z : ZERO));
  return { outcome, state: normalize(collapsed) };
}

/** Sample a full-register outcome index. */
export function sampleIndex(probs: number[], r = Math.random()): number {
  let acc = 0;
  for (let i = 0; i < probs.length; i++) {
    acc += probs[i];
    if (r < acc) return i;
  }
  return probs.length - 1;
}

export function fidelity(a: State, b: State): number {
  let ip = C(0);
  a.forEach((z, i) => (ip = add(ip, mul(conj(z), b[i]))));
  return abs2(ip);
}

/* ------------------------------------------------------------------ */
/* Circuits                                                            */
/* ------------------------------------------------------------------ */

/** A cell on the circuit grid. 'C' is a control dot; 'M' is a measurement. */
export type Cell = GateId | 'C' | 'M' | null;
export interface Circuit {
  n: number;
  /** grid[step][qubit] */
  grid: Cell[][];
}

export const isGate = (c: Cell): c is GateId => c !== null && c !== 'C' && c !== 'M';

export function columnIsEmpty(col: Cell[]): boolean {
  return !col.some((c) => isGate(c) || c === 'M');
}

/** Apply all gates in one column, as fraction t (0..1). Every gate is controlled by the column's control dots. */
function applyColumnGates(state: State, n: number, col: Cell[], t: number): State {
  const controls = col.flatMap((c, q) => (c === 'C' ? [q] : []));
  let s = state;
  col.forEach((c, q) => {
    if (isGate(c)) s = applyGate(s, n, q, gateMatrix(c, t), controls);
  });
  return s;
}

export interface ColumnResult {
  state: State;
  outcomes: (0 | 1 | null)[];
}

/** Fully apply a column, including measurements (driven by pre-rolled random numbers). */
export function applyColumn(state: State, n: number, col: Cell[], randoms: number[]): ColumnResult {
  let s = applyColumnGates(state, n, col, 1);
  const outcomes: (0 | 1 | null)[] = col.map(() => null);
  col.forEach((c, q) => {
    if (c === 'M') {
      const res = measureQubit(s, n, q, randoms[q]);
      outcomes[q] = res.outcome;
      s = res.state;
    }
  });
  return { state: s, outcomes };
}

/** An in-between state for animation. Gates turn smoothly; measurements then "collapse" smoothly. */
export function applyColumnPartial(state: State, n: number, col: Cell[], randoms: number[], t: number): State {
  const hasMeasure = col.includes('M');
  if (!hasMeasure) return applyColumnGates(state, n, col, t);
  const tg = Math.min(1, t * 2);
  const gated = applyColumnGates(state, n, col, tg);
  if (t <= 0.5) return gated;
  const full = applyColumn(state, n, col, randoms).state;
  return lerpState(gated, full, (t - 0.5) * 2);
}

/** The 2ⁿ×2ⁿ matrix of a (measurement-free) column: column j = column applied to |j⟩. */
export function columnMatrix(n: number, col: Cell[]): Complex[][] {
  const dim = 1 << n;
  const cols = Array.from({ length: dim }, (_, j) => applyColumnGates(basisState(n, j), n, col, 1));
  return Array.from({ length: dim }, (_, r) => cols.map((c) => c[r]));
}

export function runCircuit(circuit: Circuit, randoms: number[][]): { states: State[]; outcomes: (0 | 1 | null)[][] } {
  const states: State[] = [zeroState(circuit.n)];
  const outcomes: (0 | 1 | null)[][] = [];
  circuit.grid.forEach((col, k) => {
    const res = applyColumn(states[k], circuit.n, col, randoms[k]);
    states.push(res.state);
    outcomes.push(res.outcomes);
  });
  return { states, outcomes };
}

export function randomGrid(steps: number, n: number): number[][] {
  return Array.from({ length: steps }, () => Array.from({ length: n }, () => Math.random()));
}

/** Run the circuit `shots` times and read every qubit at the end. */
export function sampleCircuit(circuit: Circuit, shots: number): number[] {
  const counts = new Array(1 << circuit.n).fill(0);
  const hasMid = circuit.grid.some((col) => col.includes('M'));
  if (!hasMid) {
    const { states } = runCircuit(circuit, randomGrid(circuit.grid.length, circuit.n));
    const p = probabilities(states[states.length - 1]);
    for (let s = 0; s < shots; s++) counts[sampleIndex(p)]++;
    return counts;
  }
  for (let s = 0; s < shots; s++) {
    const { states } = runCircuit(circuit, randomGrid(circuit.grid.length, circuit.n));
    counts[sampleIndex(probabilities(states[states.length - 1]))]++;
  }
  return counts;
}

/** Human description of what a column does. */
export function describeColumn(col: Cell[], outcomes?: (0 | 1 | null)[]): string {
  const controls = col.flatMap((c, q) => (c === 'C' ? [q] : []));
  const parts: string[] = [];
  col.forEach((c, q) => {
    if (!isGate(c)) return;
    if (controls.length === 0) {
      parts.push(`${GATES[c].name} on q${q}`);
    } else {
      const ctl = controls.map((x) => `q${x}`).join(' & ');
      const kind = c === 'X' ? (controls.length > 1 ? 'Toffoli' : 'CNOT') : `Controlled-${c}`;
      parts.push(`${kind}: apply ${c} to q${q} only where ${ctl} = 1`);
    }
  });
  col.forEach((c, q) => {
    if (c === 'M') {
      const o = outcomes?.[q];
      parts.push(`Measure q${q}${o !== null && o !== undefined ? ` → got ${o}` : ''}`);
    }
  });
  return parts.join(' · ') || 'Empty step';
}

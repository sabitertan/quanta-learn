import { C, Complex, add, expi, mul } from './complex';

export type GateId = 'H' | 'X' | 'Y' | 'Z' | 'S' | 'T';
/** Row-major 2×2 matrix: [m00, m01, m10, m11]. */
export type Mat2 = [Complex, Complex, Complex, Complex];

export interface GateDef {
  id: GateId;
  name: string;
  /** Rotation axis on the Bloch sphere (unit vector). */
  axis: [number, number, number];
  /** Rotation angle on the Bloch sphere. */
  theta: number;
  /** Global phase so that e^{i·phase}·R(axis, theta) equals the textbook matrix exactly. */
  phase: number;
  color: string;
  short: string;
  long: string;
}

const R2 = Math.SQRT1_2;
const PI = Math.PI;

export const GATES: Record<GateId, GateDef> = {
  H: {
    id: 'H',
    name: 'Hadamard',
    axis: [R2, 0, R2],
    theta: PI,
    phase: PI / 2,
    color: 'var(--c-primary)',
    short: 'Creates superposition',
    long: 'Turns |0⟩ into |+⟩ and |1⟩ into |−⟩. On the sphere it is a half-turn around the diagonal between the X and Z axes.',
  },
  X: {
    id: 'X',
    name: 'Pauli-X (NOT)',
    axis: [1, 0, 0],
    theta: PI,
    phase: PI / 2,
    color: 'var(--c-steel)',
    short: 'Flips 0 ↔ 1',
    long: 'The quantum NOT gate. Swaps the amplitudes of |0⟩ and |1⟩: a half-turn around the X axis.',
  },
  Y: {
    id: 'Y',
    name: 'Pauli-Y',
    axis: [0, 1, 0],
    theta: PI,
    phase: PI / 2,
    color: 'var(--c-steel)',
    short: 'Flip + phase',
    long: 'A bit flip combined with a phase flip: a half-turn around the Y axis.',
  },
  Z: {
    id: 'Z',
    name: 'Pauli-Z',
    axis: [0, 0, 1],
    theta: PI,
    phase: PI / 2,
    color: 'var(--c-deep)',
    short: 'Flips the phase',
    long: 'Leaves |0⟩ alone and multiplies |1⟩ by −1. Probabilities do not change, but the phase does: a half-turn around Z.',
  },
  S: {
    id: 'S',
    name: 'S (phase ¼ turn)',
    axis: [0, 0, 1],
    theta: PI / 2,
    phase: PI / 4,
    color: 'var(--c-deep)',
    short: 'Quarter turn of phase',
    long: 'Multiplies |1⟩ by i. A quarter-turn around the Z axis — takes |+⟩ to |+i⟩.',
  },
  T: {
    id: 'T',
    name: 'T (phase ⅛ turn)',
    axis: [0, 0, 1],
    theta: PI / 4,
    phase: PI / 8,
    color: 'var(--c-deep)',
    short: 'Eighth turn of phase',
    long: 'Multiplies |1⟩ by e^{iπ/4}. An eighth-turn around Z. Essential for universal quantum computing.',
  },
};

export const GATE_IDS: GateId[] = ['H', 'X', 'Y', 'Z', 'S', 'T'];

/**
 * The gate matrix, or a fraction `t` of it (t=0 → identity, t=1 → the gate).
 * Fractions let us animate a gate smoothly: each frame is a real, valid quantum state.
 *   U(t) = e^{i·t·phase} · [cos(tθ/2)·I − i·sin(tθ/2)·(n·σ)]
 */
export function gateMatrix(id: GateId, t = 1): Mat2 {
  const g = GATES[id];
  const [nx, ny, nz] = g.axis;
  const half = (t * g.theta) / 2;
  const c = Math.cos(half);
  const s = Math.sin(half);
  const ph = expi(t * g.phase);
  const m: Mat2 = [C(c, -s * nz), C(-s * ny, -s * nx), C(s * ny, -s * nx), C(c, s * nz)];
  return m.map((z) => mul(ph, z)) as Mat2;
}

export function apply2(m: Mat2, v: [Complex, Complex]): [Complex, Complex] {
  return [add(mul(m[0], v[0]), mul(m[1], v[1])), add(mul(m[2], v[0]), mul(m[3], v[1]))];
}

export function mat2ToRows(m: Mat2): Complex[][] {
  return [
    [m[0], m[1]],
    [m[2], m[3]],
  ];
}

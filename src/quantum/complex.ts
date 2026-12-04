/** Minimal complex-number toolkit used by the simulator. */
export interface Complex {
  re: number;
  im: number;
}

export const C = (re: number, im = 0): Complex => ({ re, im });
export const ZERO = C(0);
export const ONE = C(1);

export const add = (a: Complex, b: Complex): Complex => C(a.re + b.re, a.im + b.im);
export const sub = (a: Complex, b: Complex): Complex => C(a.re - b.re, a.im - b.im);
export const mul = (a: Complex, b: Complex): Complex =>
  C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const scale = (a: Complex, k: number): Complex => C(a.re * k, a.im * k);
export const conj = (a: Complex): Complex => C(a.re, -a.im);
export const abs2 = (a: Complex): number => a.re * a.re + a.im * a.im;
export const abs = (a: Complex): number => Math.sqrt(abs2(a));
export const arg = (a: Complex): number => Math.atan2(a.im, a.re);
/** e^{i·t} */
export const expi = (t: number): Complex => C(Math.cos(t), Math.sin(t));
export const lerpC = (a: Complex, b: Complex, t: number): Complex =>
  C(a.re + (b.re - a.re) * t, a.im + (b.im - a.im) * t);

const EPS = 1e-6;

/** Pretty-print a real number, recognising the values beginners meet most. */
export function fmtReal(x: number, digits = 3): string {
  if (Math.abs(x) < EPS) return '0';
  const sign = x < 0 ? '−' : '';
  const a = Math.abs(x);
  if (Math.abs(a - 1) < EPS) return sign + '1';
  if (Math.abs(a - Math.SQRT1_2) < 1e-4) return sign + '1/√2';
  if (Math.abs(a - 0.5) < 1e-4) return sign + '½';
  return sign + a.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
}

/** Pretty-print a complex number: "1/√2", "−i", "0.5 + 0.5i". */
export function fmtC(z: Complex, digits = 3): string {
  const re = Math.abs(z.re) < EPS ? 0 : z.re;
  const im = Math.abs(z.im) < EPS ? 0 : z.im;
  if (im === 0) return fmtReal(re, digits);
  const imAbs = Math.abs(im);
  const imStr = Math.abs(imAbs - 1) < EPS ? 'i' : fmtReal(imAbs, digits) + 'i';
  if (re === 0) return (im < 0 ? '−' : '') + imStr;
  return `${fmtReal(re, digits)} ${im < 0 ? '−' : '+'} ${imStr}`;
}

/**
 * Map a phase to a colour within the app palette:
 * phase 0 (+) is the primary blue #0474C4, phase π (−) is the light blue #A8C4EC,
 * ±i sit in between. The phase dial shows the exact angle.
 */
export function phaseColor(phase: number): string {
  const t = (1 - Math.cos(phase)) / 2;
  const from = [4, 116, 196];
  const to = [168, 196, 236];
  const c = from.map((f, i) => Math.round(f + (to[i] - f) * t));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}

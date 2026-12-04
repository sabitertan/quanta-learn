import { abs, abs2, arg, fmtC, phaseColor } from '../quantum/complex';
import { State, ket } from '../quantum/simulator';

/** A tiny dial showing the phase (angle) and magnitude of one amplitude. */
export function PhaseDial({ mag, phase, size = 22 }: { mag: number; phase: number; size?: number }) {
  const r = size / 2 - 1.5;
  const c = size / 2;
  return (
    <svg width={size} height={size} className="phase-dial" aria-hidden>
      <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(168,196,236,0.35)" />
      <circle cx={c} cy={c} r={r * Math.min(1, mag)} fill={phaseColor(phase)} opacity={0.35} />
      {mag > 0.001 && (
        <line
          x1={c}
          y1={c}
          x2={c + Math.cos(phase) * r * Math.min(1, mag)}
          y2={c - Math.sin(phase) * r * Math.min(1, mag)}
          stroke={phaseColor(phase)}
          strokeWidth={2}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

interface Props {
  state: State;
  n: number;
  highlight?: number | null;
  showAmplitude?: boolean;
  /** Hide basis states with ~zero probability (useful for many qubits). */
  hideZero?: boolean;
}

/** The state vector as a list of basis states: bar = probability, colour + dial = phase. */
export function StateBars({ state, n, highlight, showAmplitude = true, hideZero }: Props) {
  return (
    <div className="state-bars">
      {state.map((z, i) => {
        const p = abs2(z);
        if (hideZero && p < 1e-6) return null;
        const ph = arg(z);
        return (
          <div key={i} className={`sb-row ${highlight === i ? 'hl' : ''} ${p < 1e-6 ? 'zero' : ''}`}>
            <span className="sb-ket mono">{ket(i, n)}</span>
            <PhaseDial mag={abs(z)} phase={ph} />
            <div className="sb-track">
              <div className="sb-fill" style={{ width: `${p * 100}%`, background: phaseColor(ph) }} />
            </div>
            <span className="sb-pct mono">{(p * 100).toFixed(1)}%</span>
            {showAmplitude && <span className="sb-amp mono">{fmtC(z, 2)}</span>}
          </div>
        );
      })}
      <div className="sb-legend">
        Bar = probability · dial = phase ·{' '}
        <span style={{ color: phaseColor(0) }}>■ positive</span> <span style={{ color: phaseColor(Math.PI) }}>■ negative</span>
      </div>
    </div>
  );
}

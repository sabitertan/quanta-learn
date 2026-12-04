import { useMemo } from 'react';
import { Vec3 } from '../quantum/simulator';

const AZ = (-25 * Math.PI) / 180;
const EL = (18 * Math.PI) / 180;

/** Orthographic camera: Bloch z is up, x points toward the viewer (lower-left), y to the right. */
function project(x: number, y: number, z: number) {
  const x1 = x * Math.cos(AZ) - y * Math.sin(AZ);
  const y1 = x * Math.sin(AZ) + y * Math.cos(AZ);
  return { sx: y1, sy: z * Math.cos(EL) - x1 * Math.sin(EL), depth: x1 * Math.cos(EL) + z * Math.sin(EL) };
}

interface Props {
  v: Vec3;
  size?: number;
  label?: string;
  trail?: Vec3[];
  color?: string;
  showShadow?: boolean;
  compact?: boolean;
}

export function BlochSphere({ v, size = 240, label, trail, color = 'var(--lime)', showShadow = true, compact }: Props) {
  const R = size * 0.34;
  const cx = size / 2;
  const cy = size / 2;
  const P = (x: number, y: number, z: number) => {
    const p = project(x, y, z);
    return { x: cx + p.sx * R, y: cy - p.sy * R, d: p.depth };
  };

  const circles = useMemo(() => {
    const make = (fn: (u: number) => [number, number, number]) => {
      let front = '';
      let back = '';
      const N = 96;
      for (let i = 0; i < N; i++) {
        const u0 = (i / N) * Math.PI * 2;
        const u1 = ((i + 1) / N) * Math.PI * 2;
        const a = fn(u0);
        const b = fn(u1);
        const mid = fn((u0 + u1) / 2);
        const pa = P(...a);
        const pb = P(...b);
        const seg = `M${pa.x.toFixed(1)},${pa.y.toFixed(1)}L${pb.x.toFixed(1)},${pb.y.toFixed(1)}`;
        if (P(...mid).d >= 0) front += seg;
        else back += seg;
      }
      return { front, back };
    };
    return [
      make((u) => [Math.cos(u), Math.sin(u), 0]),
      make((u) => [Math.cos(u), 0, Math.sin(u)]),
      make((u) => [0, Math.cos(u), Math.sin(u)]),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  const tip = P(v.x, v.y, v.z);
  const foot = P(v.x, v.y, 0);
  const o = P(0, 0, 0);
  const labels: [string, [number, number, number]][] = compact
    ? [
        ['|0⟩', [0, 0, 1.2]],
        ['|1⟩', [0, 0, -1.22]],
      ]
    : [
        ['|0⟩', [0, 0, 1.2]],
        ['|1⟩', [0, 0, -1.24]],
        ['|+⟩', [1.32, 0, 0]],
        ['|−⟩', [-1.25, 0, 0]],
        ['|+i⟩', [0, 1.27, 0]],
        ['|−i⟩', [0, -1.3, 0]],
      ];
  const axes: [number, number, number][] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const gradId = `bg-${size}`;

  return (
    <div className="bloch" style={{ width: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={`Bloch sphere ${label ?? ''}`}>
        <defs>
          <radialGradient id={gradId} cx="40%" cy="35%" r="70%">
            <stop offset="0%" stopColor="rgba(4,116,196,0.22)" />
            <stop offset="100%" stopColor="rgba(6,69,127,0.05)" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={R} fill={`url(#${gradId})`} stroke="rgba(168,196,236,0.45)" strokeWidth={1.2} />
        {circles.map((c, i) => (
          <g key={i} opacity={i === 0 ? 1 : 0.45}>
            <path d={c.back} stroke="rgba(168,196,236,0.25)" strokeDasharray="3 4" fill="none" />
            <path d={c.front} stroke="rgba(168,196,236,0.55)" fill="none" />
          </g>
        ))}
        {axes.map((a, i) => {
          const p1 = P(a[0], a[1], a[2]);
          const p2 = P(-a[0], -a[1], -a[2]);
          return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="rgba(168,196,236,0.3)" strokeDasharray="2 3" />;
        })}
        {labels.map(([text, pos]) => {
          const p = P(...pos);
          return (
            <text key={text} x={p.x} y={p.y + 4} textAnchor="middle" className="bloch-label" opacity={p.d < -0.2 ? 0.55 : 1}>
              {text}
            </text>
          );
        })}
        {trail && trail.length > 1 && (
          <polyline
            points={trail.map((t) => {
              const p = P(t.x, t.y, t.z);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            }).join(' ')}
            fill="none"
            stroke={color}
            strokeOpacity={0.45}
            strokeWidth={1.5}
          />
        )}
        {showShadow && len > 0.05 && (
          <g stroke={color} strokeOpacity={0.35} strokeDasharray="3 3">
            <line x1={o.x} y1={o.y} x2={foot.x} y2={foot.y} />
            <line x1={foot.x} y1={foot.y} x2={tip.x} y2={tip.y} />
          </g>
        )}
        {len > 0.04 ? (
          <g>
            <line x1={o.x} y1={o.y} x2={tip.x} y2={tip.y} stroke={color} strokeWidth={3} strokeLinecap="round" />
            <circle cx={tip.x} cy={tip.y} r={5.5} fill={color} />
          </g>
        ) : (
          <circle cx={o.x} cy={o.y} r={8} fill={color} opacity={0.35} className="pulse" />
        )}
        <circle cx={o.x} cy={o.y} r={2.5} fill="#fff" opacity={0.7} />
      </svg>
      {label && <div className="bloch-caption">{label}</div>}
      {len < 0.98 && (
        <div className="bloch-note">
          {len < 0.05 ? 'No direction of its own — entangled or fully mixed' : `Length ${len.toFixed(2)} — partly entangled / mixed`}
        </div>
      )}
    </div>
  );
}

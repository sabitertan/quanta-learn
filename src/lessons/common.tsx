import { ReactNode } from 'react';

export function Section({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) {
  return (
    <section className="lsec">
      {kicker && <div className="eyebrow">{kicker}</div>}
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Callout({ tone = 'blue', title, children }: { tone?: 'blue' | 'lime' | 'purple' | 'red'; title?: string; children: ReactNode }) {
  return (
    <div className={`callout accent-${tone}`}>
      {title && <div className="callout-title">{title}</div>}
      <div>{children}</div>
    </div>
  );
}

export function M({ children }: { children: ReactNode }) {
  return <span className="math">{children}</span>;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  unit = '',
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  unit?: string;
}) {
  return (
    <label className="slider">
      <span className="slider-label">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="slider-val mono">
        {Number.isInteger(step) ? value : value.toFixed(2)}
        {unit}
      </span>
    </label>
  );
}

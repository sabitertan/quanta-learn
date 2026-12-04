import { useMemo } from 'react';
import { BlochSphere } from '../components/BlochSphere';
import { go } from '../hooks';
import { useFrame } from '../hooks';
import { LESSONS } from '../lessons';
import { isComplete, resetProgress, useProgress } from '../progress';
import { useState } from 'react';

function HeroSphere() {
  const [a, setA] = useState(0);
  useFrame(true, (dt) => setA((x) => x + dt));
  const v = useMemo(() => {
    const theta = Math.PI / 2 + Math.sin(a * 0.7) * 0.9;
    const phi = a * 0.9;
    return { x: Math.sin(theta) * Math.cos(phi), y: Math.sin(theta) * Math.sin(phi), z: Math.cos(theta) };
  }, [a]);
  return <BlochSphere v={v} size={300} />;
}

export function Home() {
  const progress = useProgress();
  const done = LESSONS.filter((l) => isComplete(progress[l.id])).length;
  const next = LESSONS.find((l) => !isComplete(progress[l.id])) ?? LESSONS[0];

  return (
    <div className="home">
      <header className="hero">
        <div>
          <div className="eyebrow">Quantum computing · for beginners</div>
          <h1>
            <span className="c-lime">Learn quantum computing</span> by watching qubits move.
          </h1>
          <p className="lead">
            Ten short, visual lessons — from a single qubit to entanglement, Grover's search and error correction.
            Every animation is driven by a real quantum simulator running in your browser.
          </p>
          <div className="row gap wrap">
            <button className="btn lg" onClick={() => go(`/lesson/${next.id}`)}>
              {done === 0 ? 'Start lesson 1 →' : `Continue: ${next.title} →`}
            </button>
            <button className="btn ghost lg" onClick={() => go('/lab')}>
              Open the circuit lab
            </button>
          </div>
          <div className="stat-row">
            <div className="stat card accent-lime">
              <b className="c-lime">{LESSONS.length}</b>
              <span>step-by-step lessons</span>
            </div>
            <div className="stat card accent-blue">
              <b className="c-blue">{LESSONS.reduce((s, l) => s + l.quiz.length, 0)}</b>
              <span>quiz questions</span>
            </div>
            <div className="stat card accent-red">
              <b className="c-red">
                {done}/{LESSONS.length}
              </b>
              <span>completed</span>
            </div>
          </div>
        </div>
        <div className="hero-art">
          <HeroSphere />
        </div>
      </header>

      <div className="eyebrow section-label">Your path</div>
      <div className="lesson-grid">
        {LESSONS.map((l, i) => {
          const p = progress[l.id];
          const complete = isComplete(p);
          return (
            <button key={l.id} className={`lesson-card card accent-${l.accent}`} onClick={() => go(`/lesson/${l.id}`)}>
              <div className="eyebrow">
                {String(i + 1).padStart(2, '0')} · {l.tag} · {l.minutes} min
              </div>
              <h3>{l.title}</h3>
              <p className="muted">{l.summary}</p>
              <div className="lesson-status">
                {complete ? (
                  <span className="badge done">✓ Complete</span>
                ) : p?.total !== undefined ? (
                  <span className="badge">
                    Quiz {p.score}/{p.total}
                  </span>
                ) : p?.visited ? (
                  <span className="badge">In progress</span>
                ) : (
                  <span className="badge ghost">Not started</span>
                )}
              </div>
            </button>
          );
        })}
        <button className="lesson-card card accent-lime" onClick={() => go('/rsa')}>
          <div className="eyebrow">Bonus · Just for fun</div>
          <h3>Crack your RSA 🔓</h3>
          <p className="muted">Make a toy RSA key, encrypt a secret, then break it with Shor's algorithm.</p>
        </button>
        <button className="lesson-card card accent-lime" onClick={() => go('/build')}>
          <div className="eyebrow">Bonus · 3D game</div>
          <h3>Qubit Foundry ⛏</h3>
          <p className="muted">Build a quantum computer block by block, and keep it alive through cosmic rays, power cuts and failing fridges.</p>
        </button>
      </div>
      {done > 0 && (
        <div className="center" style={{ marginTop: 24 }}>
          <button className="btn ghost sm" onClick={resetProgress}>
            Reset my progress
          </button>
        </div>
      )}
    </div>
  );
}

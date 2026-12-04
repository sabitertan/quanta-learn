import { lazy, Suspense } from 'react';
import { CircuitBuilder } from './components/CircuitBuilder';
import { useHashRoute } from './hooks';
import { LESSONS } from './lessons';
import { Home } from './pages/Home';
import { CrackRSA } from './pages/CrackRSA';
import { LessonPage } from './pages/LessonPage';
import { isComplete, useProgress } from './progress';

// three.js is large, so the game loads only when someone opens it
const QubitFoundry = lazy(() => import('./game/QubitFoundry'));

function Lab() {
  return (
    <div>
      <div className="eyebrow">Sandbox</div>
      <h1>Circuit lab</h1>
      <p className="lead">
        Place gates, step through the circuit and watch every qubit react. Up to 4 qubits and 8 steps.
      </p>
      <CircuitBuilder preset="bell" />
    </div>
  );
}

export default function App() {
  const route = useHashRoute();
  const progress = useProgress();
  const done = LESSONS.filter((l) => isComplete(progress[l.id])).length;

  let page;
  const m = route.match(/^\/lesson\/([\w-]+)/);
  if (m) page = <LessonPage id={m[1]} />;
  else if (route.startsWith('/lab')) page = <Lab />;
  else if (route.startsWith('/rsa')) page = <CrackRSA />;
  else if (route.startsWith('/build'))
    page = (
      <Suspense fallback={<div className="muted">Loading the foundry…</div>}>
        <QubitFoundry />
      </Suspense>
    );
  else page = <Home />;

  const at = (p: string) => (route === p || (p !== '/' && route.startsWith(p)) ? 'active' : '');

  return (
    <div className="app">
      <nav className="topbar">
        <a href="#/" className="brand">
          <span className="brand-dot" />
          QUANTA<span className="c-lime">·</span>LEARN
        </a>
        <div className="nav-links">
          <a href="#/" className={at('/')}>
            Lessons
          </a>
          <a href="#/lab" className={at('/lab')}>
            Circuit lab
          </a>
          <a href="#/rsa" className={at('/rsa')}>
            Crack RSA
          </a>
          <a href="#/build" className={at('/build')}>
            Qubit Foundry
          </a>
        </div>
        <div className="nav-progress" title="Lessons completed">
          <div className="progress-bar thin">
            <span style={{ width: `${(done / LESSONS.length) * 100}%` }} />
          </div>
          <span className="mono small">
            {done}/{LESSONS.length}
          </span>
        </div>
      </nav>
      <main className="main">{page}</main>
      <footer className="footer muted small">
        Built for curious beginners · all simulations run locally in your browser
      </footer>
    </div>
  );
}

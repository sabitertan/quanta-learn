import { useEffect, useRef, useState } from 'react';
import { BLOCKS, Foundry, Hud, KINDS, MILESTONES, Tool } from './engine';

const TOOLS: { id: Tool; label: string; key: string; swatch: string; cost?: number; shape: string }[] = [
  ...KINDS.map((k, i) => ({
    id: k as Tool,
    label: BLOCKS[k].name,
    key: String(i + 1),
    swatch: BLOCKS[k].color,
    cost: BLOCKS[k].cost,
    shape: k === 'qubit' ? 'round' : k === 'coupler' ? 'diamond' : k === 'wire' ? 'small' : k === 'readout' ? 'pill' : 'square',
  })),
  { id: 'pick', label: 'Pick (break)', key: '8', swatch: '#ffffff', shape: 'pick' },
  { id: 'wrench', label: 'Wrench (repair)', key: '9', swatch: '#0474C4', shape: 'wrench' },
];

export default function QubitFoundry() {
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<Foundry | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [tool, setToolState] = useState<Tool>('qubit');
  const [help, setHelp] = useState(true);

  useEffect(() => {
    if (!mount.current) return;
    const e = new Foundry(mount.current, setHud);
    engine.current = e;
    return () => {
      e.dispose();
      engine.current = null;
    };
  }, []);

  const setTool = (t: Tool) => {
    setToolState(t);
    engine.current?.setTool(t);
  };

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement)?.tagName === 'INPUT') return;
      const t = TOOLS.find((x) => x.key === ev.key);
      if (t) setTool(t.id);
      if (ev.key === 'Escape') setHelp(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const nextMilestone = hud ? MILESTONES.find(([n]) => n > hud.lattice) : undefined;
  const tempLabel = !hud ? '—' : hud.temp > 1e5 ? '300 K 🔥' : `${Math.round(hud.temp)} mK`;

  return (
    <div className="qf-page">
      <div className="qf-head">
        <div>
          <div className="eyebrow">A game · build a quantum computer</div>
          <h1>
            <span className="c-lime">Qubit Foundry</span>
          </h1>
          <p className="lead">
            Your mission: a <b>1000 × 1000 qubit lattice</b>. Stack fridges, control racks, lines and qubits, link them
            with couplers, then try to keep it all working while reality fights back.
          </p>
        </div>
        <div className="row gap">
          <button className="btn ghost sm" onClick={() => setHelp(true)}>
            ? How to play
          </button>
          <button className="btn ghost sm" onClick={() => engine.current?.reset()}>
            ↺ New lab
          </button>
        </div>
      </div>

      <div className="qf">
        <div ref={mount} className="qf-canvas" />

        {hud && (
          <>
            <div className="qf-panel qf-stats">
              <div className="qf-big">
                <span className="mono">{hud.lattice}</span>
                <small>qubit lattice</small>
              </div>
              <div className="qf-goal" title="Progress toward a 1000 × 1000 lattice">
                <div className="qf-goal-bar">
                  <span style={{ width: `${Math.max(0.6, Math.min(100, hud.goalPct))}%` }} />
                </div>
                <small className="mono">{hud.goalPct.toFixed(4)}% of 1000×1000</small>
              </div>
              <dl>
                <dt>Funding</dt>
                <dd className="mono">${hud.funding}</dd>
                <dt>Qubits online</dt>
                <dd className="mono">
                  {hud.online}/{hud.qubits}
                </dd>
                <dt>Fridge temp</dt>
                <dd className={`mono ${hud.temp > 40 ? 'warn' : ''}`}>{tempLabel}</dd>
                <dt>Power</dt>
                <dd className={`mono ${hud.blackout ? 'warn' : ''}`}>{hud.blackout ? 'OUTAGE' : 'OK'}</dd>
                <dt>Avg. fidelity</dt>
                <dd className="mono">{hud.online ? `${hud.fidelity.toFixed(2)}%` : '—'}</dd>
                <dt>Logical qubits</dt>
                <dd className="mono">{hud.logical}</dd>
                <dt>Best lattice</dt>
                <dd className="mono">{hud.best}</dd>
              </dl>
              {nextMilestone && <div className="qf-next small">Next: lattice of {nextMilestone[0]}</div>}
              {hud.problems > 0 && <div className="qf-alert small">⚠ {hud.problems} problem{hud.problems > 1 ? 's' : ''} need the wrench</div>}
            </div>

            <div className="qf-panel qf-log">
              {hud.log.map((l) => (
                <div key={l.id} className={`qf-log-row ${l.tone}`}>
                  {l.msg}
                </div>
              ))}
            </div>

            {hud.toast && <div className="qf-toast">{hud.toast}</div>}
            {hud.blackout && <div className="qf-blackout">⚡ POWER OUTAGE: wrench a control rack to reboot</div>}
            {hud.hover && <div className="qf-hover small">{hud.hover}</div>}
          </>
        )}

        <div className="qf-hotbar">
          {TOOLS.map((t) => (
            <button key={t.id} className={`qf-slot ${tool === t.id ? 'active' : ''}`} onClick={() => setTool(t.id)} title={t.id in BLOCKS ? BLOCKS[t.id as keyof typeof BLOCKS].help : t.label}>
              <span className="qf-key mono">{t.key}</span>
              <span className={`qf-icon ${t.shape}`} style={{ ['--sw' as string]: t.swatch }}>
                {t.shape === 'pick' ? '⛏' : t.shape === 'wrench' ? '🔧' : ''}
              </span>
              <span className="qf-name">{t.label}</span>
              {t.cost !== undefined && <span className="qf-cost mono">${t.cost}</span>}
            </button>
          ))}
        </div>

        {help && (
          <div className="qf-help">
            <div className="qf-help-card card">
              <h2>How to play</h2>
              <ul>
                <li>
                  <b>Left-click</b> uses your tool: place the selected block, or break/repair. <b>Right-click</b> always
                  breaks (50% refund). <b>Drag</b> to orbit, <b>right-drag</b> to pan, <b>scroll</b> to zoom. Keys{' '}
                  <span className="mono">1–9</span> pick tools.
                </li>
                <li>
                  A <b>qubit</b> only works when it's <b>cold</b> (a fridge within 2 blocks) and <b>controlled</b> (a
                  powered control line touches it). Control lines carry power from a <b>control rack</b>.
                </li>
                <li>
                  Link qubits with a <b>coupler</b> between them: <span className="mono">qubit · coupler · qubit</span>.
                  Your score is the biggest linked lattice of working qubits.
                </li>
                <li>
                  Qubits that <b>touch</b> each other get crosstalk and start taking gates wrong. <b>Shielding</b> and{' '}
                  <b>readout resonators</b> nearby make qubits more reliable.
                </li>
                <li>
                  Things <b>will</b> break: cosmic rays, fridge failures, power cuts, calibration drift, leaky qubits,
                  unplugged cables. The bigger you build, the faster it goes wrong. Use the <b>wrench 🔧</b> to fix
                  anything marked <b>!</b>.
                </li>
              </ul>
              <p className="muted small">
                Real quantum computers face all of these problems. That's why nobody has a 1000 × 1000 lattice… yet.
              </p>
              <button className="btn" onClick={() => setHelp(false)}>
                Start building
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

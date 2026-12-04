import { useMemo, useState } from 'react';
import { Callout, M, Section } from '../lessons/common';

/* ------------------------------------------------------------------ */
/* Tiny number theory (toy sizes: N < 1024, so plain numbers are safe) */
/* ------------------------------------------------------------------ */

const PRIMES = [5, 7, 11, 13, 17, 19, 23, 29, 31];

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

export function modpow(base: number, exp: number, mod: number): number {
  let r = 1;
  let b = base % mod;
  let e = exp;
  while (e > 0) {
    if (e & 1) r = (r * b) % mod;
    b = (b * b) % mod;
    e = Math.floor(e / 2);
  }
  return r;
}

function modinv(a: number, m: number): number {
  let [r0, r1] = [m, a % m];
  let [t0, t1] = [0, 1];
  while (r1) {
    const q = Math.floor(r0 / r1);
    [r0, r1] = [r1, r0 - q * r1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  return ((t0 % m) + m) % m;
}

/** Multiplicative order of a mod N (the "period" Shor's algorithm finds). */
export function order(a: number, N: number): number {
  let v = a % N;
  for (let r = 1; r <= N; r++) {
    if (v === 1) return r;
    v = (v * a) % N;
  }
  return 0;
}

/** Continued-fraction convergents of num/den, as [numerator, denominator]. */
export function convergents(num: number, den: number): [number, number][] {
  const out: [number, number][] = [];
  let [h0, h1, k0, k1] = [0, 1, 1, 0];
  let [a, b] = [num, den];
  while (b) {
    const t = Math.floor(a / b);
    [h0, h1] = [h1, t * h1 + h0];
    [k0, k1] = [k1, t * k1 + k0];
    out.push([h1, k1]);
    [a, b] = [b, a - t * b];
  }
  return out;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const encodeChar = (ch: string) => (ch === ' ' ? 27 : ALPHABET.indexOf(ch) + 1);
const decodeNum = (n: number) => (n === 27 ? ' ' : ALPHABET[n - 1] ?? '?');
const cleanMessage = (s: string) => s.toUpperCase().replace(/[^A-Z ]/g, '').slice(0, 16);

export function makeKey(p: number, q: number) {
  const N = p * q;
  const phi = (p - 1) * (q - 1);
  const e = [3, 5, 7, 11, 13, 17, 19, 23].find((x) => gcd(x, phi) === 1) ?? 65537;
  return { N, phi, e, d: modinv(e, phi) };
}

/* ------------------------------------------------------------------ */
/* Charts                                                              */
/* ------------------------------------------------------------------ */

function PeriodChart({ a, N, highlight }: { a: number; N: number; highlight: number | null }) {
  const r = order(a, N);
  const W = Math.min(96, Math.max(24, r * 3));
  const vals = Array.from({ length: W }, (_, x) => modpow(a, x, N));
  const w = 640;
  const h = 170;
  const bw = w / W;
  return (
    <div className="rsa-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h + 18}`} className="rsa-chart" key={`${a}-${N}`}>
        {vals.map((v, x) => {
          const bh = Math.max(2, (v / N) * h);
          const hit = highlight !== null && v === highlight;
          const dim = highlight !== null && !hit;
          return (
            <g key={x}>
              <rect
                x={x * bw + 1}
                y={h - bh}
                width={Math.max(1, bw - 2)}
                height={bh}
                rx={2}
                className={`grow-bar ${hit ? 'hit' : ''} ${dim ? 'dim' : ''}`}
                style={{ animationDelay: `${x * 8}ms` }}
              />
              {hit && <circle cx={x * bw + bw / 2} cy={h - bh - 8} r={Math.min(5, bw / 2.5)} className="hit-dot" />}
            </g>
          );
        })}
        {Array.from({ length: Math.floor((W - 1) / r) + 1 }, (_, j) => (
          <text key={j} x={j * r * bw + bw / 2} y={h + 14} textAnchor="middle" className="tick">
            {j * r}
          </text>
        ))}
      </svg>
    </div>
  );
}

function SpectrumChart({ probs, sampled, r, Q }: { probs: Float64Array; sampled: number | null; r: number; Q: number }) {
  const B = 320;
  const bins = useMemo(() => {
    const out = new Array(B).fill(0);
    for (let k = 0; k < probs.length; k++) out[Math.floor((k * B) / probs.length)] += probs[k];
    return out;
  }, [probs]);
  const max = Math.max(...bins);
  const w = 640;
  const h = 170;
  const bw = w / B;
  return (
    <div className="rsa-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h + 18}`} className="rsa-chart">
        {bins.map((p, i) => {
          const bh = (p / max) * h;
          return bh < 0.5 ? null : (
            <rect key={i} x={i * bw} y={h - bh} width={Math.max(1, bw - 0.5)} height={bh} className="grow-bar spec" style={{ animationDelay: `${i * 2}ms` }} />
          );
        })}
        {r <= 12 &&
          Array.from({ length: r }, (_, j) => (
            <text key={j} x={(j / r) * w + 2} y={h + 14} className="tick">
              {j === 0 ? '0' : `${j === 1 ? '' : j}Q/${r}`}
            </text>
          ))}
        {sampled !== null && (
          <g>
            <line x1={(sampled / Q) * w} x2={(sampled / Q) * w} y1={0} y2={h} className="sample-line" />
            <text x={(sampled / Q) * w + 4} y={12} className="sample-label">
              k = {sampled}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The page                                                            */
/* ------------------------------------------------------------------ */

type Phase = 'pick' | 'superpose' | 'measured' | 'qft' | 'sampled';

interface Attempt {
  k: number;
  fraction: [number, number] | null;
  r: number | null;
  verdict: 'zero' | 'no-period' | 'odd' | 'trivial' | 'success';
  factors?: [number, number];
}

export function CrackRSA() {
  const [p, setP] = useState(11);
  const [q, setQ] = useState(13);
  const [msgInput, setMsgInput] = useState('MEET AT NOON');
  const [a, setA] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('pick');
  const [x0, setX0] = useState(0);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [luckyFactor, setLuckyFactor] = useState<number | null>(null);
  const [cracked, setCracked] = useState<[number, number] | null>(null);

  const key = makeKey(p, q);
  const { N, e } = key;
  const message = cleanMessage(msgInput) || 'HI';
  const cipher = [...message].map((ch) => modpow(encodeChar(ch), e, N));

  /** The a whose period is shortest among those that actually lead to the factors. */
  const easyA = useMemo(() => {
    let best: { a: number; r: number } | null = null;
    for (let x = 2; x < N - 1; x++) {
      if (gcd(x, N) > 1) continue;
      const rx = order(x, N);
      if (rx % 2 || rx < 4 || modpow(x, rx / 2, N) === N - 1) continue;
      if (!best || rx < best.r) best = { a: x, r: rx };
    }
    return best;
  }, [N]);

  const m = Math.ceil(Math.log2(N * N));
  const Q = 2 ** m;
  const r = a ? order(a, N) : 0;

  /** P(k) after measuring the output register: peaks at multiples of Q/r. */
  const probs = useMemo(() => {
    if (!a || r === 0) return new Float64Array(0);
    const Mcount = Math.floor((Q - 1 - x0) / r) + 1;
    const out = new Float64Array(Q);
    let total = 0;
    for (let k = 0; k < Q; k++) {
      const s = Math.sin((Math.PI * k * r) / Q);
      const v = Math.abs(s) < 1e-12 ? Mcount * Mcount : Math.sin((Math.PI * k * r * Mcount) / Q) ** 2 / (s * s);
      out[k] = v;
      total += v;
    }
    for (let k = 0; k < Q; k++) out[k] /= total;
    return out;
  }, [a, r, Q, x0]);

  const resetShor = () => {
    setA(null);
    setPhase('pick');
    setAttempt(null);
    setLuckyFactor(null);
    setCracked(null);
  };

  const changeKey = (np: number, nq: number) => {
    setP(np);
    setQ(nq);
    resetShor();
  };

  const randomKey = () => {
    let np = p;
    let nq = q;
    while (np === nq || (np === p && nq === q)) {
      np = PRIMES[Math.floor(Math.random() * PRIMES.length)];
      nq = PRIMES[Math.floor(Math.random() * PRIMES.length)];
    }
    changeKey(Math.min(np, nq), Math.max(np, nq));
  };

  const pickA = (value?: number) => {
    const choice = value ?? 2 + Math.floor(Math.random() * (N - 3));
    setA(choice);
    setAttempt(null);
    setCracked(null);
    const g = gcd(choice, N);
    if (g > 1) {
      setLuckyFactor(g);
      setPhase('pick');
      setCracked([g, N / g]);
    } else {
      setLuckyFactor(null);
      setPhase('superpose');
    }
  };

  const measureOutput = () => {
    setX0(Math.floor(Math.random() * Math.min(r, Q)));
    setPhase('measured');
  };

  const measureK = () => {
    if (!a) return;
    let u = Math.random();
    let k = 0;
    for (; k < probs.length - 1; k++) {
      u -= probs[k];
      if (u <= 0) break;
    }
    let result: Attempt;
    if (k === 0) {
      result = { k, fraction: [0, 1], r: null, verdict: 'zero' };
    } else {
      const conv = convergents(k, Q).filter(([, den]) => den < N);
      const best = conv[conv.length - 1] ?? [0, 1];
      let found: number | null = null;
      for (let mult = 1; mult <= 12 && best[1] * mult <= N; mult++) {
        if (modpow(a, best[1] * mult, N) === 1) {
          found = best[1] * mult;
          break;
        }
      }
      if (found === null) result = { k, fraction: best, r: null, verdict: 'no-period' };
      else if (found % 2 === 1) result = { k, fraction: best, r: found, verdict: 'odd' };
      else {
        const y = modpow(a, found / 2, N);
        if (y === N - 1) result = { k, fraction: best, r: found, verdict: 'trivial' };
        else {
          const f1 = gcd(y - 1, N);
          const f2 = gcd(y + 1, N);
          const f = f1 > 1 && f1 < N ? f1 : f2;
          result = { k, fraction: best, r: found, verdict: 'success', factors: [Math.min(f, N / f), Math.max(f, N / f)] };
        }
      }
    }
    setAttempt(result);
    setPhase('sampled');
    if (result.factors) setCracked(result.factors);
  };

  const crackedKey = cracked ? makeKey(cracked[0], cracked[1]) : null;
  const decrypted = crackedKey ? cipher.map((c) => decodeNum(modpow(c, crackedKey.d, N))).join('') : null;

  return (
    <div className="rsa">
      <header className="rsa-hero">
        <div className="eyebrow">A fun experiment · toy-sized RSA</div>
        <h1>
          <span className="c-lime">Crack your RSA</span> with Shor's algorithm
        </h1>
        <p className="lead">
          Make a tiny RSA key, hide a secret message, then break it the way a big enough quantum computer would. Every
          probability on this page is really computed: the same maths, just with numbers small enough for your browser.
        </p>
      </header>

      {/* -------- Step 1 -------- */}
      <Section title="1 · Make your RSA key" kicker="Two secret primes">
        <p>
          RSA's security comes down to one fact: multiplying two primes is easy, but splitting the product back into
          those primes is very hard. Pick two primes. Their product <M>N</M> is public; the primes themselves stay
          secret.
        </p>
        <div className="demo card">
          <div className="rsa-primes">
            <div>
              <div className="eyebrow">Secret prime p</div>
              <div className="row gap wrap">
                {PRIMES.map((x) => (
                  <button key={x} className={`btn sm ${p === x ? '' : 'ghost'}`} disabled={x === q} onClick={() => changeKey(x, q)}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="eyebrow">Secret prime q</div>
              <div className="row gap wrap">
                {PRIMES.map((x) => (
                  <button key={x} className={`btn sm ${q === x ? '' : 'ghost'}`} disabled={x === p} onClick={() => changeKey(p, x)}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <button className="btn ghost sm" onClick={randomKey}>
              🎲 Random key
            </button>
          </div>
          <div className="rsa-keys">
            <div className="rsa-key public">
              <div className="eyebrow">🔓 Public key (everyone sees this)</div>
              <div className="mono">
                N = <b>{N}</b> · e = <b>{e}</b>
              </div>
            </div>
            <div className="rsa-key private">
              <div className="eyebrow">🔒 Private key (only you)</div>
              <div className="mono">
                p = {p} · q = {q} · d = {key.d}
              </div>
            </div>
          </div>
          <p className="muted small">
            <M>d</M> is the inverse of <M>e</M> modulo <M>(p−1)(q−1) = {key.phi}</M>. Anyone who learns p and q can
            compute it.
          </p>
        </div>
      </Section>

      {/* -------- Step 2 -------- */}
      <Section title="2 · Encrypt a secret" kicker="Lock it with the public key">
        <div className="demo card">
          <label className="rsa-input">
            <span className="eyebrow">Your secret message (A–Z and spaces)</span>
            <input value={msgInput} maxLength={16} onChange={(ev) => setMsgInput(ev.target.value)} />
          </label>
          <p className="small muted">
            Each letter becomes a number (A=1 … Z=26, space=27), then gets locked with <M>c = m^{e} mod {N}</M>.
          </p>
          <div className="rsa-cipher mono">
            {[...message].map((ch, i) => (
              <div key={i} className="rsa-letter">
                <span className="muted">{ch === ' ' ? '␣' : ch}</span>
                <span className="small muted">{encodeChar(ch)}</span>
                <b>{cipher[i]}</b>
              </div>
            ))}
          </div>
          <Callout tone="purple" title="Toy warning">
            Real RSA never encrypts letter by letter (that's just a substitution cipher) and uses padding plus 2048-bit
            or larger keys. Ours is tiny so the browser can play the part of the quantum computer.
          </Callout>
        </div>
      </Section>

      {/* -------- Step 3 -------- */}
      <Section title="3 · Crack it with Shor's algorithm" kicker="Pretend you only know N">
        <p>
          The attacker sees only <M>N = {N}</M> and the ciphertext. Shor's trick turns <i>factoring</i> into{' '}
          <i>finding a period</i>, and finding periods is exactly what quantum computers are good at.
        </p>

        <div className="demo card rsa-step">
          <div className="rsa-step-head">
            <span className="rsa-num">a</span>
            <div>
              <b>Pick a random number a</b>
              <div className="small muted">Any number between 2 and {N - 2}. The sequence a¹, a², a³ … mod N will repeat.</div>
            </div>
          </div>
          <div className="row gap wrap">
            <button className="btn" onClick={() => pickA()}>
              🎲 Pick a random a
            </button>
            {easyA && (
              <button className="btn ghost sm" onClick={() => pickA(easyA.a)} title="The working a with the shortest period: easiest pattern to see">
                Easy mode: a = {easyA.a} (period {easyA.r})
              </button>
            )}
            {a !== null && (
              <span className="outcome">
                a = <b>{a}</b>
              </span>
            )}
          </div>
          {luckyFactor !== null && (
            <Callout tone="lime" title="Jackpot!">
              gcd({a}, {N}) = {luckyFactor}. Your random guess shares a factor with N, so no quantum computer was needed.
              With real 2048-bit keys this practically never happens.
            </Callout>
          )}
        </div>

        {a !== null && luckyFactor === null && (
          <div className="demo card rsa-step">
            <div className="rsa-step-head">
              <span className="rsa-num">b</span>
              <div>
                <b>Quantum step: compute aˣ mod N for every x at once</b>
                <div className="small muted">
                  A register of {m} qubits holds all x from 0 to {Q - 1} in superposition. One run computes{' '}
                  {a}
                  <sup>x</sup> mod {N} for all of them together. Look at the pattern repeat:
                </div>
              </div>
            </div>
            <PeriodChart a={a} N={N} highlight={phase === 'measured' || phase === 'qft' || phase === 'sampled' ? modpow(a, x0, N) : null} />
            <p className="small">
              The pattern repeats every <b>r</b> steps, but a quantum computer can't just print the chart: reading the
              register gives you one random value and destroys the rest. That's why we need the next two steps.
            </p>
            {phase === 'superpose' && (
              <button className="btn" onClick={measureOutput}>
                Measure the output register
              </button>
            )}
            {phase !== 'superpose' && (
              <p className="small">
                You measured the value <b className="c-lime">{modpow(a, x0, N)}</b>. The input register collapses to only
                the highlighted x values: an evenly spaced comb {x0}, {x0 + r}, {x0 + 2 * r}, … The gap is the period,
                but the comb's starting point is random, so measuring x directly tells you nothing.
              </p>
            )}
          </div>
        )}

        {a !== null && luckyFactor === null && phase !== 'superpose' && (
          <div className="demo card rsa-step">
            <div className="rsa-step-head">
              <span className="rsa-num">c</span>
              <div>
                <b>Quantum Fourier transform: turn spacing into peaks</b>
                <div className="small muted">
                  The QFT does to a comb what a prism does to light: interference cancels everything except sharp peaks at
                  multiples of Q/r, wherever the comb started.
                </div>
              </div>
            </div>
            {phase === 'measured' ? (
              <button className="btn" onClick={() => setPhase('qft')}>
                Apply the QFT
              </button>
            ) : (
              <>
                <SpectrumChart probs={probs} sampled={attempt?.k ?? null} r={r} Q={Q} />
                <div className="row gap wrap">
                  <button className="btn" onClick={measureK}>
                    {attempt ? 'Run again & measure' : 'Measure the register'}
                  </button>
                  <button className="btn ghost sm" onClick={resetShor}>
                    Start over with a new a
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {attempt && (
          <div className="demo card rsa-step">
            <div className="rsa-step-head">
              <span className="rsa-num">d</span>
              <div>
                <b>Classical clean-up: from k to the factors</b>
                <div className="small muted">
                  k/Q is close to (something)/r. Continued fractions find that fraction, then a gcd finds the primes.
                </div>
              </div>
            </div>
            <div className="rsa-math mono">
              <div>
                k / Q = {attempt.k} / {Q} ≈ {attempt.fraction ? `${attempt.fraction[0]} / ${attempt.fraction[1]}` : '?'}
              </div>
              {attempt.r !== null && (
                <div>
                  period r = {attempt.r} (check: {a}
                  <sup>{attempt.r}</sup> mod {N} = 1 ✓)
                </div>
              )}
              {attempt.verdict === 'success' && attempt.factors && a && (
                <>
                  <div>
                    y = {a}
                    <sup>{attempt.r! / 2}</sup> mod {N} = {modpow(a, attempt.r! / 2, N)}
                  </div>
                  <div>
                    gcd(y − 1, N) and gcd(y + 1, N) → <b className="c-lime">{attempt.factors[0]} × {attempt.factors[1]}</b>
                  </div>
                </>
              )}
            </div>
            {attempt.verdict === 'zero' && <p className="small">You measured k = 0, which tells you nothing. Unlucky: run again.</p>}
            {attempt.verdict === 'no-period' && (
              <p className="small">This k landed between peaks or shared a factor with r, so the fraction didn't reveal r. Run again: it usually takes only a few tries.</p>
            )}
            {attempt.verdict === 'odd' && <p className="small">The period is odd, so the trick doesn't apply. Start over with a different a.</p>}
            {attempt.verdict === 'trivial' && (
              <p className="small">
                a<sup>r/2</sup> ≡ −1 (mod N), which only gives the trivial factors 1 and N. Pick a different a; at least half
                of all choices work.
              </p>
            )}
          </div>
        )}
      </Section>

      {/* -------- Step 4 -------- */}
      {cracked && crackedKey && decrypted && (
        <Section title="4 · Cracked! 🔓" kicker="Rebuild the private key">
          <div className="demo card rsa-win">
            <div className="mono">
              N = {N} = <b className="c-lime">{cracked[0]} × {cracked[1]}</b> → φ = {crackedKey.phi} → d = {crackedKey.d}
            </div>
            <div className="rsa-cipher mono">
              {cipher.map((c, i) => (
                <div key={i} className="rsa-letter reveal" style={{ animationDelay: `${i * 90}ms` }}>
                  <span className="small muted">{c}</span>
                  <b>{decrypted[i] === ' ' ? '␣' : decrypted[i]}</b>
                </div>
              ))}
            </div>
            <p>
              Secret message: <b className="c-lime">“{decrypted}”</b>
            </p>
          </div>
        </Section>
      )}

      <RealKeySection />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What about a real key?                                              */
/* ------------------------------------------------------------------ */

const KEY_SIZES = [512, 768, 1024, 2048, 3072, 4096];

const CLASSICAL: Record<number, { status: string; verdict: string; tone: 'red' | 'purple' | 'lime' }> = {
  512: { status: 'Factored on classical computers back in 1999 (RSA-155).', verdict: 'Already broken. No quantum computer needed.', tone: 'red' },
  768: { status: 'Factored classically in 2009 (RSA-768).', verdict: 'Already broken.', tone: 'red' },
  1024: { status: 'Not publicly factored, but deprecated: considered within reach of well-funded attackers.', verdict: 'Retire it.', tone: 'purple' },
  2048: { status: 'Far beyond every classical computer. The largest RSA number factored classically is 829 bits (RSA-250, 2020).', verdict: 'Safe today. Plan your post-quantum migration.', tone: 'lime' },
  3072: { status: 'Far beyond every classical computer.', verdict: 'Safe today. Plan your post-quantum migration.', tone: 'lime' },
  4096: { status: 'Far beyond every classical computer.', verdict: 'Safe today. Plan your post-quantum migration.', tone: 'lime' },
};

const ESTIMATES: { year: string; qubits: number; label: string; note: string; href?: string }[] = [
  { year: '2012', qubits: 1e9, label: '~1 billion', note: 'Early surface-code estimates' },
  { year: '2019', qubits: 2e7, label: '~20 million', note: 'Gidney & Ekerå, about 8 hours' },
  { year: '2025', qubits: 1e6, label: '< 1 million', note: 'Gidney (Google), under a week', href: 'https://arxiv.org/abs/2505.15917' },
  { year: '2026', qubits: 1e5, label: '~100,000', note: 'Pinnacle (Iceberg Quantum), about a month', href: 'https://arxiv.org/abs/2602.11457' },
];

function RealKeySection() {
  const [bits, setBits] = useState(2048);
  const info = CLASSICAL[bits];
  const logMin = 3;
  const logMax = 9;
  const pos = (q: number) => ((Math.log10(q) - logMin) / (logMax - logMin)) * 100;

  return (
    <Section title="5 · What about my real key?" kicker="Reality check">
      <div className="demo card">
        <div className="row gap wrap">
          <span className="eyebrow">Key size</span>
          {KEY_SIZES.map((b) => (
            <button key={b} className={`btn sm ${bits === b ? '' : 'ghost'}`} onClick={() => setBits(b)}>
              {b}-bit
            </button>
          ))}
        </div>
        <div className="rsa-verdict">
          <div className={`mini card accent-${info.tone}`}>
            <b>Classical computers</b>
            <span>{info.status}</span>
          </div>
          <div className="mini card accent-blue">
            <b>Shor's algorithm</b>
            <span>
              Needs about <b className="c-lime">{(2 * bits + 3).toLocaleString()} perfect (logical) qubits</b>, using the
              textbook 2n + 3 circuit. Each logical qubit has to be built from many noisy physical qubits through error
              correction.
            </span>
          </div>
          <div className={`mini card accent-${info.tone}`}>
            <b>Verdict</b>
            <span>{info.verdict}</span>
          </div>
        </div>

        <div className="eyebrow" style={{ marginTop: 18 }}>
          Physical qubits needed to break RSA-2048: published estimates (log scale)
        </div>
        <div className="rsa-scale">
          <div className="rsa-axis">
            {[3, 4, 5, 6, 7, 8, 9].map((x) => (
              <span key={x} style={{ left: `${((x - logMin) / (logMax - logMin)) * 100}%` }}>
                10<sup>{x}</sup>
              </span>
            ))}
          </div>
          {ESTIMATES.map((est) => (
            <div key={est.year} className="rsa-est">
              <span className="mono rsa-year">{est.year}</span>
              <div className="rsa-track">
                <div className="rsa-bar" style={{ width: `${pos(est.qubits)}%` }} />
                <div className="rsa-today" style={{ left: `${pos(1500)}%` }} />
              </div>
              <span className="small rsa-est-label">
                <b>{est.label}</b> ·{' '}
                {est.href ? (
                  <a href={est.href} target="_blank" rel="noreferrer">
                    {est.note}
                  </a>
                ) : (
                  est.note
                )}
              </span>
            </div>
          ))}
          <p className="small muted">
            The thin vertical line marks today's largest machines: roughly a thousand noisy physical qubits, give or take.
            The estimates have dropped about 10,000× in 14 years, while hardware keeps growing. Each estimate assumes
            error rates around 0.1%, which today's best qubits are only starting to reach.
          </p>
        </div>

        <Callout tone="blue" title="About the hype">
          The viral “Anthropic cracked RSA” rumour was wrong. Anthropic's November 2026 papers describe a{' '}
          <i>theoretical</i> quantum attack on <b>lattice</b>-based cryptography, one that would need impossibly many
          qubits, and they don't touch RSA at all (
          <a href="https://github.com/anthropics/formal-math" target="_blank" rel="noreferrer">
            papers
          </a>
          ). The real RSA story is the shrinking estimates above. That's why the advice stays the same: move to
          post-quantum key exchange such as ML-KEM.
        </Callout>
      </div>
    </Section>
  );
}

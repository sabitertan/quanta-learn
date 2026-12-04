import { useEffect, useState } from 'react';
import { Complex, abs2, fmtC } from '../quantum/complex';

interface Props {
  matrix: Complex[][];
  input: Complex[];
  output: Complex[];
  rowLabels?: string[];
  title?: string;
}

function Cell({ z, active, dim }: { z: Complex; active?: boolean; dim?: boolean }) {
  const zero = abs2(z) < 1e-9;
  return <div className={`mm-cell mono ${active ? 'active' : ''} ${zero || dim ? 'zero' : ''}`}>{fmtC(z, 2)}</div>;
}

/**
 * Shows  [ gate ] × [ state ] = [ new state ]  and walks through it row by row,
 * so learners can see each new amplitude being built.
 */
export function MatrixMultiply({ matrix, input, output, rowLabels, title }: Props) {
  const [row, setRow] = useState<number | null>(null);
  const [auto, setAuto] = useState(false);
  const dim = input.length;

  useEffect(() => {
    if (!auto) return;
    let r = 0;
    setRow(0);
    const id = setInterval(() => {
      r++;
      if (r >= dim) {
        setAuto(false);
        setRow(null);
        clearInterval(id);
      } else setRow(r);
    }, 1400);
    return () => clearInterval(id);
  }, [auto, dim]);

  const small = dim > 4;
  const formula =
    row !== null
      ? matrix[row]
          .map((m, j) => ({ m, v: input[j] }))
          .filter(({ m, v }) => abs2(m) > 1e-9 && abs2(v) > 1e-9)
          .map(({ m, v }) => `(${fmtC(m, 2)})·(${fmtC(v, 2)})`)
          .join(' + ') || '0'
      : null;

  return (
    <div className={`mm ${small ? 'small' : ''}`}>
      {title && <div className="mm-title">{title}</div>}
      <div className="mm-scroll">
        <div className="mm-eq" onMouseLeave={() => !auto && setRow(null)}>
          <div className="mm-bracket">
            <div className="mm-grid" style={{ gridTemplateColumns: `repeat(${dim}, auto)` }}>
              {matrix.map((r, i) =>
                r.map((z, j) => (
                  <div key={`${i}-${j}`} onMouseEnter={() => !auto && setRow(i)}>
                    <Cell z={z} active={row === i} dim={row !== null && row !== i} />
                  </div>
                )),
              )}
            </div>
          </div>
          <span className="mm-op">×</span>
          <div className="mm-bracket">
            <div className="mm-grid" style={{ gridTemplateColumns: 'auto' }}>
              {input.map((z, i) => (
                <Cell key={i} z={z} active={row !== null} />
              ))}
            </div>
          </div>
          <span className="mm-op">=</span>
          <div className="mm-bracket out">
            <div className="mm-grid" style={{ gridTemplateColumns: 'auto' }}>
              {output.map((z, i) => (
                <div key={i} onMouseEnter={() => !auto && setRow(i)}>
                  <Cell z={z} active={row === i} dim={row !== null && row !== i} />
                </div>
              ))}
            </div>
          </div>
          {rowLabels && (
            <div className="mm-labels">
              {rowLabels.map((l, i) => (
                <div key={i} className={`mono ${row === i ? 'active' : ''}`}>
                  {l}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="mm-footer">
        {formula !== null ? (
          <span className="mono mm-formula">
            row {row! + 1}: {formula} = <b>{fmtC(output[row!], 3)}</b>
          </span>
        ) : (
          <span className="muted">Hover a row, or let it walk you through.</span>
        )}
        <button className="btn ghost sm" onClick={() => setAuto(true)} disabled={auto}>
          ▶ Explain row by row
        </button>
      </div>
    </div>
  );
}

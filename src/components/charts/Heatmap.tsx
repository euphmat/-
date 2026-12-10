import { useState } from 'react';
import { SEQ_BREAKS, SEQ_ZERO, SEQUENTIAL, seqColor } from './palette';

interface Props {
  rows: string[];
  cols: string[];
  /** values[row][col]（0〜1） */
  values: number[][];
  formatValue: (v: number) => string;
  describe: (row: string, col: string) => string;
  ariaLabel: string;
}

/** 曜日 × 時間帯などのヒートマップ（単色の濃淡・6段階） */
export function Heatmap({ rows, cols, values, formatValue, describe, ariaLabel }: Props) {
  const [active, setActive] = useState<{ r: number; c: number } | null>(null);
  const pctLabels = [0, ...SEQ_BREAKS].map((b) => Math.round(b * 100));
  return (
    <div className="heatmap-wrap">
      <div className="heatmap" role="grid" aria-label={ariaLabel} style={{ gridTemplateColumns: `40px repeat(${cols.length}, minmax(26px, 1fr))` }}>
        <div role="row" className="heatmap-row-contents">
          <span aria-hidden="true" />
          {cols.map((c) => (
            <span key={c} role="columnheader" className="heatmap-col">
              {c}
            </span>
          ))}
        </div>
        {rows.map((row, r) => (
          <div role="row" key={row} className="heatmap-row-contents">
            <span role="rowheader" className="heatmap-rowlabel">
              {row}
            </span>
            {cols.map((col, c) => {
              const v = values[r]?.[c] ?? 0;
              const on = active?.r === r && active.c === c;
              return (
                <span
                  key={col}
                  role="gridcell"
                  tabIndex={0}
                  className={`heatmap-cell ${on ? 'active' : ''}`}
                  style={{ background: seqColor(v) }}
                  aria-label={`${describe(row, col)} ${formatValue(v)}`}
                  onPointerEnter={() => setActive({ r, c })}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive({ r, c })}
                  onBlur={() => setActive(null)}
                >
                  {on && (
                    <span className="chart-tooltip heatmap-tooltip" role="status">
                      <strong className="tt-value">{formatValue(v)}</strong>
                      <span className="tt-label">{describe(row, col)}</span>
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="scale-legend" aria-label="凡例">
        <span className="muted">稼働率</span>
        <span className="scale-item">
          <span className="scale-swatch" style={{ background: SEQ_ZERO }} />0%
        </span>
        {SEQUENTIAL.map((c, i) => (
          <span key={c} className="scale-item">
            <span className="scale-swatch" style={{ background: c }} />
            {i === SEQUENTIAL.length - 1 ? `${pctLabels[i]}%〜` : `${pctLabels[i]}〜${pctLabels[i + 1]}%`}
          </span>
        ))}
      </div>
    </div>
  );
}

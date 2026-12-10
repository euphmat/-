import { useState, type ReactNode } from 'react';
import { SERIES } from './palette';

export interface BarItem {
  key: string;
  label: string;
  /** ラベルの補足（拠点名など） */
  sub?: string;
  value: number;
  tooltip: ReactNode;
}

interface Props {
  items: BarItem[];
  /** 100% に相当する値（未指定なら最大値） */
  max?: number;
  formatValue: (v: number) => string;
  ariaLabel: string;
  labelWidth?: number;
}

/** 横棒グラフ（1系列・大きい順）。行全体がホバー／フォーカスの対象 */
export function BarList({ items, max, formatValue, ariaLabel, labelWidth = 150 }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const top = max ?? Math.max(0, ...items.map((i) => i.value));
  return (
    <ul className="barlist" aria-label={ariaLabel} style={{ ['--label-w' as string]: `${labelWidth}px` }}>
      {items.map((it) => {
        const ratio = top > 0 ? Math.min(1, it.value / top) : 0;
        return (
          <li
            key={it.key}
            className={`barlist-row ${active === it.key ? 'active' : ''}`}
            tabIndex={0}
            aria-label={`${it.sub ? `${it.sub} ` : ''}${it.label} ${formatValue(it.value)}`}
            onPointerEnter={() => setActive(it.key)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(it.key)}
            onBlur={() => setActive(null)}
          >
            <span className="barlist-label" title={it.sub ? `${it.sub} ${it.label}` : it.label}>
              {it.sub && <small>{it.sub}</small>}
              {it.label}
            </span>
            <span className="barlist-track">
              <span className="barlist-bar" style={{ width: `calc((100% - 56px) * ${ratio})`, background: SERIES[0] }} />
              <span className="barlist-value num">{formatValue(it.value)}</span>
            </span>
            {active === it.key && (
              <div className="chart-tooltip barlist-tooltip" role="status">
                {it.tooltip}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

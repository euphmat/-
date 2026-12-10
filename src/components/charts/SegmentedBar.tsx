import { useState, type ReactNode } from 'react';
import { ChartTooltip } from './Tooltip';
import { useElementWidth } from './useElementWidth';

export interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
  /** ブロック上の文字色 */
  ink: string;
  tooltip: ReactNode;
}

/**
 * 1つの全体を構成比で分けた帯（tall segmented bar）。
 * 収まるブロックにだけ構成比を表示し、凡例は並び順に名前を示す。
 */
export function SegmentedBar({ segments, ariaLabel }: { segments: Segment[]; ariaLabel: string }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<string | null>(null);
  const total = segments.reduce((s, x) => s + x.value, 0);
  const visible = segments.filter((s) => s.value > 0);
  const gaps = Math.max(0, visible.length - 1) * 2;
  const widths = visible.map((s) => (total > 0 ? ((width - gaps) * s.value) / total : 0));
  const placed = visible.map((s, i) => ({
    ...s,
    w: widths[i],
    // 左端からの位置（前のブロックの幅 + 2px の隙間）
    x: widths.slice(0, i).reduce((sum, w) => sum + w + 2, 0),
    pct: total > 0 ? Math.round((s.value / total) * 100) : 0,
  }));
  const act = placed.find((p) => p.key === active);

  return (
    <div className="segbar-wrap">
      <div ref={ref} className="segbar" role="list" aria-label={ariaLabel}>
        {placed.map((p) => (
          <div
            key={p.key}
            role="listitem"
            tabIndex={0}
            className={`segbar-block ${active && active !== p.key ? 'dim' : ''}`}
            style={{ width: p.w, background: p.color, color: p.ink }}
            aria-label={`${p.label} ${p.value}件（${p.pct}%）`}
            onPointerEnter={() => setActive(p.key)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(p.key)}
            onBlur={() => setActive(null)}
          >
            {p.w >= 44 && <span>{p.pct}%</span>}
          </div>
        ))}
        {act && (
          <ChartTooltip x={act.x + act.w / 2} y={-8} containerWidth={width}>
            {act.tooltip}
          </ChartTooltip>
        )}
      </div>
      <ul className="legend segbar-legend" aria-hidden="true">
        {visible.map((s) => (
          <li key={s.key} className="legend-item">
            <span className="segbar-swatch" style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

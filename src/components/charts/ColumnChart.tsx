import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { SERIES } from './palette';
import { ChartTooltip } from './Tooltip';
import { useElementWidth } from './useElementWidth';

export interface Column {
  key: string;
  label: string;
  value: number;
  tooltip: ReactNode;
}

interface Props {
  data: Column[];
  yMax: number;
  yTicks: number[];
  formatTick: (v: number) => string;
  formatValue: (v: number) => string;
  ariaLabel: string;
  /** 値ラベルを付ける列（最大値など）。すべての列には付けない */
  labelKeys?: string[];
  height?: number;
}

const M = { top: 22, right: 12, bottom: 30, left: 44 };

/** 縦棒グラフ（1系列）。各列がホバー／フォーカスの対象 */
export function ColumnChart({ data, yMax, yTicks, formatTick, formatValue, ariaLabel, labelKeys = [], height = 220 }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const w = Math.max(0, width - M.left - M.right);
  const h = height - M.top - M.bottom;
  const band = data.length ? w / data.length : 0;
  const barW = Math.min(24, Math.max(6, band * 0.62));
  const cx = (i: number) => M.left + band * i + band / 2;
  const y = (v: number) => M.top + h - (Math.min(yMax, Math.max(0, v)) / yMax) * h;
  const last = data.length - 1;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      setActive((a) => Math.min(last, Math.max(0, a == null ? 0 : a + d)));
    } else if (e.key === 'Escape') setActive(null);
  };

  return (
    <div
      ref={ref}
      className="chart"
      tabIndex={0}
      role="group"
      aria-label={`${ariaLabel}（左右キーで各列の値を表示）`}
      onKeyDown={onKey}
      onFocus={() => setActive((a) => a ?? 0)}
      onBlur={() => setActive(null)}
    >
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${ariaLabel}: ${data.map((d) => `${d.label} ${formatValue(d.value)}`).join('、')}`}>
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + w} y1={y(t)} y2={y(t)} className={t === 0 ? 'chart-axis' : 'chart-grid'} />
              <text x={M.left - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">
                {formatTick(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const top = y(d.value);
            const bh = y(0) - top;
            const r = Math.min(4, bh);
            const x0 = cx(i) - barW / 2;
            // 先端のみ角丸（基線側は直角）
            const path =
              bh <= 0
                ? ''
                : `M${x0},${y(0)}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + barW - r}Q${x0 + barW},${top} ${x0 + barW},${top + r}V${y(0)}Z`;
            return (
              <g key={d.key}>
                <path d={path} fill={SERIES[0]} opacity={active == null || active === i ? 1 : 0.55} />
                {(labelKeys.includes(d.key) || active === i) && (
                  <text x={cx(i)} y={top - 6} className="chart-end-label" textAnchor="middle">
                    {formatValue(d.value)}
                  </text>
                )}
                <text x={cx(i)} y={height - 8} className="chart-tick" textAnchor="middle">
                  {d.label}
                </text>
                <rect
                  x={M.left + band * i}
                  y={M.top}
                  width={band}
                  height={h}
                  fill="transparent"
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(null)}
                />
              </g>
            );
          })}
        </svg>
      )}
      {active != null && data[active] && (
        <ChartTooltip x={cx(active)} y={y(data[active].value) - 22} containerWidth={width}>
          {data[active].tooltip}
        </ChartTooltip>
      )}
    </div>
  );
}

import { useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { SERIES } from './palette';
import { ChartTooltip } from './Tooltip';
import { useElementWidth } from './useElementWidth';

export interface LinePoint {
  key: string;
  /** 横軸ラベル（例: 11月） */
  label: string;
  value: number;
  /** 途中経過（当月など）。白抜きの点で示す */
  partial?: boolean;
  /** ツールチップの内容 */
  tooltip: ReactNode;
}

interface Props {
  data: LinePoint[];
  yMax: number;
  yTicks: number[];
  formatTick: (v: number) => string;
  formatValue: (v: number) => string;
  ariaLabel: string;
  height?: number;
  color?: string;
}

const M = { top: 16, right: 52, bottom: 30, left: 44 };

/** 折れ線グラフ（1系列）。ホバー／キーボードで各点の値を表示 */
export function LineChart({ data, yMax, yTicks, formatTick, formatValue, ariaLabel, height = 240, color = SERIES[0] }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const w = Math.max(0, width - M.left - M.right);
  const h = height - M.top - M.bottom;
  const step = data.length > 1 ? w / (data.length - 1) : 0;
  const x = (i: number) => M.left + (data.length > 1 ? i * step : w / 2);
  const y = (v: number) => M.top + h - (Math.min(yMax, Math.max(0, v)) / yMax) * h;
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('');
  const area = data.length ? `${line}L${x(data.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z` : '';
  const last = data.length - 1;

  const onMove = (e: ReactPointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = step > 0 ? Math.round((px - step / 2) / step) : 0;
    setActive(Math.min(last, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      setActive((a) => Math.min(last, Math.max(0, (a ?? last) + (a == null ? 0 : d))));
    } else if (e.key === 'Escape') setActive(null);
  };

  return (
    <div
      ref={ref}
      className="chart"
      tabIndex={0}
      role="group"
      aria-label={`${ariaLabel}（左右キーで各月の値を表示）`}
      onKeyDown={onKey}
      onFocus={() => setActive((a) => a ?? last)}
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
          {data.map((d, i) => (
            <text key={d.key} x={x(i)} y={height - 8} className="chart-tick" textAnchor="middle">
              {d.label}
            </text>
          ))}
          <path d={area} fill={color} opacity={0.1} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {active != null && <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + h} className="chart-crosshair" />}
          {data.map((d, i) => (
            <circle
              key={d.key}
              cx={x(i)}
              cy={y(d.value)}
              r={active === i ? 6 : 4.5}
              fill={d.partial ? '#fff' : color}
              stroke={d.partial ? color : '#fff'}
              strokeWidth={2}
            />
          ))}
          {last >= 0 && (
            <text x={x(last) + 10} y={y(data[last].value)} className="chart-end-label" dominantBaseline="middle">
              {formatValue(data[last].value)}
            </text>
          )}
          <rect
            x={M.left - step / 2}
            y={M.top}
            width={w + step}
            height={h}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}
      {active != null && data[active] && (
        <ChartTooltip x={x(active)} y={y(data[active].value) - 12} containerWidth={width}>
          {data[active].tooltip}
        </ChartTooltip>
      )}
    </div>
  );
}

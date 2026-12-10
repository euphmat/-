import type { ReactNode } from 'react';

/** グラフ内のツールチップ（親要素は position: relative） */
export function ChartTooltip({ x, y, containerWidth, children }: { x: number; y: number; containerWidth: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 90), Math.max(90, containerWidth - 90));
  return (
    <div className="chart-tooltip" style={{ left, top: y }} role="status">
      {children}
    </div>
  );
}

/** ツールチップの1行（値を強調し、名前は控えめに） */
export function TooltipRow({ color, label, value }: { color?: string; label: string; value: ReactNode }) {
  return (
    <div className="tt-row">
      {color && <span className="tt-key" style={{ background: color }} aria-hidden="true" />}
      <strong className="tt-value">{value}</strong>
      <span className="tt-label">{label}</span>
    </div>
  );
}

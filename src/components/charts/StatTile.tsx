import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  unit?: string;
  icon?: ReactNode;
  /** 前期比（表示用の文字列と増減） */
  delta?: { text: string; direction: 'up' | 'down' | 'flat'; good: boolean | null; period: string };
  testId?: string;
}

/** KPI タイル（ラベル・値・前期比） */
export function StatTile({ label, value, unit, icon, delta, testId }: Props) {
  const Icon = delta?.direction === 'up' ? TrendingUp : delta?.direction === 'down' ? TrendingDown : Minus;
  const tone = !delta || delta.good == null ? 'delta-flat' : delta.good ? 'delta-up' : 'delta-down';
  return (
    <div className="card stat-tile" data-testid={testId}>
      {icon && <div className="stat-icon">{icon}</div>}
      <div className="stat-main">
        <div className="kpi-label">{label}</div>
        <div className="stat-value">
          {value}
          {unit && <small>{unit}</small>}
        </div>
        {delta && (
          <div className="stat-delta">
            <span className={tone}>
              <Icon aria-hidden="true" />
              {delta.text}
            </span>
            <span className="muted">{delta.period}</span>
          </div>
        )}
      </div>
    </div>
  );
}

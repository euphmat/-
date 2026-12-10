import { BarChart3, Table2 } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

interface Props {
  title: string;
  /** 補足（期間・注意書きなど）。グラフと一緒に表示される */
  sub?: ReactNode;
  /** 表で見る（テーブル表示） */
  table?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** グラフのカード。すべてのグラフに「表で見る」切替を用意する */
export function ChartCard({ title, sub, table, actions, children, className }: Props) {
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  return (
    <figure className={`card chart-card ${className ?? ''}`} aria-labelledby={titleId}>
      <div className="card-header">
        <div style={{ minWidth: 0 }}>
          <h2 className="card-title" id={titleId}>
            {title}
          </h2>
          {sub && <div className="chart-sub">{sub}</div>}
        </div>
        <span className="spacer" />
        {actions}
        {table && (
          <button
            type="button"
            className="btn btn-ghost btn-sm no-print"
            onClick={() => setShowTable((v) => !v)}
            aria-pressed={showTable}
            title={showTable ? 'グラフで見る' : '表で見る'}
          >
            {showTable ? <BarChart3 /> : <Table2 />}
            <span className="hide-mobile">{showTable ? 'グラフ' : '表で見る'}</span>
          </button>
        )}
      </div>
      <div className="card-body chart-body">{showTable ? <div className="table-wrap chart-table">{table}</div> : children}</div>
    </figure>
  );
}

import { CircleHelp } from 'lucide-react';

/** 予約ブロックの凡例（タイムライン・カレンダー共通） */
export function ReservationLegend({ showFree, hint }: { showFree?: boolean; hint?: string }) {
  return (
    <div className="legend" style={{ marginTop: 12 }}>
      <span className="legend-item">
        <span className="legend-swatch sw-mine" />
        自分の予約
      </span>
      <span className="legend-item">
        <span className="legend-swatch sw-other" />
        他の予約
      </span>
      <span className="legend-item">
        <span className="legend-swatch sw-pending" />
        承認待ち
      </span>
      <span className="legend-item">
        <span className="legend-swatch sw-block" />
        メンテナンス・利用不可
      </span>
      {showFree && (
        <span className="legend-item">
          <span className="legend-swatch sw-free" />
          指定時間に空き
        </span>
      )}
      {hint && (
        <span className="hint hide-mobile" style={{ marginLeft: 'auto' }}>
          <CircleHelp /> {hint}
        </span>
      )}
    </div>
  );
}

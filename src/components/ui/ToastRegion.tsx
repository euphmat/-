import { CircleCheck, CircleX, Info, X } from 'lucide-react';
import { dismissToast, useToastStore } from './toast';

export function ToastRegion() {
  const items = useToastStore((s) => s.items);
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} data-testid="toast">
          {t.kind === 'success' ? <CircleCheck /> : t.kind === 'error' ? <CircleX /> : <Info />}
          <div style={{ minWidth: 0 }}>
            <div className="toast-title">{t.title}</div>
            {t.body && <div className="toast-body">{t.body}</div>}
          </div>
          <button type="button" className="icon-btn" aria-label="通知を閉じる" onClick={() => dismissToast(t.id)}>
            <X />
          </button>
        </div>
      ))}
    </div>
  );
}

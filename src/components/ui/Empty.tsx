import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="empty">
      {icon ?? <Inbox aria-hidden="true" />}
      <div className="empty-title">{title}</div>
      {children && <div className="text-sm">{children}</div>}
    </div>
  );
}

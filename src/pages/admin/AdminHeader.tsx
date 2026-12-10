import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useDocumentTitle } from '../../store/hooks';

/** 管理画面の見出し（パンくず「管理メニュー > 画面名」付き） */
export function AdminHeader({ title, desc, actions }: { title: string; desc?: ReactNode; actions?: ReactNode }) {
  useDocumentTitle(`${title}（管理）`);
  return (
    <>
      <nav className="breadcrumb" aria-label="パンくずリスト" style={{ marginBottom: 10 }}>
        <Link to="/admin">管理メニュー</Link>
        <ChevronRight aria-hidden="true" />
        <span aria-current="page">{title}</span>
      </nav>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          {desc && <p className="page-desc">{desc}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </>
  );
}

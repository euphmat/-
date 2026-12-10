import { House, Search } from 'lucide-react';
import { Link } from 'react-router';
import { useDocumentTitle } from '../store/hooks';

export function NotFoundPage() {
  useDocumentTitle('ページが見つかりません');
  return (
    <div className="page">
      <div className="card not-found">
        <div className="not-found-code num" aria-hidden="true">
          404
        </div>
        <h1>ページが見つかりません</h1>
        <p className="muted">URL が正しくないか、ページが移動または削除された可能性があります。</p>
        <div className="row-wrap" style={{ justifyContent: 'center' }}>
          <Link to="/" className="btn btn-primary">
            <House /> ホームへ戻る
          </Link>
          <Link to="/search" className="btn btn-secondary">
            <Search /> 会議室を探す
          </Link>
        </div>
      </div>
    </div>
  );
}

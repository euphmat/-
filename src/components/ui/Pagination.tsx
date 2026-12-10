import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (p: number) => void }) {
  if (pageCount <= 1) return null;
  const pages: (number | '…')[] = [];
  for (let p = 1; p <= pageCount; p++) {
    if (p === 1 || p === pageCount || Math.abs(p - page) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  return (
    <nav className="pagination" aria-label="ページ">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="前のページ">
        <ChevronLeft size={15} />
      </button>
      {pages.map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="muted" style={{ padding: '0 4px' }}>
            …
          </span>
        ) : (
          <button type="button" key={p} aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)}>
            {p}
          </button>
        ),
      )}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label="次のページ">
        <ChevronRight size={15} />
      </button>
    </nav>
  );
}

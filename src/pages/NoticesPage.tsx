import { ArrowLeft, CheckCheck, Megaphone, Pin } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Empty } from '../components/ui/Empty';
import { formatDate, formatDateLong, toDateStr } from '../domain/time';
import { NOTICE_CATEGORY_LABEL, type Notice, type NoticeCategory } from '../domain/types';
import { useDepartmentMap, useDocumentTitle, useNow, useUserMap } from '../store/hooks';
import { markNoticeRead, useAppStore } from '../store/store';

type Filter = 'all' | NoticeCategory | 'unread';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'すべて' },
  { key: 'unread', label: '未読' },
  { key: 'important', label: '重要' },
  { key: 'info', label: 'お知らせ' },
  { key: 'maintenance', label: 'メンテナンス' },
];

const BADGE: Record<NoticeCategory, string> = {
  important: 'badge-danger',
  info: 'badge-info',
  maintenance: 'badge-warning',
};

export function NoticesPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const notices = useAppStore((s) => s.notices);
  const reads = useAppStore((s) => s.noticeReads[s.currentUserId]);
  const users = useUserMap();
  const deps = useDepartmentMap();
  const today = toDateStr(useNow(60_000));
  const [filter, setFilter] = useState<Filter>('all');

  // 公開日を過ぎたものだけ表示（固定表示 → 新しい順）
  const published = useMemo(
    () => notices.filter((n) => n.date <= today).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date)),
    [notices, today],
  );
  const isRead = (n: Notice) => reads?.includes(n.id) ?? false;
  const list = published.filter((n) => (filter === 'all' ? true : filter === 'unread' ? !isRead(n) : n.category === filter));
  const selected = id ? published.find((n) => n.id === id) : undefined;
  const unread = published.filter((n) => !isRead(n)).length;
  useDocumentTitle(selected ? selected.title : 'お知らせ');

  useEffect(() => {
    if (selected) markNoticeRead(selected.id);
  }, [selected]);

  // 画面が広いときは、未読（なければ最新）のお知らせを最初から開いておく
  const initialId = (published.find((n) => !reads?.includes(n.id)) ?? published[0])?.id;
  useEffect(() => {
    if (id || !initialId || !window.matchMedia('(min-width: 1025px)').matches) return;
    navigate(`/notices/${initialId}`, { replace: true });
  }, [id, initialId, navigate]);

  const markAll = () => published.forEach((n) => markNoticeRead(n.id));

  return (
    <div className={`page notices-page ${id ? 'has-selection' : ''}`}>
      <div className="page-header">
        <div>
          <h1 className="page-title">お知らせ</h1>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={markAll} disabled={unread === 0}>
            <CheckCheck /> すべて既読にする
          </button>
        </div>
      </div>

      <div className="notices-layout">
        <section className="card notices-list-card" aria-label="お知らせ一覧">
          <div className="notice-filters" role="group" aria-label="絞り込み">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className="chip" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
                {f.label}
                {f.key === 'unread' && unread > 0 && <span className="chip-count">{unread}</span>}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <Empty title={filter === 'unread' ? '未読のお知らせはありません' : 'お知らせはありません'} />
          ) : (
            <ul className="notices-list">
              {list.map((n) => (
                <li key={n.id}>
                  <Link to={`/notices/${n.id}`} className={`notices-item ${n.id === selected?.id ? 'active' : ''} ${isRead(n) ? '' : 'unread'}`}>
                    <div className="notices-item-meta">
                      <span className="num">{formatDate(n.date)}</span>
                      <span className={`badge ${BADGE[n.category]}`}>{NOTICE_CATEGORY_LABEL[n.category]}</span>
                      {n.pinned && <Pin className="pin" aria-label="固定表示" />}
                      {!isRead(n) && <span className="unread-dot" aria-label="未読" />}
                    </div>
                    <div className="notices-item-title">{n.title}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <article className="card notice-detail" aria-live="polite">
          {selected ? (
            <div className="card-body">
                <button type="button" className="btn btn-ghost btn-sm only-mobile-inline" onClick={() => navigate('/notices')}>
                  <ArrowLeft /> 一覧へ戻る
                </button>
                <div className="notice-detail-meta">
                  <span className={`badge ${BADGE[selected.category]}`}>{NOTICE_CATEGORY_LABEL[selected.category]}</span>
                  <span className="muted text-sm">{formatDateLong(selected.date)}</span>
                  {selected.pinned && (
                    <span className="badge badge-neutral">
                      <Pin /> 固定表示
                    </span>
                  )}
                </div>
                <h2 className="notice-detail-title">{selected.title}</h2>
                <div className="notice-body">{selected.body}</div>
                <div className="notice-detail-foot muted text-sm">
                  掲載者：{users.get(selected.createdBy)?.name ?? '管理者'}
                  {deps.get(users.get(selected.createdBy)?.departmentId ?? '') && `（${deps.get(users.get(selected.createdBy)?.departmentId ?? '')?.name}）`}
                </div>
            </div>
          ) : (
            <Empty icon={<Megaphone />} title="お知らせを選んでください" />
          )}
        </article>
      </div>
    </div>
  );
}

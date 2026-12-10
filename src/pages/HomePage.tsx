import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Headphones, Info, LayoutList, Map as MapIcon, Megaphone, Paperclip, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { HomeHero } from '../components/home/HomeHero';
import { QuickSearch } from '../components/home/QuickSearch';
import { ReservationModal } from '../components/reservation/ReservationModal';
import { RoomPanel } from '../components/room/RoomPanel';
import { ReservationLegend } from '../components/timeline/Legend';
import { MonthHeat } from '../components/timeline/MonthHeat';
import { Timeline } from '../components/timeline/Timeline';
import { WeekGrid } from '../components/timeline/WeekGrid';
import { addDays, addMonths, formatDate, formatDateLong, formatMonth, minutesToTime2, monthOf, startOfWeek, toDateStr } from '../domain/time';
import { NOTICE_CATEGORY_LABEL } from '../domain/types';
import { useDocumentTitle, useEquipmentMap, useSiteMap, useSortedSites } from '../store/hooks';
import { useAppStore } from '../store/store';
import { matchRoom } from './roomFilter';
import { criteriaToParams, defaultCriteria, lastSite, rememberSite, type SearchCriteria } from './searchParams';

type View = 'day' | 'week' | 'month';
const BANNER_KEY = 'mrs.demoBannerClosed';

export function HomePage() {
  useDocumentTitle('ホーム');
  const navigate = useNavigate();
  const settings = useAppStore((s) => s.settings);
  const allRooms = useAppStore((s) => s.rooms);
  const index = useAppStore((s) => s.index);
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const eqMap = useEquipmentMap();

  const initial = useMemo(() => {
    const fallback = sites[0]?.id ?? 'all';
    const site = lastSite(fallback);
    return defaultCriteria(new Date(), settings, site === 'all' || siteMap.has(site) ? site : fallback);
    // 初回のみ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [criteria, setCriteria] = useState<SearchCriteria>(initial);
  const [view, setView] = useState<View>('day');
  const [selectedRoomId, setSelectedRoomId] = useState<string | undefined>();
  const [openId, setOpenId] = useState<string | null>(null);
  const [bannerClosed, setBannerClosed] = useState(() => {
    try {
      return localStorage.getItem(BANNER_KEY) === '1';
    } catch {
      return false;
    }
  });

  const update = (patch: Partial<SearchCriteria>) => {
    if (patch.site) rememberSite(patch.site);
    setCriteria((c) => ({ ...c, ...patch }));
  };

  const rooms = useMemo(() => {
    const siteOrder = new Map(sites.map((s) => [s.id, s.order]));
    return allRooms
      .filter((r) => matchRoom(r, criteria, { sites: siteMap, equipment: eqMap }))
      .sort((a, b) => (siteOrder.get(a.siteId) ?? 0) - (siteOrder.get(b.siteId) ?? 0) || a.order - b.order);
  }, [allRooms, criteria, siteMap, eqMap, sites]);

  // 選択中の会議室（未選択なら希望時間に空いている最初の部屋）
  const selectedRoom = useMemo(() => {
    const explicit = rooms.find((r) => r.id === selectedRoomId);
    if (explicit) return explicit;
    return (
      rooms.find((r) => r.status === 'active' && index.isFree({ roomId: r.id, date: criteria.date, start: criteria.start, end: criteria.end })) ?? rooms[0]
    );
  }, [rooms, selectedRoomId, index, criteria.date, criteria.start, criteria.end]);

  const reserveHref = (roomId: string, start = criteria.start, end = criteria.end, date = criteria.date) =>
    `/reserve?room=${roomId}&date=${date}&start=${minutesToTime2(start)}&end=${minutesToTime2(end)}`;

  const shiftDate = (dir: -1 | 1) => {
    const d = view === 'day' ? addDays(criteria.date, dir) : view === 'week' ? addDays(criteria.date, dir * 7) : addMonths(criteria.date, dir);
    update({ date: d });
  };

  const today = toDateStr(new Date());
  const dateLabel =
    view === 'day'
      ? formatDateLong(criteria.date)
      : view === 'week'
        ? `${formatDate(startOfWeek(criteria.date))} 〜 ${formatDate(addDays(startOfWeek(criteria.date), 6))}`
        : formatMonth(monthOf(criteria.date));

  return (
    <div className="page home">
      {!bannerClosed && (
        <div className="demo-banner" role="note">
          <Info aria-hidden="true" />
          <span>
            これはデモ環境です。右上の利用者メニューから <strong>一般利用者 / 管理者</strong> を切り替えて、「予約 → 承認」の流れを試せます。データはこのブラウザ内に保存されます。
          </span>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            style={{ marginLeft: 'auto' }}
            aria-label="お知らせを閉じる"
            onClick={() => {
              setBannerClosed(true);
              try {
                localStorage.setItem(BANNER_KEY, '1');
              } catch {
                /* noop */
              }
            }}
          >
            <X />
          </button>
        </div>
      )}

      <HomeHero />

      <QuickSearch
        criteria={criteria}
        onChange={update}
        onSubmit={() => navigate(`/search?${criteriaToParams(criteria)}`)}
        onClear={() => setCriteria(defaultCriteria(new Date(), settings, criteria.site))}
      />

      <div className="home-grid">
        <section className="card home-availability" aria-labelledby="availability-title">
          <div className="card-header">
            <h2 className="card-title" id="availability-title">
              <CalendarDays aria-hidden="true" />
              会議室の空き状況
            </h2>
            <span className="card-sub hide-mobile">{criteria.site === 'all' ? 'すべての拠点' : siteMap.get(criteria.site)?.name}・{rooms.length}室</span>
          </div>
          <div className="card-body">
            <div className="avail-toolbar">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => update({ date: today })} disabled={criteria.date === today && view === 'day'}>
                今日
              </button>
              <div className="btn-pair">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => shiftDate(-1)} aria-label="前へ">
                  <ChevronLeft />
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => shiftDate(1)} aria-label="次へ">
                  <ChevronRight />
                </button>
              </div>
              <div className="avail-date" aria-live="polite">
                {dateLabel}
              </div>
              <div className="segmented" role="group" aria-label="表示切替">
                {(['day', 'week', 'month'] as View[]).map((v) => (
                  <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>
                    {v === 'day' ? '日' : v === 'week' ? '週' : '月'}
                  </button>
                ))}
              </div>
              <Link to={`/calendar?site=${criteria.site === 'all' ? (sites[0]?.id ?? '') : criteria.site}&date=${criteria.date}`} className="btn btn-secondary btn-sm hide-mobile">
                <LayoutList /> 一覧で表示
              </Link>
            </div>
            {rooms.length === 0 ? (
              <div className="empty">
                <div className="empty-title">条件に合う会議室がありません</div>
                <div className="text-sm">検索条件を変更してください</div>
              </div>
            ) : view === 'day' ? (
              <Timeline
                rooms={rooms}
                date={criteria.date}
                selectedRoomId={selectedRoom?.id}
                onSelectRoom={setSelectedRoomId}
                highlight={{ start: criteria.start, end: criteria.end }}
                onOpenReservation={setOpenId}
                onCreate={(roomId, start, end) => navigate(reserveHref(roomId, start, end))}
                showSite={criteria.site === 'all'}
              />
            ) : view === 'week' ? (
              <WeekGrid
                rooms={rooms}
                date={criteria.date}
                onPickDay={(d, roomId) => {
                  update({ date: d });
                  if (roomId) setSelectedRoomId(roomId);
                  setView('day');
                }}
              />
            ) : (
              <MonthHeat
                rooms={rooms}
                date={criteria.date}
                onPickDay={(d) => {
                  update({ date: d });
                  setView('day');
                }}
              />
            )}
            {view === 'day' && <ReservationLegend showFree hint="空いている時間をドラッグすると、その時間で予約できます" />}
          </div>
        </section>

        <RoomPanel room={selectedRoom} reserveHref={selectedRoom ? reserveHref(selectedRoom.id) : '/search'} />

        <div className="home-bottom">
          <NoticesCard />
          <LinksCard />
        </div>
      </div>

      <ReservationModal id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function NoticesCard() {
  const notices = useAppStore((s) => s.notices);
  const reads = useAppStore((s) => s.noticeReads[s.currentUserId]);
  const today = toDateStr(new Date());
  const list = useMemo(
    () =>
      [...notices]
        .filter((n) => n.date <= today)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date))
        .slice(0, 4),
    [notices, today],
  );
  return (
    <section className="card" aria-labelledby="home-notices">
      <div className="card-header">
        <h2 className="card-title" id="home-notices">
          <Megaphone aria-hidden="true" />
          お知らせ
        </h2>
        <span className="spacer" />
        <Link to="/notices" className="link-btn">
          一覧を見る <ChevronRight />
        </Link>
      </div>
      <div className="card-body" style={{ paddingTop: 8 }}>
        <ul className="notice-list">
          {list.map((n) => (
            <li key={n.id}>
              <Link to={`/notices/${n.id}`} className="notice-item">
                <span className="notice-date num">{formatDate(n.date, false)}</span>
                {n.category !== 'info' && <span className={`badge ${n.category === 'important' ? 'badge-danger' : 'badge-warning'}`}>{NOTICE_CATEGORY_LABEL[n.category]}</span>}
                <span className="notice-title truncate">{n.title}</span>
                {!reads?.includes(n.id) && <span className="unread-dot" aria-label="未読" />}
              </Link>
            </li>
          ))}
          {list.length === 0 && <li className="muted text-sm">お知らせはありません</li>}
        </ul>
      </div>
    </section>
  );
}

function LinksCard() {
  const links = [
    { to: '/guide?tab=guide', label: '利用ガイド', icon: BookOpen, color: '#7c3aed' },
    { to: '/facilities?view=map', label: 'フロアマップ', icon: MapIcon, color: '#0b4ea2' },
    { to: '/guide?tab=rules', label: '会議室利用ルール', icon: LayoutList, color: '#0b4ea2' },
    { to: '/guide?tab=contact', label: 'お問い合わせ', icon: Headphones, color: '#7c3aed' },
  ];
  return (
    <section className="card" aria-labelledby="home-links">
      <div className="card-header">
        <h2 className="card-title" id="home-links">
          <Paperclip aria-hidden="true" />
          よく使うリンク
        </h2>
      </div>
      <div className="card-body link-grid">
        {links.map(({ to, label, icon: Icon, color }) => (
          <Link key={label} to={to} className="quick-link">
            <span className="quick-link-icon" style={{ color }}>
              <Icon aria-hidden="true" />
            </span>
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}

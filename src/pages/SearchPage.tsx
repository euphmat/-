import { Building, ChevronRight, CircleAlert, Clock, Filter, Maximize, RotateCcw, ShieldCheck, Star, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { DayBar } from '../components/room/DayBar';
import { RoomImage } from '../components/room/RoomImage';
import { DatePicker } from '../components/ui/DatePicker';
import { Spinner } from '../components/ui/Spinner';
import { EquipmentIcon } from '../components/ui/EquipmentIcon';
import { TimeSelect } from '../components/ui/TimeSelect';
import { suggestTimes, type TimeRange } from '../domain/availability';
import { addDays, floorTo, formatDateLong, formatDuration, formatRange, minutesToTime2, nowMinutes, toDateStr } from '../domain/time';
import { ROOM_TYPE_LABEL, ROOM_TYPES, type Room } from '../domain/types';
import { useDocumentTitle, useEquipmentMap, useSiteMap, useSortedSites } from '../store/hooks';
import { useSimulatedQuery } from '../store/network';
import { toggleFavorite, useAppStore } from '../store/store';
import { matchRoom } from './roomFilter';
import { criteriaToParams, defaultCriteria, lastSite, paramsToCriteria, PEOPLE_OPTIONS, rememberSite, SORT_LABEL, type SearchCriteria, type SortKey } from './searchParams';

interface ResultItem {
  room: Room;
  free: boolean;
  suggestions: TimeRange[];
}

export function SearchPage() {
  useDocumentTitle('空室検索');
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const settings = useAppStore((s) => s.settings);
  const rooms = useAppStore((s) => s.rooms);
  const index = useAppStore((s) => s.index);
  const favorites = useAppStore((s) => s.favorites[s.currentUserId]);
  const equipment = useAppStore((s) => s.equipment);
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const eqMap = useEquipmentMap();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const defaults = useMemo(() => defaultCriteria(new Date(), settings, lastSite(sites[0]?.id ?? 'all')), [settings, sites]);
  const c = useMemo(() => paramsToCriteria(params, defaults), [params, defaults]);
  const update = (patch: Partial<SearchCriteria>) => {
    if (patch.site) rememberSite(patch.site);
    setParams(criteriaToParams({ ...c, ...patch }), { replace: true });
  };

  const today = toDateStr(new Date());
  const nowM = nowMinutes(new Date());
  const duration = c.end - c.start;
  const earliest = c.date === today ? floorTo(nowM, settings.slotMinutes) : settings.openTime;
  const inPast = c.date < today || (c.date === today && c.start < earliest);

  const results = useMemo<ResultItem[]>(() => {
    const list = rooms
      .filter((r) => matchRoom(r, c, { sites: siteMap, equipment: eqMap }))
      .map((room) => {
        const free = room.status === 'active' && index.isFree({ roomId: room.id, date: c.date, start: c.start, end: c.end });
        const suggestions =
          free || room.status !== 'active'
            ? []
            : suggestTimes({ busy: index.busyRanges(room.id, c.date), desiredStart: c.start, duration, settings, earliest: c.date === today ? earliest : undefined, limit: 3 });
        return { room, free, suggestions };
      })
      .filter((x) => !c.onlyFree || x.free);
    const siteOrder = new Map(sites.map((s) => [s.id, s.order]));
    const fav = new Set(favorites ?? []);
    const cmp: Record<SortKey, (a: ResultItem, b: ResultItem) => number> = {
      recommended: (a, b) =>
        Number(b.free) - Number(a.free) ||
        (c.people ? a.room.capacity - c.people - (b.room.capacity - c.people) : 0) ||
        Number(fav.has(b.room.id)) - Number(fav.has(a.room.id)) ||
        (siteOrder.get(a.room.siteId) ?? 0) - (siteOrder.get(b.room.siteId) ?? 0) ||
        a.room.order - b.room.order,
      'capacity-desc': (a, b) => b.room.capacity - a.room.capacity || a.room.order - b.room.order,
      'capacity-asc': (a, b) => a.room.capacity - b.room.capacity || a.room.order - b.room.order,
      floor: (a, b) => (siteOrder.get(a.room.siteId) ?? 0) - (siteOrder.get(b.room.siteId) ?? 0) || a.room.floor - b.room.floor || a.room.order - b.room.order,
      name: (a, b) => a.room.name.localeCompare(b.room.name, 'ja'),
    };
    return list.sort(cmp[c.sort]);
  }, [rooms, c, siteMap, eqMap, index, duration, settings, today, earliest, sites, favorites]);

  // 条件を変えるたびに少し待ってから結果を出す（検索中は前の結果を薄く表示）
  const query = useSimulatedQuery(results, criteriaToParams(c));
  const shown = query.value;
  const loading = query.loading;
  const freeCount = shown?.filter((r) => r.free).length ?? 0;
  const filterEquipment = [...equipment].filter((e) => e.filterable).sort((a, b) => a.order - b.order);
  const activeFilterCount = c.eq.length + c.types.length + (c.people ? 1 : 0) + (c.q ? 1 : 0) + (c.onlyFree ? 1 : 0);

  const reserveHref = (roomId: string, start = c.start, end = c.end) =>
    `/reserve?room=${roomId}&date=${c.date}&start=${minutesToTime2(start)}&end=${minutesToTime2(end)}&people=${c.people || ''}`;

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="パンくずリスト" style={{ marginBottom: 10 }}>
        <Link to="/">ホーム</Link>
        <ChevronRight aria-hidden="true" />
        <span>会議室検索</span>
      </nav>
      <div className="page-header">
        <div>
          <h1 className="page-title">会議室を探す</h1>
        </div>
        <div className="page-actions only-mobile" style={{ display: 'none' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setFiltersOpen(true)}>
            <Filter /> 条件を指定{activeFilterCount ? `（${activeFilterCount}）` : ''}
          </button>
        </div>
      </div>

      <div className="search-layout">
        <aside className="card search-filters" data-open={filtersOpen} aria-label="検索条件">
          <div className="card-header bordered">
            <h2 className="card-title" style={{ fontSize: 15 }}>
              検索条件
            </h2>
            <span className="spacer" />
            <button type="button" className="link-btn" onClick={() => setParams(criteriaToParams({ ...defaults, site: c.site }), { replace: true })}>
              <RotateCcw /> クリア
            </button>
            <button type="button" className="icon-btn icon-btn-sm only-mobile" style={{ display: 'none' }} onClick={() => setFiltersOpen(false)} aria-label="閉じる">
              <X />
            </button>
          </div>
          <div className="card-body stack" style={{ gap: 16 }}>
            <label className="field">
              <span className="field-label">拠点</span>
              <select className="select" value={c.site} onChange={(e) => update({ site: e.target.value })}>
                <option value="all">すべての拠点</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="field">
              <span className="field-label">利用日時</span>
              <DatePicker value={c.date} onChange={(date) => update({ date })} min={today} max={addDays(today, 365)} ariaLabel="利用日" />
              <div className="time-range">
                <TimeSelect
                  value={c.start}
                  onChange={(start) => update({ start, end: Math.min(settings.closeTime, Math.max(c.end, start + settings.slotMinutes)) })}
                  max={settings.closeTime - settings.slotMinutes}
                  ariaLabel="開始時刻"
                />
                <span>〜</span>
                <TimeSelect value={c.end} onChange={(end) => update({ end })} min={c.start + settings.slotMinutes} ariaLabel="終了時刻" />
              </div>
              <div className="field-help">{formatDuration(duration)}</div>
            </div>
            <label className="field">
              <span className="field-label">利用人数</span>
              <select className="select" value={c.people} onChange={(e) => update({ people: Number(e.target.value) })}>
                {PEOPLE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? '指定なし' : `${n}名以上`}
                  </option>
                ))}
              </select>
            </label>
            <div className="field">
              <span className="field-label">会議室の種類</span>
              <div className="row-wrap" style={{ gap: 6 }}>
                {ROOM_TYPES.map((t) => (
                  <button
                    type="button"
                    key={t}
                    className="chip"
                    aria-pressed={c.types.includes(t)}
                    onClick={() => update({ types: c.types.includes(t) ? c.types.filter((x) => x !== t) : [...c.types, t] })}
                  >
                    {ROOM_TYPE_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="field-label" style={{ marginBottom: 6 }}>
                設備
              </legend>
              <div className="stack" style={{ gap: 8 }}>
                {filterEquipment.map((eq) => (
                  <label className="check" key={eq.id}>
                    <input type="checkbox" checked={c.eq.includes(eq.id)} onChange={(e) => update({ eq: e.target.checked ? [...c.eq, eq.id] : c.eq.filter((x) => x !== eq.id) })} />
                    {eq.filterLabel ?? eq.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field">
              <span className="field-label">キーワード</span>
              <input className="input" placeholder="会議室名・設備" value={c.q} onChange={(e) => update({ q: e.target.value })} />
            </label>
            <button type="button" className="btn btn-primary only-mobile" style={{ display: 'none' }} onClick={() => setFiltersOpen(false)}>
              {results.length}件を表示
            </button>
          </div>
        </aside>
        {filtersOpen && <div className="filters-backdrop" onClick={() => setFiltersOpen(false)} aria-hidden="true" />}

        <section className="search-results-col" aria-busy={loading}>
          <div className="results-head">
            <div aria-live="polite">
              {loading ? (
                <h2 className="results-title loading-note" style={{ fontSize: 17 }}>
                  <Spinner size="md" />
                  検索しています…
                </h2>
              ) : (
                <h2 className="results-title">
                  空室 <span className="num">{freeCount}</span>件<span className="results-total">／{shown?.length ?? 0}室</span>
                </h2>
              )}
              <div className="muted text-sm">
                {formatDateLong(c.date)} {formatRange(c.start, c.end)}
              </div>
            </div>
            <span className="spacer" />
            <label className="switch">
              <input type="checkbox" checked={c.onlyFree} onChange={(e) => update({ onlyFree: e.target.checked })} />
              <span className="switch-track" />
              <span className="text-sm">空室のみ</span>
            </label>
            <label className="row" style={{ gap: 8 }}>
              <span className="text-sm muted nowrap">並び替え</span>
              <select className="select select-sm" value={c.sort} onChange={(e) => update({ sort: e.target.value as SortKey })} style={{ width: 150 }}>
                {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
                  <option key={k} value={k}>
                    {SORT_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!loading && inPast && (
            <div className="alert alert-warning" style={{ marginBottom: 12 }}>
              <CircleAlert />
              <div>指定の時間は過ぎています。</div>
            </div>
          )}
          {!loading && !inPast && shown && shown.length > 0 && freeCount === 0 && (
            <div className="alert alert-info" style={{ marginBottom: 12 }}>
              <Clock />
              <div>この時間帯に空いている会議室はありません。</div>
            </div>
          )}

          {!shown ? (
            <ul className="result-list" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <li key={i} className="card result-item">
                  <span className="skeleton result-img" />
                  <div className="result-body stack" style={{ gap: 10 }}>
                    <span className="skeleton" style={{ width: '42%', height: 18 }} />
                    <span className="skeleton" style={{ width: '64%', height: 13 }} />
                    <span className="skeleton" style={{ width: '88%', height: 26, marginTop: 8 }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : shown.length === 0 ? (
            <div className="card">
              <div className="empty">
                <Filter aria-hidden="true" />
                <div className="empty-title">条件に合う会議室はありません</div>
                <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => setParams(criteriaToParams({ ...defaults, site: 'all' }), { replace: true })}>
                  条件をクリア
                </button>
              </div>
            </div>
          ) : (
            <ul className={`result-list${loading ? ' is-stale' : ''}`} inert={loading}>
              {shown.map(({ room, free, suggestions }) => {
                const fav = favorites?.includes(room.id) ?? false;
                return (
                  <li key={room.id} className="card result-item" data-testid={`result-${room.id}`}>
                    <Link to={`/rooms/${room.id}`} className="result-img-link" aria-label={`${room.name}の詳細`}>
                      <RoomImage room={room} className="result-img" sizes="208px" />
                    </Link>
                    <div className="result-body">
                      <div className="row" style={{ gap: 6, alignItems: 'flex-start' }}>
                        <h3 className="result-name">
                          <Link to={`/rooms/${room.id}`}>
                            {siteMap.get(room.siteId)?.name} {room.name}
                          </Link>
                        </h3>
                        <button
                          type="button"
                          className={`icon-btn icon-btn-sm fav-btn ${fav ? 'on' : ''}`}
                          onClick={() => toggleFavorite(room.id)}
                          aria-pressed={fav}
                          aria-label={fav ? 'お気に入りから外す' : 'お気に入りに追加'}
                        >
                          <Star />
                        </button>
                      </div>
                      <div className="result-specs">
                        <span>
                          <Users aria-hidden="true" /> {room.capacity}名
                        </span>
                        <span>
                          <Building aria-hidden="true" /> {room.floor}階
                        </span>
                        <span>
                          <Maximize aria-hidden="true" /> {room.area}㎡
                        </span>
                        <span className="muted">{ROOM_TYPE_LABEL[room.type]}</span>
                        {room.requiresApproval && (
                          <span className="badge badge-info">
                            <ShieldCheck /> 承認制
                          </span>
                        )}
                      </div>
                      <div className="tag-list" style={{ marginTop: 8 }}>
                        {room.equipmentIds.map((id) => {
                          const eq = eqMap.get(id);
                          return eq ? (
                            <span className="tag" key={id}>
                              <EquipmentIcon icon={eq.icon} size={12} />
                              {eq.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                      <DayBar roomId={room.id} date={c.date} window={{ start: c.start, end: c.end }} conflict={!free} />
                      {!free && suggestions.length > 0 && !inPast && (
                        <div className="row-wrap" style={{ gap: 6, marginTop: 8 }}>
                          <span className="text-sm muted">近い空き時間</span>
                          {suggestions.map((s) => (
                            <button type="button" key={s.start} className="chip" style={{ height: 28 }} onClick={() => navigate(reserveHref(room.id, s.start, s.end))}>
                              {formatRange(s.start, s.end)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="result-actions">
                      {room.status !== 'active' ? (
                        <span className="badge badge-neutral badge-lg">利用停止中</span>
                      ) : free ? (
                        <span className="badge badge-success badge-lg">空室</span>
                      ) : (
                        <span className="badge badge-danger badge-lg">予約あり</span>
                      )}
                      <Link
                        to={reserveHref(room.id)}
                        className={`btn ${free && !inPast ? 'btn-primary' : 'btn-secondary'}`}
                        aria-disabled={!free || inPast}
                        onClick={(e) => {
                          if (!free || inPast) {
                            e.preventDefault();
                            navigate(`/rooms/${room.id}?date=${c.date}`);
                          }
                        }}
                        data-testid={`reserve-${room.id}`}
                      >
                        {free && !inPast ? '予約する' : '空き状況を見る'}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

import { ArrowRight, CalendarClock, CircleCheck, DoorOpen, Users } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { roomStateAt } from '../../domain/availability';
import { formatDateLong, formatDateShort, formatRange, greeting, minutesToTime, nowMinutes, toDateStr } from '../../domain/time';
import { useCurrentUser, useNow, useRoomLabel } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { HERO_PHOTO } from '../room/roomPhotos';

export function HomeHero() {
  const user = useCurrentUser();
  const rooms = useAppStore((s) => s.rooms);
  const index = useAppStore((s) => s.index);
  const reservations = useAppStore((s) => s.reservations);
  const roomLabel = useRoomLabel();
  const now = useNow();
  const today = toDateStr(now);
  const m = nowMinutes(now);

  const stats = useMemo(() => {
    const active = rooms.filter((r) => r.status === 'active');
    let busy = 0;
    let free = 0;
    for (const room of active) {
      const st = roomStateAt(room, index, today, m);
      if (st.state === 'busy') busy++;
      else if (st.state === 'free') free++;
    }
    const todayCount = index.reservationsOn(today).filter((r) => r.status === 'confirmed' || r.status === 'pending').length;
    return { total: active.length, busy, free, todayCount };
  }, [rooms, index, today, m]);

  const next = useMemo(
    () =>
      reservations.find(
        (r) =>
          (r.organizerId === user.id || r.participantIds?.includes(user.id)) &&
          (r.status === 'confirmed' || r.status === 'pending') &&
          (r.date > today || (r.date === today && r.end > m)),
      ),
    [reservations, user.id, today, m],
  );

  const items = [
    { icon: CircleCheck, value: stats.free, label: '空き', to: '/search?site=all&free=1', tone: 'free' },
    { icon: Users, value: stats.busy, label: '利用中' },
    { icon: DoorOpen, value: stats.total, label: '会議室' },
    { icon: CalendarClock, value: stats.todayCount, label: '今日の予約' },
  ];

  return (
    <section className="hero" aria-label="ようこそ">
      <img
        className="hero-photo"
        src={HERO_PHOTO.lg}
        srcSet={`${HERO_PHOTO.sm} 960w, ${HERO_PHOTO.lg} 1920w`}
        sizes="(min-width: 1280px) 1180px, 100vw"
        alt=""
        aria-hidden="true"
        decoding="async"
      />
      <div className="hero-content">
        <div className="hero-text">
          <div className="hero-date">{formatDateLong(today)}</div>
          <h1 className="hero-title">
            {greeting(now)}、{user.name} さん
          </h1>
          {next ? (
            <Link to={`/reservations/${next.id}`} className="hero-next">
              <span className="hero-next-label">{next.date === today && next.start <= m ? '利用中' : next.status === 'pending' ? '承認待ち' : '次の予約'}</span>
              <span className="truncate">
                {next.date === today ? '今日' : formatDateShort(next.date)} {formatRange(next.start, next.end)}
                {'　'}
                {roomLabel(next.roomId)}
                {'　'}
                {next.title}
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/search" className="hero-next">
              <span className="hero-next-label">予約なし</span>
              <span>会議室を探す</span>
              <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="hero-stats" aria-label={`全拠点の状況（${minutesToTime(m)}時点）`}>
          <div className="hero-stats-title">
            全拠点の状況<span className="num">{minutesToTime(m)} 時点</span>
          </div>
          <div className="hero-stats-grid">
            {items.map(({ icon: Icon, value, label, to, tone }) => {
              const body = (
                <>
                  <Icon aria-hidden="true" />
                  <div>
                    <div className="hero-stat-value num" data-testid={`stat-${label}`}>
                      {value}
                    </div>
                    <div className="hero-stat-label">{label}</div>
                  </div>
                </>
              );
              return to ? (
                <Link key={label} to={to} className="hero-stat hero-stat-link" data-tone={tone} title="今空いている会議室を探す">
                  {body}
                </Link>
              ) : (
                <div className="hero-stat" key={label}>
                  {body}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

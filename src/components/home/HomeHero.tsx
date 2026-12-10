import { ArrowRight, CalendarClock, CircleCheck, Clock, DoorOpen } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { roomStateAt } from '../../domain/availability';
import { formatDateShort, formatRange, greeting, nowMinutes, toDateStr } from '../../domain/time';
import { useCurrentUser, useNow, useRoomLabel } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { HeroArt } from '../brand/HeroArt';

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
    { icon: DoorOpen, value: stats.total, label: '会議室数' },
    { icon: CircleCheck, value: stats.busy, label: '利用中', accent: '#4ade80' },
    { icon: Clock, value: stats.free, label: '空室' },
    { icon: CalendarClock, value: stats.todayCount, label: '本日の予約件数' },
  ];

  return (
    <section className="hero" aria-label="ようこそ">
      <HeroArt className="hero-art" />
      <div className="hero-content">
        <div className="hero-text">
          <h1 className="hero-title">
            {greeting(now)}、{user.name} さん
          </h1>
          <p className="hero-sub">快適な会議環境で、よりよいコミュニケーションを</p>
          {next ? (
            <Link to={`/reservations/${next.id}`} className="hero-next">
              <span className="hero-next-label">{next.date === today && next.start <= m ? '利用中' : '次の予約'}</span>
              <span className="truncate">
                {next.date === today ? '今日' : formatDateShort(next.date)} {formatRange(next.start, next.end)}{'\u3000'}{roomLabel(next.roomId)}「{next.title}」
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          ) : (
            <Link to="/search" className="hero-next">
              <span className="hero-next-label">予約なし</span>
              <span>今後の予約はありません。会議室を探しましょう</span>
              <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="hero-stats" aria-label="本日の利用状況（全拠点）">
          <div className="hero-stats-title">本日の利用状況（全拠点・現在）</div>
          <div className="hero-stats-grid">
            {items.map(({ icon: Icon, value, label, accent }) => (
              <div className="hero-stat" key={label}>
                <Icon aria-hidden="true" style={accent ? { color: accent } : undefined} />
                <div>
                  <div className="hero-stat-value num" data-testid={`stat-${label}`}>
                    {value}
                  </div>
                  <div className="hero-stat-label">{label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

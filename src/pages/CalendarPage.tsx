import {
  CalendarCheck2,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  Clock,
  DoorOpen,
  Gauge,
  Hourglass,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ReservationModal } from "../components/reservation/ReservationModal";
import { DatePicker } from "../components/ui/DatePicker";
import { ReservationLegend } from "../components/timeline/Legend";
import { MonthHeat } from "../components/timeline/MonthHeat";
import { TimeGrid, type GridColumn } from "../components/timeline/TimeGrid";
import { isBlocking, roomStateAt } from "../domain/availability";
import { getHolidayName, isOffDay } from "../domain/holidays";
import {
  addDays,
  addMonths,
  dayOfWeek,
  formatDate,
  formatDateLong,
  formatDateShort,
  formatMonth,
  isDateStr,
  minutesToTime,
  minutesToTime2,
  monthOf,
  nowMinutes,
  startOfWeek,
  toDateStr,
} from "../domain/time";
import type { DateStr, Room } from "../domain/types";
import {
  useCurrentUser,
  useDocumentTitle,
  useNow,
  useSiteMap,
  useSiteRooms,
  useSortedSites,
} from "../store/hooks";
import { useAppStore } from "../store/store";
import { lastSite, rememberSite } from "./searchParams";
import { useSimulatedLoad } from "../store/network";
import { Spinner } from "../components/ui/Spinner";

type View = "day" | "week" | "month";
const VIEW_LABEL: Record<View, string> = { day: "日", week: "週", month: "月" };

export function CalendarPage() {
  useDocumentTitle("利用状況（カレンダー）");
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const settings = useAppStore((s) => s.settings);
  const user = useCurrentUser();
  const now = useNow();
  const today = toDateStr(now);
  const [openId, setOpenId] = useState<string | null>(null);

  const siteParam = params.get("site");
  const fallbackSite = (() => {
    const remembered = lastSite(sites[0]?.id ?? "");
    return siteMap.has(remembered) ? remembered : (sites[0]?.id ?? "");
  })();
  const site = siteParam && siteMap.has(siteParam) ? siteParam : fallbackSite;
  const dateParam = params.get("date");
  const date = dateParam && isDateStr(dateParam) ? dateParam : today;
  const viewParam = params.get("view") as View | null;
  const view: View = viewParam && viewParam in VIEW_LABEL ? viewParam : "day";
  const rooms = useSiteRooms(site);
  const roomParam = params.get("room");
  const weekRoom =
    rooms.find((r) => r.id === roomParam) ??
    rooms.find((r) => r.status === "active") ??
    rooms[0];
  const monthRoomId = rooms.some((r) => r.id === roomParam) ? roomParam : null;
  // 日付・表示・拠点を切り替えたら、予約状況を読み込み直す間だけ仮表示にする
  const gridLoading = useSimulatedLoad(
    `${view}|${date}|${site}|${roomParam ?? ""}`,
    "read",
    { initial: true },
  );

  const update = (
    patch: Partial<Record<"site" | "date" | "view" | "room", string | null>>,
  ) => {
    const next = new URLSearchParams(params);
    if (!next.get("site")) next.set("site", site);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null) next.delete(k);
      else next.set(k, v);
    }
    if (patch.site) {
      rememberSite(patch.site);
      next.delete("room");
    }
    setParams(next, { replace: true });
  };

  const shift = (dir: -1 | 1) => {
    const d =
      view === "day"
        ? addDays(date, dir)
        : view === "week"
          ? addDays(date, dir * 7)
          : addMonths(date, dir);
    update({ date: d });
  };

  const blockedByCalendar = (d: DateStr) =>
    !settings.allowWeekendHoliday && user.role !== "admin" && isOffDay(d);

  const columns = useMemo<GridColumn[]>(() => {
    if (view === "day") {
      return rooms.map((room) => ({
        key: room.id,
        roomId: room.id,
        date,
        title: room.name,
        sub: `（${room.capacity}名）`,
        disabledReason:
          room.status !== "active"
            ? "利用停止中"
            : blockedByCalendar(date)
              ? "休日は予約できません"
              : undefined,
      }));
    }
    if (view === "week" && weekRoom) {
      const start = startOfWeek(date);
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(start, i);
        const holiday = getHolidayName(d);
        const w = dayOfWeek(d);
        return {
          key: d,
          roomId: weekRoom.id,
          date: d,
          title: formatDateShort(d),
          sub: holiday ?? (d === today ? "今日" : undefined),
          accent:
            d === today
              ? "today"
              : holiday || w === 0
                ? "holiday"
                : w === 6
                  ? "sat"
                  : undefined,
          disabledReason:
            weekRoom.status !== "active"
              ? "利用停止中"
              : blockedByCalendar(d)
                ? "休日"
                : undefined,
        } satisfies GridColumn;
      });
    }
    return [];
    // blockedByCalendar は settings と user に依存
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    view,
    rooms,
    date,
    weekRoom,
    today,
    settings.allowWeekendHoliday,
    user.role,
  ]);

  const label =
    view === "day"
      ? formatDateLong(date)
      : view === "week"
        ? `${formatDate(startOfWeek(date))} 〜 ${formatDate(addDays(startOfWeek(date), 6))}`
        : formatMonth(monthOf(date));
  const isCurrent =
    view === "day"
      ? date === today
      : view === "week"
        ? startOfWeek(date) === startOfWeek(today)
        : monthOf(date) === monthOf(today);

  const create = (roomId: string, d: DateStr, start: number, end: number) =>
    navigate(
      `/reserve?room=${roomId}&date=${d}&start=${minutesToTime2(start)}&end=${minutesToTime2(end)}`,
    );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">利用状況（カレンダー）</h1>
        </div>
        <div className="page-actions">
          <Link to={`/reports?site=${site}`} className="btn btn-secondary">
            <ChartNoAxesCombined /> 分析・レポート
          </Link>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <div className="cal-toolbar">
            <label className="cal-field">
              <span className="field-label">拠点</span>
              <select
                className="select"
                value={site}
                onChange={(e) => update({ site: e.target.value })}
                aria-label="拠点"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            {view === "week" && weekRoom && (
              <label className="cal-field">
                <span className="field-label">会議室</span>
                <select
                  className="select"
                  value={weekRoom.id}
                  onChange={(e) => update({ room: e.target.value })}
                  aria-label="会議室"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}（{r.capacity}名）
                    </option>
                  ))}
                </select>
              </label>
            )}
            {view === "month" && (
              <label className="cal-field">
                <span className="field-label">会議室</span>
                <select
                  className="select"
                  value={monthRoomId ?? ""}
                  onChange={(e) => update({ room: e.target.value || null })}
                  aria-label="会議室"
                >
                  <option value="">すべての会議室</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="cal-field">
              <span className="field-label">日付</span>
              <DatePicker
                value={date}
                onChange={(d) => update({ date: d })}
                ariaLabel="表示する日付"
              />
            </label>
            <div
              className="segmented cal-views"
              role="group"
              aria-label="表示切替"
            >
              {(Object.keys(VIEW_LABEL) as View[]).map((v) => (
                <button
                  type="button"
                  key={v}
                  aria-pressed={view === v}
                  onClick={() => update({ view: v === "day" ? null : v })}
                >
                  {VIEW_LABEL[v]}
                </button>
              ))}
            </div>
            <span className="spacer" />
            <div className="cal-nav">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => update({ date: today })}
                disabled={isCurrent}
              >
                今日
              </button>
              <div className="btn-pair">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => shift(-1)}
                  aria-label={`前の${VIEW_LABEL[view]}`}
                >
                  <ChevronLeft />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => shift(1)}
                  aria-label={`次の${VIEW_LABEL[view]}`}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </div>

          <div className="cal-title" aria-live="polite">
            <h2>{label}</h2>
            {view === "day" && getHolidayName(date) && (
              <span className="badge badge-danger">{getHolidayName(date)}</span>
            )}
            {view === "week" && weekRoom && (
              <Link to={`/rooms/${weekRoom.id}`} className="text-sm">
                {siteMap.get(weekRoom.siteId)?.name} {weekRoom.name} の詳細
              </Link>
            )}
          </div>

          {view !== "month" && (
            <DayStats
              rooms={view === "day" ? rooms : weekRoom ? [weekRoom] : []}
              dates={columns.map((c) => c.date)}
              now={now}
            />
          )}

          <div className="cal-body" aria-busy={gridLoading}>
            {gridLoading && (
              <div className="cal-loading" role="status">
                <Spinner size="md" />
                <span>予約状況を読み込んでいます…</span>
              </div>
            )}
            {rooms.length === 0 ? (
              <div className="empty">
                <div className="empty-title">この拠点に会議室はありません</div>
              </div>
            ) : view === "month" ? (
              <>
                <MonthHeat
                  rooms={
                    monthRoomId
                      ? rooms.filter((r) => r.id === monthRoomId)
                      : rooms
                  }
                  date={date}
                  onPickDay={(d) => update({ date: d, view: null })}
                />
                <p className="hint" style={{ marginTop: 8 }}>
                  数値は稼働率（{minutesToTime(settings.coreStart)}〜
                  {minutesToTime(settings.coreEnd)}
                  ）と予約件数。日付をクリックでその日の表示へ
                </p>
              </>
            ) : (
              <>
                <TimeGrid
                  columns={columns}
                  onOpenReservation={setOpenId}
                  onCreate={create}
                  ariaLabel={
                    view === "day"
                      ? `${formatDateLong(date)}の会議室の予約状況`
                      : `${weekRoom?.name ?? ""}の週間予約状況`
                  }
                  scrollKey={`${view}-${date}-${site}`}
                  minColWidth={view === "day" ? 112 : 120}
                />
                <ReservationLegend hint="空き時間をクリック・ドラッグして予約" />
              </>
            )}
          </div>
        </div>
      </div>
      <ReservationModal id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

/** 表示中の範囲の稼働状況（予約件数・コアタイム稼働率・空室・承認待ち） */
function DayStats({
  rooms,
  dates: rawDates,
  now,
}: {
  rooms: Room[];
  dates: DateStr[];
  now: Date;
}) {
  const index = useAppStore((s) => s.index);
  const dates = [...new Set(rawDates)];
  const settings = useAppStore((s) => s.settings);
  const today = toDateStr(now);
  const active = rooms.filter((r) => r.status === "active");
  const roomIds = new Set(rooms.map((r) => r.id));
  const businessDates = dates.filter((d) => !isOffDay(d));
  let count = 0;
  let pending = 0;
  let used = 0;
  const hourLoad = new Map<number, number>();
  for (const d of dates) {
    for (const r of index.reservationsOn(d)) {
      if (!roomIds.has(r.roomId) || !isBlocking(r)) continue;
      count++;
      if (r.status === "pending") pending++;
      if (!isOffDay(d))
        used += Math.max(
          0,
          Math.min(r.end, settings.coreEnd) -
            Math.max(r.start, settings.coreStart),
        );
      for (let h = Math.floor(r.start / 60); h * 60 < r.end; h++)
        hourLoad.set(h, (hourLoad.get(h) ?? 0) + 1);
    }
  }
  const capacity =
    (settings.coreEnd - settings.coreStart) *
    active.length *
    businessDates.length;
  const util = capacity > 0 ? Math.round((used / capacity) * 100) : null;
  const peak = [...hourLoad.entries()].sort(
    (a, b) => b[1] - a[1] || a[0] - b[0],
  )[0];
  const showNow = dates.includes(today) && dates.length === 1;
  const freeNow = showNow
    ? active.filter(
        (r) => roomStateAt(r, index, today, nowMinutes(now)).state === "free",
      ).length
    : 0;

  return (
    <div className="cal-stats">
      <div className="cal-stat">
        <CalendarCheck2 aria-hidden="true" />
        <div>
          <div className="cal-stat-label">予約件数</div>
          <div className="cal-stat-value num">
            {count}
            <small>件</small>
          </div>
        </div>
      </div>
      <div className="cal-stat">
        <Gauge aria-hidden="true" />
        <div>
          <div className="cal-stat-label">
            稼働率（{minutesToTime(settings.coreStart)}〜
            {minutesToTime(settings.coreEnd)}）
          </div>
          <div className="cal-stat-value num">
            {util == null ? (
              "—"
            ) : (
              <>
                {util}
                <small>%</small>
              </>
            )}
          </div>
        </div>
      </div>
      {showNow ? (
        <div className="cal-stat">
          <DoorOpen aria-hidden="true" />
          <div>
            <div className="cal-stat-label">現在の空室</div>
            <div className="cal-stat-value num">
              {freeNow}
              <small>/ {active.length}室</small>
            </div>
          </div>
        </div>
      ) : (
        <div className="cal-stat">
          <Clock aria-hidden="true" />
          <div>
            <div className="cal-stat-label">最も混む時間帯</div>
            <div className="cal-stat-value num">
              {peak ? `${peak[0]}:00台` : "—"}
            </div>
          </div>
        </div>
      )}
      <div className="cal-stat">
        <Hourglass aria-hidden="true" />
        <div>
          <div className="cal-stat-label">承認待ち</div>
          <div className={`cal-stat-value num ${pending ? "warn" : ""}`}>
            {pending}
            <small>件</small>
          </div>
        </div>
      </div>
    </div>
  );
}

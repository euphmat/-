import { useMemo } from 'react';
import {
  departmentStats,
  hourlyHeatmap,
  monthlyTrend,
  monthRange,
  periodStats,
  roomStats,
  typeBreakdown,
  type DepartmentStat,
  type Heatmap,
  type MonthPoint,
  type PeriodStats,
  type RoomStat,
  type TypeStat,
} from '../../domain/stats';
import { addDays, addMonthStr, diffDays, monthEnd, monthStart, type MonthStr } from '../../domain/time';
import type { DateStr, Room } from '../../domain/types';
import { useAppStore } from '../../store/store';

export interface ReportData {
  rooms: Room[];
  from: DateStr;
  to: DateStr;
  partial: boolean;
  /** 比較対象（前月。当月集計中は前月の同じ日数） */
  prevFrom: DateStr;
  prevTo: DateStr;
  cur: PeriodStats;
  prev: PeriodStats;
  trend: MonthPoint[];
  roomRows: RoomStat[];
  deptRows: DepartmentStat[];
  types: TypeStat[];
  heat: Heatmap;
}

/** レポート画面の集計（拠点・対象月で絞り込み） */
export function useReportData(site: string, month: MonthStr, today: DateStr): ReportData {
  const reservations = useAppStore((s) => s.reservations);
  const allRooms = useAppStore((s) => s.rooms);
  const users = useAppStore((s) => s.users);
  const departments = useAppStore((s) => s.departments);
  const settings = useAppStore((s) => s.settings);

  return useMemo(() => {
    const rooms = allRooms.filter((r) => site === 'all' || r.siteId === site);
    const { from, to, partial } = monthRange(month, today);
    const pm = addMonthStr(month, -1);
    const prevFrom = monthStart(pm);
    const prevTo = partial ? minDate(monthEnd(pm), addDays(prevFrom, diffDays(from, to))) : monthEnd(pm);
    return {
      rooms,
      from,
      to,
      partial,
      prevFrom,
      prevTo,
      cur: periodStats(reservations, rooms, from, to, settings),
      prev: periodStats(reservations, rooms, prevFrom, prevTo, settings),
      trend: monthlyTrend(reservations, rooms, month, 6, settings, today),
      roomRows: roomStats(reservations, rooms, from, to, settings),
      deptRows: departmentStats(reservations, rooms, users, departments, from, to),
      types: typeBreakdown(reservations, rooms, from, to),
      heat: hourlyHeatmap(reservations, rooms, from, to, settings),
    };
  }, [reservations, allRooms, users, departments, settings, site, month, today]);
}

function minDate(a: DateStr, b: DateStr): DateStr {
  return a < b ? a : b;
}

export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;
export const hours = (minutes: number) => `${(minutes / 60).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}時間`;

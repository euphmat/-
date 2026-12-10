import { addDays, ceilTo, isDateStr, minutesToTime2, nowMinutes, timeToMinutes, toDateStr } from '../domain/time';
import { ROOM_TYPES, type DateStr, type RoomType, type Settings } from '../domain/types';

export type SortKey = 'recommended' | 'capacity-desc' | 'capacity-asc' | 'floor' | 'name';

export const SORT_LABEL: Record<SortKey, string> = {
  recommended: 'おすすめ順',
  'capacity-desc': '定員の多い順',
  'capacity-asc': '定員の少ない順',
  floor: 'フロア順',
  name: '名前順',
};

export interface SearchCriteria {
  site: string; // 'all' または拠点 ID
  date: DateStr;
  start: number;
  end: number;
  people: number; // 0 = 指定なし
  q: string;
  eq: string[];
  types: RoomType[];
  onlyFree: boolean;
  sort: SortKey;
}

const SITE_KEY = 'mrs.lastSite';

export function rememberSite(site: string) {
  try {
    localStorage.setItem(SITE_KEY, site);
  } catch {
    /* noop */
  }
}

export function lastSite(fallback: string): string {
  try {
    return localStorage.getItem(SITE_KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

/** 現在時刻から次の予約候補（30分単位・既定の利用時間） */
export function nextSlot(now: Date, settings: Settings): { date: DateStr; start: number; end: number } {
  let date = toDateStr(now);
  let start = ceilTo(nowMinutes(now), 30);
  if (start < settings.openTime) start = Math.max(settings.openTime, 9 * 60);
  if (start + settings.defaultDuration > settings.closeTime) {
    date = addDays(date, 1);
    start = Math.max(settings.openTime, 10 * 60);
  }
  return { date, start, end: Math.min(settings.closeTime, start + settings.defaultDuration) };
}

export function defaultCriteria(now: Date, settings: Settings, site: string): SearchCriteria {
  const slot = nextSlot(now, settings);
  return { site, ...slot, people: 0, q: '', eq: [], types: [], onlyFree: false, sort: 'recommended' };
}

export function criteriaToParams(c: SearchCriteria): string {
  const p = new URLSearchParams();
  p.set('site', c.site);
  p.set('date', c.date);
  p.set('start', minutesToTime2(c.start));
  p.set('end', minutesToTime2(c.end));
  if (c.people) p.set('people', String(c.people));
  if (c.q.trim()) p.set('q', c.q.trim());
  if (c.eq.length) p.set('eq', c.eq.join(','));
  if (c.types.length) p.set('type', c.types.join(','));
  if (c.onlyFree) p.set('free', '1');
  if (c.sort !== 'recommended') p.set('sort', c.sort);
  return p.toString();
}

export function paramsToCriteria(p: URLSearchParams, defaults: SearchCriteria): SearchCriteria {
  const date = p.get('date');
  const startRaw = timeToMinutes(p.get('start') ?? '');
  const endRaw = timeToMinutes(p.get('end') ?? '');
  const start = Number.isFinite(startRaw) ? startRaw : defaults.start;
  const end = Number.isFinite(endRaw) && endRaw > start ? endRaw : Number.isFinite(startRaw) ? start + 60 : defaults.end;
  const people = Number(p.get('people') ?? 0);
  const sort = p.get('sort') as SortKey | null;
  return {
    site: p.get('site') ?? defaults.site,
    date: date && isDateStr(date) ? date : defaults.date,
    start,
    end,
    people: Number.isFinite(people) && people > 0 ? people : 0,
    q: p.get('q') ?? '',
    eq: (p.get('eq') ?? '').split(',').filter(Boolean),
    types: (p.get('type') ?? '').split(',').filter((t): t is RoomType => (ROOM_TYPES as string[]).includes(t)),
    onlyFree: p.get('free') === '1',
    sort: sort && sort in SORT_LABEL ? sort : 'recommended',
  };
}

export const PEOPLE_OPTIONS = [0, 2, 4, 6, 8, 10, 12, 20, 30];

import { ROOM_TYPE_LABEL, type Equipment, type Room, type Site } from '../domain/types';
import type { SearchCriteria } from './searchParams';

export function normalizeText(s: string): string {
  return s.toLowerCase().normalize('NFKC').replace(/\s+/g, '');
}

export function roomHaystack(room: Room, site: Site | undefined, eq: Map<string, Equipment>): string {
  return normalizeText(
    [site?.name, room.name, ROOM_TYPE_LABEL[room.type], `${room.floor}階`, `${room.capacity}名`, room.description, ...room.equipmentIds.map((id) => eq.get(id)?.name)]
      .filter(Boolean)
      .join(' '),
  );
}

/** 検索条件（拠点・人数・種別・設備・フリーワード）に合う会議室か */
export function matchRoom(
  room: Room,
  c: Pick<SearchCriteria, 'site' | 'people' | 'types' | 'eq' | 'q'>,
  ctx: { sites: Map<string, Site>; equipment: Map<string, Equipment> },
): boolean {
  if (c.site !== 'all' && room.siteId !== c.site) return false;
  if (c.people && room.capacity < c.people) return false;
  if (c.types.length && !c.types.includes(room.type)) return false;
  if (c.eq.length && !c.eq.every((id) => room.equipmentIds.includes(id))) return false;
  const q = normalizeText(c.q);
  if (q) {
    const hay = roomHaystack(room, ctx.sites.get(room.siteId), ctx.equipment);
    // スペース区切りの AND 検索
    const terms = c.q
      .normalize('NFKC')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (!terms.every((t) => hay.includes(t))) return false;
  }
  return true;
}

import { DEFAULT_SETTINGS } from '../data/masters';
import type { Block, Reservation, Room } from './types';

export const settings = { ...DEFAULT_SETTINGS };

export const roomA: Room = {
  id: 'a', siteId: 's1', name: '会議室A', type: 'meeting', capacity: 8, floor: 3, area: 20,
  equipmentIds: ['monitor'], requiresApproval: false, status: 'active', order: 1,
};
export const roomB: Room = { ...roomA, id: 'b', name: '会議室B', capacity: 6, order: 2 };
export const roomC: Room = { ...roomA, id: 'c', name: '会議室C', capacity: 12, order: 3 };
export const roomOther: Room = { ...roomA, id: 'x', siteId: 's2', name: '別拠点', order: 4 };

let n = 0;
export function res(p: Partial<Reservation> & Pick<Reservation, 'roomId' | 'date' | 'start' | 'end'>): Reservation {
  n += 1;
  return {
    id: `r${n}`,
    title: '会議',
    attendees: 4,
    organizerId: 'u1',
    status: 'confirmed',
    createdAt: '2026-12-01T00:00:00.000Z',
    createdBy: 'u1',
    ...p,
  };
}

export function block(p: Partial<Block> & Pick<Block, 'roomId' | 'date' | 'start' | 'end'>): Block {
  n += 1;
  return { id: `b${n}`, reason: '点検', createdBy: 'u1', createdAt: '2026-12-01T00:00:00.000Z', ...p };
}

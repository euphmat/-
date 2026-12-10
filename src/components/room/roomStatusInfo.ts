import type { RoomNowState } from '../../domain/availability';
import { minutesToTime } from '../../domain/time';
import type { Settings } from '../../domain/types';

export type RoomTone = 'free' | 'busy' | 'blocked' | 'closed';

export interface RoomStatusInfo {
  tone: RoomTone;
  label: string;
  /** 補足（次の予約・終了時刻など。短い表記） */
  sub: string;
  /** 文章での説明（カード・一覧用） */
  detail: string;
}

/** 会議室の「ある時点の状態」を表示用の文言に変換 */
export function roomStatusInfo(state: RoomNowState, minute: number, settings: Pick<Settings, 'openTime' | 'closeTime'>): RoomStatusInfo {
  switch (state.state) {
    case 'suspended':
      return { tone: 'blocked', label: '利用停止', sub: '利用停止中', detail: '現在ご利用いただけません' };
    case 'blocked':
      return {
        tone: 'blocked',
        label: 'メンテナンス',
        sub: `${minutesToTime(state.block.end)}まで`,
        detail: `${minutesToTime(state.block.end)}まで利用停止（${state.block.reason}）`,
      };
    case 'busy':
      return { tone: 'busy', label: '使用中', sub: `${minutesToTime(state.current.end)}まで`, detail: `${minutesToTime(state.current.end)}まで使用中` };
    case 'free':
      if (minute < settings.openTime || minute >= settings.closeTime) {
        const hours = `${minutesToTime(settings.openTime)}〜${minutesToTime(settings.closeTime)}`;
        return { tone: 'closed', label: '時間外', sub: `利用時間 ${hours}`, detail: `利用時間外です（${hours}）` };
      }
      return state.next
        ? { tone: 'free', label: '空室', sub: `次の予約 ${minutesToTime(state.next.start)}〜`, detail: `${minutesToTime(state.next.start)}まで空いています` }
        : { tone: 'free', label: '空室', sub: 'この後の予約なし', detail: 'この後の予約はありません' };
  }
}

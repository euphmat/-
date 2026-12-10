import type { PickResult } from '../../domain/availability';
import { toast } from '../ui/toast';

/** タイムライン操作で予約時間を決められなかった理由を通知 */
export function notifyPickError(reason: Extract<PickResult, { ok: false }>['reason']) {
  if (reason === 'past') toast.info('過去の時間は予約できません');
  else if (reason === 'busy') toast.info('この時間は予約済みです', '空いている時間帯を選択してください');
  else toast.info('空き時間が短すぎます', '別の時間帯を選択してください');
}

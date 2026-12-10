import { reservationToIcs } from '../../domain/ics';
import { downloadBlob } from '../../domain/csv';
import { formatDate, formatRange, toDateStr } from '../../domain/time';
import type { Reservation } from '../../domain/types';
import { approveReservations, cancelReservation, rejectReservation, useAppStore, type CancelScope } from '../../store/store';
import { confirmDialog } from '../ui/confirm';
import { toast } from '../ui/toast';

/** キャンセル確認 → 実行。繰り返し予約は範囲を選べる */
export async function cancelWithConfirm(r: Reservation): Promise<boolean> {
  const state = useAppStore.getState();
  const today = toDateStr(new Date());
  const seriesCount = r.seriesId
    ? state.reservations.filter((x) => x.seriesId === r.seriesId && (x.status === 'confirmed' || x.status === 'pending') && x.date >= today).length
    : 0;
  const res = await confirmDialog({
    title: '予約をキャンセルしますか？',
    message: `${r.title}\n${formatDate(r.date)} ${formatRange(r.start, r.end)}`,
    confirmLabel: 'キャンセルする',
    cancelLabel: '戻る',
    danger: true,
    input: { label: 'キャンセル理由（任意）', placeholder: '例: 日程変更のため' },
    choices:
      seriesCount > 1
        ? [
            { value: 'single', label: 'この予約のみ' },
            { value: 'following', label: 'この予約以降のすべて', description: '同じ繰り返し予約のうち、この日以降をキャンセルします' },
            { value: 'series', label: '繰り返し予約のすべて', description: `今後の予約 ${seriesCount}件をキャンセルします` },
          ]
        : undefined,
    defaultChoice: 'single',
  });
  if (!res.confirmed) return false;
  const result = cancelReservation(r.id, (res.choice as CancelScope) ?? 'single', res.value);
  if (result.ok) {
    toast.success('予約をキャンセルしました', result.value > 1 ? `${result.value}件の予約をキャンセルしました` : `${r.title}（${formatDate(r.date)}）`);
    return true;
  }
  toast.error('キャンセルできませんでした', result.error);
  return false;
}

export function approveWithToast(ids: string[]): boolean {
  const result = approveReservations(ids);
  if (result.ok) {
    toast.success(`${result.value}件の予約を承認しました`, '予約者に通知しました');
    return true;
  }
  toast.error('承認できませんでした', result.error);
  return false;
}

export async function rejectWithConfirm(r: Reservation): Promise<boolean> {
  const res = await confirmDialog({
    title: '予約申請を却下しますか？',
    message: `${r.title}\n${formatDate(r.date)} ${formatRange(r.start, r.end)}`,
    confirmLabel: '却下する',
    danger: true,
    input: { label: '却下理由（予約者に通知されます）', placeholder: '例: 同時間帯に全社行事が予定されているため', required: true },
  });
  if (!res.confirmed) return false;
  const result = rejectReservation(r.id, res.value);
  if (result.ok) {
    toast.success('予約申請を却下しました', '予約者に通知しました');
    return true;
  }
  toast.error('却下できませんでした', result.error);
  return false;
}

export function downloadIcs(r: Reservation, location: string, organizer: string) {
  const ics = reservationToIcs(r, { location, organizer, description: r.note });
  downloadBlob(`${r.date}_${r.title.replace(/[\\/:*?"<>|]/g, '_')}.ics`, new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  toast.info('カレンダー用ファイル（.ics）をダウンロードしました', 'Outlook や Google カレンダーに取り込めます');
}

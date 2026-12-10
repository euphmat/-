import { reservationToIcs } from '../../domain/ics';
import { downloadBlob } from '../../domain/csv';
import { formatDate, formatRange, toDateStr } from '../../domain/time';
import type { Reservation } from '../../domain/types';
import { request } from '../../store/network';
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
  let done = false;
  await confirmDialog({
    title: '予約をキャンセルしますか？',
    message: `${r.title}\n${formatDate(r.date)} ${formatRange(r.start, r.end)}`,
    confirmLabel: 'キャンセルする',
    cancelLabel: '戻る',
    busyLabel: 'キャンセルしています…',
    danger: true,
    input: { label: '理由（任意）', placeholder: '例: 日程変更のため' },
    choices:
      seriesCount > 1
        ? [
            { value: 'single', label: 'この予約のみ' },
            { value: 'following', label: 'この日以降すべて' },
            { value: 'series', label: '繰り返し予約すべて', description: `今後の${seriesCount}件` },
          ]
        : undefined,
    defaultChoice: 'single',
    onConfirm: async ({ value, choice }) => {
      const result = await request(() => cancelReservation(r.id, (choice as CancelScope) ?? 'single', value));
      if (result.ok) {
        toast.success('予約をキャンセルしました', result.value > 1 ? `${result.value}件` : `${r.title}（${formatDate(r.date)}）`);
        done = true;
      } else {
        toast.error('キャンセルできませんでした', result.error);
      }
    },
  });
  return done;
}

export async function approveWithToast(ids: string[]): Promise<boolean> {
  const result = await request(() => approveReservations(ids));
  if (result.ok) {
    toast.success(`${result.value}件を承認しました`, '予約者に通知しました');
    return true;
  }
  toast.error('承認できませんでした', result.error);
  return false;
}

export async function rejectWithConfirm(r: Reservation): Promise<boolean> {
  let done = false;
  await confirmDialog({
    title: '申請を却下しますか？',
    message: `${r.title}\n${formatDate(r.date)} ${formatRange(r.start, r.end)}`,
    confirmLabel: '却下する',
    busyLabel: '却下しています…',
    danger: true,
    input: { label: '却下の理由（予約者に通知されます）', placeholder: '例: 同じ時間に全社行事があるため', required: true },
    onConfirm: async ({ value }) => {
      const result = await request(() => rejectReservation(r.id, value));
      if (result.ok) {
        toast.success('申請を却下しました', '予約者に通知しました');
        done = true;
      } else {
        toast.error('却下できませんでした', result.error);
      }
    },
  });
  return done;
}

export function downloadIcs(r: Reservation, location: string, organizer: string) {
  const ics = reservationToIcs(r, { location, organizer, description: r.note });
  downloadBlob(`${r.date}_${r.title.replace(/[\\/:*?"<>|]/g, '_')}.ics`, new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  toast.info('カレンダー用ファイル（.ics）を保存しました', '予定表アプリに取り込めます');
}

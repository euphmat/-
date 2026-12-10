import type { Conflict, DayIndex } from './availability';
import { isOffDay } from './holidays';
import { diffDays, floorTo, formatDuration, minutesToTime, nowMinutes, overlaps, toDateStr } from './time';
import { isDateStr } from './time';
import type { DateStr, Minutes, Reservation, Room, Settings } from './types';

export interface ReservationInput {
  roomId: string;
  date: DateStr;
  start: Minutes;
  end: Minutes;
  title: string;
  attendees: number;
  organizerId: string;
}

export type ReservationField = 'room' | 'date' | 'time' | 'title' | 'attendees';

export type FieldErrors = Partial<Record<ReservationField, string>>;

export interface ValidationResult {
  ok: boolean;
  errors: FieldErrors;
  conflicts: Conflict[];
  warnings: string[];
}

export interface ValidationContext {
  room: Room | undefined;
  settings: Settings;
  index: DayIndex;
  now: Date;
  /** 管理者は日数・曜日・利用時間の上限を超えて予約できる */
  isAdmin: boolean;
  /** 変更時の元の予約 */
  editing?: Reservation;
  /** 予約者のほかの予約との重複チェック用 */
  organizerReservations?: Reservation[];
}

export const TITLE_MAX = 60;

export function validateReservation(input: ReservationInput, ctx: ValidationContext): ValidationResult {
  const errors: FieldErrors = {};
  const warnings: string[] = [];
  let conflicts: Conflict[] = [];
  const { room, settings, now, isAdmin, editing } = ctx;
  const today = toDateStr(now);

  // 会議室
  if (!room) {
    errors.room = '会議室を選択してください';
  } else if (room.status !== 'active') {
    errors.room = 'この会議室は現在利用停止中のため予約できません';
  }

  // 会議名
  const title = input.title.trim();
  if (!title) errors.title = '会議名を入力してください';
  else if (title.length > TITLE_MAX) errors.title = `会議名は${TITLE_MAX}文字以内で入力してください`;

  // 日付
  if (!isDateStr(input.date)) {
    errors.date = '利用日を正しく入力してください';
  } else {
    const unchangedDate = editing && editing.date === input.date;
    if (input.date < today && !unchangedDate) {
      errors.date = '過去の日付は予約できません';
    } else if (!isAdmin && diffDays(today, input.date) > settings.maxAdvanceDays) {
      errors.date = `予約できるのは${settings.maxAdvanceDays}日先までです`;
    } else if (!isAdmin && !settings.allowWeekendHoliday && isOffDay(input.date)) {
      errors.date = '土日・祝日は予約できません（必要な場合は管理者へご相談ください）';
    }
  }

  // 時間
  const { start, end } = input;
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    errors.time = '利用時間を選択してください';
  } else if (end <= start) {
    errors.time = '終了時刻は開始時刻より後にしてください';
  } else if (start < settings.openTime || end > settings.closeTime) {
    errors.time = `予約できる時間帯は ${minutesToTime(settings.openTime)}〜${minutesToTime(settings.closeTime)} です`;
  } else if (start % settings.slotMinutes !== 0 || end % settings.slotMinutes !== 0) {
    errors.time = `開始・終了時刻は${settings.slotMinutes}分単位で指定してください`;
  } else if (!isAdmin && end - start > settings.maxDurationMinutes) {
    errors.time = `1回の利用は最大${formatDuration(settings.maxDurationMinutes)}までです`;
  } else if (!errors.date && input.date === today) {
    const nowMin = nowMinutes(now);
    const startUnchanged = editing && editing.date === input.date && editing.start === start;
    if (!startUnchanged && start < floorTo(nowMin, settings.slotMinutes)) {
      errors.time = '過去の時刻は予約できません';
    } else if (end <= nowMin) {
      errors.time = '終了時刻が過去になっています';
    }
  }

  // 人数
  if (!Number.isInteger(input.attendees) || input.attendees < 1) {
    errors.attendees = '利用人数を入力してください';
  } else if (room && input.attendees > room.capacity) {
    errors.attendees = `定員（${room.capacity}名）を超えています`;
  }

  // 重複
  if (room && !errors.date && !errors.time && !errors.room) {
    conflicts = ctx.index.conflicts({
      roomId: room.id,
      date: input.date,
      start,
      end,
      excludeId: editing?.id,
    });
    if (conflicts.length > 0) {
      errors.time = conflicts.some((c) => c.kind === 'block')
        ? 'この時間帯は利用停止（メンテナンス）が設定されています'
        : 'この時間帯は既に予約が入っています';
    }
  }

  // 注意喚起（予約は可能）
  if (room && !errors.attendees && room.capacity >= 20 && input.attendees > 0 && input.attendees <= room.capacity / 4) {
    warnings.push(`少人数（${input.attendees}名）でのご利用です。より小さな会議室もご検討ください。`);
  }
  if (ctx.organizerReservations && !errors.time && !errors.date) {
    const dup = ctx.organizerReservations.find(
      (r) =>
        r.id !== editing?.id &&
        r.date === input.date &&
        (r.status === 'confirmed' || r.status === 'pending') &&
        overlaps(start, end, r.start, r.end),
    );
    if (dup) {
      warnings.push(
        `予約者には同じ時間帯に別の予約「${dup.title}」（${minutesToTime(dup.start)}〜${minutesToTime(dup.end)}）があります。`,
      );
    }
  }

  return { ok: Object.keys(errors).length === 0, errors, conflicts, warnings };
}

/** 予約が変更・キャンセル可能か（終了済みは不可） */
export function isEditable(r: Reservation, now: Date): boolean {
  if (r.status === 'cancelled' || r.status === 'rejected') return false;
  const today = toDateStr(now);
  if (r.date < today) return false;
  if (r.date === today && r.end <= nowMinutes(now)) return false;
  return true;
}

/** 予約が終了しているか */
export function isPast(r: Pick<Reservation, 'date' | 'end'>, now: Date): boolean {
  const today = toDateStr(now);
  return r.date < today || (r.date === today && r.end <= nowMinutes(now));
}

/** 予約が開催中か */
export function isOngoing(r: Pick<Reservation, 'date' | 'start' | 'end'>, now: Date): boolean {
  const m = nowMinutes(now);
  return r.date === toDateStr(now) && r.start <= m && m < r.end;
}

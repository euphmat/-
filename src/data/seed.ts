import { isOffDay } from '../domain/holidays';
import { addDays, addMonths, dayOfWeek, diffDays, eachDay, minutesToTime, monthOf, monthStart, nowMinutes, overlaps, pad2, toDateStr } from '../domain/time';
import type {
  AppData,
  AppNotification,
  Block,
  DateStr,
  Notice,
  OperationLog,
  Purpose,
  Reservation,
  Room,
  RoomType,
  User,
} from '../domain/types';
import { DEFAULT_SETTINGS, DEFAULT_USER_ID, DEMO_GENERAL_USER_ID, DEPARTMENTS, EQUIPMENT, ROOMS, SITES, USERS } from './masters';
import { createRng, type Rng } from './rng';

/** デモデータの乱数シード（同じ日に生成すれば毎回同じデータになる） */
const SEED = 20251015;

export const SCHEMA_VERSION = 1;

const TITLES: Record<RoomType, string[]> = {
  meeting: [
    '定例会議', '週次ミーティング', '企画会議', 'プロジェクト定例', '進捗確認', '1on1', '部内ミーティング', '予算検討会',
    'キックオフ', '振り返り会', '営業戦略会議', '開発MTG', '設計レビュー', '採用面接', '勉強会', '業務改善検討',
    '契約内容確認', '顧客提案準備', '四半期レビュー', '新規案件打合せ', 'システム打合せ', '月次報告会',
  ],
  large: ['全社説明会', '部門会議', '役員会', '経営会議', '新入社員研修', '社内勉強会', '期初キックオフ', 'セミナー', '全体朝会', '安全衛生委員会'],
  reception: ['お客様来社', '商談', '来客対応', '取引先打合せ', '採用面接', '契約締結', 'パートナー面談', '個別面談'],
  booth: ['Web会議', 'オンライン商談', 'Web面接', 'オンライン研修受講', 'リモート打合せ', '電話会議'],
  space: ['ブレスト', 'ランチミーティング', 'カジュアル面談', 'ワークショップ', 'アイデア出し', 'チームミーティング'],
};

/** 会議名と部署の関連（部署別レポートを自然にするため） */
const TITLE_DEPT: Record<string, string[]> = {
  採用面接: ['d-jinji'],
  Web面接: ['d-jinji'],
  新入社員研修: ['d-jinji'],
  カジュアル面談: ['d-jinji'],
  商談: ['d-eigyo1', 'd-eigyo2'],
  オンライン商談: ['d-eigyo1', 'd-eigyo2'],
  お客様来社: ['d-eigyo1', 'd-eigyo2'],
  取引先打合せ: ['d-eigyo1', 'd-eigyo2', 'd-kikaku'],
  営業戦略会議: ['d-eigyo1', 'd-eigyo2'],
  顧客提案準備: ['d-eigyo1', 'd-eigyo2'],
  開発MTG: ['d-kaihatsu'],
  設計レビュー: ['d-kaihatsu', 'd-joho'],
  システム打合せ: ['d-joho', 'd-kaihatsu'],
  予算検討会: ['d-keiri', 'd-kikaku'],
  契約内容確認: ['d-keiri', 'd-soumu'],
  経営会議: ['d-kikaku', 'd-soumu'],
  役員会: ['d-soumu'],
  安全衛生委員会: ['d-soumu'],
  全社説明会: ['d-soumu', 'd-kikaku'],
};

const DURATIONS: Record<RoomType, number[]> = {
  meeting: [30, 60, 60, 60, 90, 90, 120, 120],
  large: [60, 90, 120, 120, 180],
  reception: [60, 60, 90, 120],
  booth: [30, 60, 60, 90, 120],
  space: [30, 60, 60, 90, 120],
};

const POPULARITY: Record<RoomType, number> = {
  meeting: 0.86,
  large: 0.52,
  reception: 0.58,
  booth: 0.72,
  space: 0.5,
};

function purposeFor(type: RoomType, title: string): Purpose {
  if (/面接|面談/.test(title)) return '面接';
  if (/研修|勉強会|セミナー/.test(title)) return '研修・勉強会';
  if (type === 'reception' || /来社|商談|取引先|来客|契約締結|パートナー/.test(title)) return '来客対応';
  if (type === 'booth') return 'Web会議';
  if (type === 'space' && /ランチ|ワークショップ/.test(title)) return 'その他';
  return '社内会議';
}

function isoAt(date: DateStr, minutes: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60).toISOString();
}

function nextBusinessDay(d: DateStr): DateStr {
  let cur = d;
  while (isOffDay(cur)) cur = addDays(cur, 1);
  return cur;
}

function prevBusinessDay(d: DateStr): DateStr {
  let cur = d;
  while (isOffDay(cur)) cur = addDays(cur, -1);
  return cur;
}

interface Ctx {
  rng: Rng;
  now: Date;
  today: DateStr;
  seq: number;
  reservations: Reservation[];
  /** roomId|date → 区間 */
  occupied: Map<string, Array<[number, number]>>;
}

function isSlotFree(ctx: Ctx, roomId: string, date: DateStr, start: number, end: number): boolean {
  const list = ctx.occupied.get(`${roomId}|${date}`);
  return !list || !list.some(([s, e]) => overlaps(start, end, s, e));
}

function occupy(ctx: Ctx, roomId: string, date: DateStr, start: number, end: number) {
  const key = `${roomId}|${date}`;
  const list = ctx.occupied.get(key);
  if (list) list.push([start, end]);
  else ctx.occupied.set(key, [[start, end]]);
}

function nextId(ctx: Ctx): string {
  ctx.seq += 1;
  return `rs_${ctx.seq.toString(36).padStart(6, '0')}`;
}

function createdBefore(ctx: Ctx, date: DateStr, start: number): string {
  const nowMs = ctx.now.getTime();
  const startMs = new Date(isoAt(date, start)).getTime();
  let created = new Date(isoAt(addDays(date, -ctx.rng.int(1, 21)), ctx.rng.int(9 * 60, 18 * 60))).getTime();
  if (created >= nowMs) {
    // 先の日付の予約 → 直近 2 週間の業務時間中に登録されたことにする
    created = new Date(isoAt(addDays(ctx.today, -ctx.rng.int(0, 13)), ctx.rng.int(9 * 60, 18 * 60))).getTime();
    if (created >= nowMs) created = nowMs - ctx.rng.int(5, 600) * 60_000;
  }
  return new Date(Math.min(created, startMs - 60_000)).toISOString();
}

/** from〜to（ミリ秒）の間のランダムな時刻。to が from 以前なら from */
function timeBetween(rng: Rng, from: number, to: number): string {
  return new Date(to <= from ? from : from + Math.floor(rng.next() * (to - from))).toISOString();
}

function add(ctx: Ctx, r: Omit<Reservation, 'id' | 'createdAt' | 'createdBy'> & Partial<Pick<Reservation, 'createdAt'>>): Reservation | null {
  if (!isSlotFree(ctx, r.roomId, r.date, r.start, r.end)) return null;
  const full: Reservation = {
    ...r,
    id: nextId(ctx),
    createdAt: r.createdAt ?? createdBefore(ctx, r.date, r.start),
    createdBy: r.organizerId,
  };
  ctx.reservations.push(full);
  // キャンセル・却下は枠を占有しない（ただし同じ枠への再予約は生成しない）
  occupy(ctx, r.roomId, r.date, r.start, r.end);
  return full;
}

const roomById = new Map(ROOMS.map((r) => [r.id, r]));

function pickOrganizer(rng: Rng, title: string, users: User[]): User {
  const depts = TITLE_DEPT[title];
  if (depts && rng.chance(0.85)) {
    const cands = users.filter((u) => depts.includes(u.departmentId));
    if (cands.length) return rng.pick(cands);
  }
  return rng.pick(users);
}

function attendeesFor(rng: Rng, room: Room): number {
  const c = room.capacity;
  if (c <= 2) return rng.int(1, c);
  switch (room.type) {
    case 'large':
      return Math.max(4, Math.round(c * (0.3 + 0.6 * rng.next())));
    case 'reception':
      return rng.int(2, c);
    default:
      return Math.max(2, Math.min(c, Math.round(c * (0.3 + 0.6 * rng.next()))));
  }
}

/** 予約が入るか（曜日・時間帯・季節・将来日の補正） */
function density(ctx: Ctx, date: DateStr, historyStart: DateStr): number {
  const off = isOffDay(date);
  let base = off ? 0.05 : 1;
  const ahead = diffDays(ctx.today, date);
  if (ahead > 0) {
    base *= ahead <= 2 ? 0.95 : ahead <= 7 ? 0.82 : ahead <= 14 ? 0.62 : ahead <= 30 ? 0.38 : 0.18;
  } else {
    // 過去〜当日: 半年かけて徐々に利用が増えている想定
    const span = Math.max(1, diffDays(historyStart, ctx.today));
    const progress = Math.min(1, Math.max(0, diffDays(historyStart, date) / span));
    base *= 0.6 + 0.5 * progress;
  }
  return base;
}

function generateRoutine(ctx: Ctx, historyStart: DateStr, futureEnd: DateStr) {
  const { rng } = ctx;
  // デモ操作用の2名はランダム生成の予約者から除外（自分の予約一覧を見やすくするため）
  const activeUsers = USERS.filter((u) => u.id !== DEFAULT_USER_ID && u.id !== DEMO_GENERAL_USER_ID);
  for (const date of eachDay(historyStart, futureEnd)) {
    const dens = density(ctx, date, historyStart);
    for (const room of ROOMS) {
      const p = POPULARITY[room.type] * dens;
      if (p <= 0.01) continue;
      let t = 9 * 60 + rng.pick([0, 0, 0, 30, 60]);
      const dayEnd = rng.chance(0.25) ? 20 * 60 : 18 * 60;
      while (t < dayEnd) {
        // 昼休みは少なめ、午前10時台・午後14〜16時台は多め
        const hour = Math.floor(t / 60);
        const timeFactor = hour === 12 ? 0.45 : hour === 10 || (hour >= 14 && hour <= 16) ? 1.12 : hour >= 18 ? 0.5 : 1;
        if (rng.next() < Math.min(0.97, p * timeFactor)) {
          let dur = rng.pick(DURATIONS[room.type]);
          if (t + dur > DEFAULT_SETTINGS.closeTime) dur = DEFAULT_SETTINGS.closeTime - t;
          if (dur < 30) break;
          if (!isSlotFree(ctx, room.id, date, t, t + dur)) {
            t += 30;
            continue;
          }
          const title = rng.pick(TITLES[room.type]);
          const organizer = pickOrganizer(rng, title, activeUsers);
          const start = t;
          const end = t + dur;
          const isPastDay = date < ctx.today;
          const ahead = diffDays(ctx.today, date);
          let status: Reservation['status'] = 'confirmed';
          let extra: Partial<Reservation> = {};
          const createdAt = createdBefore(ctx, date, start);
          const createdMs = new Date(createdAt).getTime();
          const nowMs = ctx.now.getTime();
          // 登録後〜現在（かつ開始前）の間に処理されたことにする
          const decidedAt = () => timeBetween(rng, createdMs + 10 * 60_000, Math.min(createdMs + 600 * 60_000, nowMs - 60_000));
          if (rng.chance(isPastDay ? 0.075 : 0.03)) {
            status = 'cancelled';
            extra = {
              cancelledAt: timeBetween(rng, createdMs + 60_000, Math.min(new Date(isoAt(date, start)).getTime() - 30 * 60_000, nowMs - 60_000)),
              cancelReason: rng.pick(['日程変更のため', '先方都合により延期', '会議が不要になったため', 'オンライン開催に変更', '']),
            };
          } else if (room.requiresApproval && organizer.role !== 'admin') {
            if (!isPastDay && ahead <= 5 && rng.chance(0.025)) {
              status = 'pending';
            } else if (rng.chance(0.03)) {
              status = 'rejected';
              extra = { decidedBy: DEFAULT_USER_ID, decidedAt: decidedAt(), rejectReason: '同時間帯に優先度の高い会議が予定されているため' };
            } else {
              extra = { decidedBy: rng.pick(['u01', 'u03']), decidedAt: decidedAt() };
            }
          }
          add(ctx, {
            roomId: room.id,
            date,
            start,
            end,
            title,
            attendees: attendeesFor(rng, room),
            organizerId: organizer.id,
            purpose: purposeFor(room.type, title),
            external: room.type === 'reception' || (/来社|商談|取引先/.test(title) && rng.chance(0.8)),
            online: room.equipmentIds.includes('teams') && rng.chance(room.type === 'booth' ? 0.9 : 0.4),
            isPrivate: /面接|面談|1on1|役員会|経営会議/.test(title) ? true : undefined,
            status,
            createdAt,
            ...extra,
          });
          t = end + rng.pick([0, 0, 0, 0, 15, 30, 30, 60]);
        } else {
          t += rng.pick([30, 30, 60]);
        }
      }
    }
  }
}

/** デモ操作で目に留まりやすい予約（ログインユーザーの予定・承認待ちなど） */
function generateShowcase(ctx: Ctx) {
  const { today } = ctx;
  const d = (n: number) => nextBusinessDay(addDays(today, n));
  const todayBiz = !isOffDay(today);
  const me = DEFAULT_USER_ID;
  const hanako = DEMO_GENERAL_USER_ID;

  const base = (r: Partial<Reservation> & Pick<Reservation, 'roomId' | 'date' | 'start' | 'end' | 'title' | 'organizerId'>) => {
    const room = roomById.get(r.roomId)!;
    // 実行日の曜日によって同じ日・同じ枠に重なる場合は、近い営業日にずらす（過去は前へ、今後は後ろへ）
    let date = r.date;
    for (let i = 0; i < 6 && !isSlotFree(ctx, r.roomId, date, r.start, r.end); i++) {
      date = date < today ? prevBusinessDay(addDays(date, -1)) : nextBusinessDay(addDays(date, 1));
    }
    return add(ctx, {
      attendees: Math.min(room.capacity, Math.max(2, Math.round(room.capacity * 0.6))),
      purpose: purposeFor(room.type, r.title),
      status: 'confirmed',
      ...r,
      date,
    });
  };

  // 毎週月曜の定例（シリーズ予約）
  const seriesId = 'series_weekly_soumu';
  const firstMonday = (() => {
    let x = addDays(today, -56);
    while (dayOfWeek(x) !== 1) x = addDays(x, 1);
    return x;
  })();
  for (let i = 0; i < 17; i++) {
    const date = addDays(firstMonday, i * 7);
    if (isOffDay(date)) continue;
    base({
      roomId: 'tk-b', date, start: 10 * 60, end: 11 * 60, title: '総務部 週次定例', organizerId: me, attendees: 6,
      participantIds: ['u10', 'u19'], seriesId, online: true, note: '議事録は共有フォルダに保存してください。',
    });
  }

  if (todayBiz) {
    base({ roomId: 'tk-a', date: today, start: 9 * 60, end: 10 * 60, title: '朝会（総務部）', organizerId: me, attendees: 8, participantIds: ['u10', 'u19'] });
    base({
      roomId: 'tk-a', date: today, start: 14 * 60, end: 15 * 60, title: 'システム更改 打合せ', organizerId: me, attendees: 8,
      participantIds: ['u03', 'u12', 'u07'], online: true, note: '資料は事前に共有します。',
    });
    base({ roomId: 'tk-r2', date: today, start: 16 * 60, end: 17 * 60, title: '個別面談', organizerId: 'u15', status: 'pending', attendees: 2, isPrivate: true });
    base({ roomId: 'tk-large', date: today, start: 10 * 60, end: 12 * 60, title: '全社説明会', organizerId: 'u05', attendees: 28, online: true });
  }
  base({
    roomId: 'tk-large', date: d(1), start: 13 * 60, end: 14 * 60, title: '全社説明会 リハーサル', organizerId: me, attendees: 10, online: true,
  });
  base({
    roomId: 'tk-r1', date: d(3), start: 15 * 60, end: 16 * 60, title: '取引先打合せ', organizerId: me, attendees: 4, external: true,
  });
  base({ roomId: 'tk-c', date: d(2), start: 10 * 60, end: 11 * 60, title: '備品管理ルール見直し', organizerId: me, attendees: 4 });

  // ログインユーザー（u01・管理者）の過去・今後の予約
  const past = (n: number) => prevBusinessDay(addDays(today, -n));
  base({ roomId: 'tk-a', date: past(2), start: 15 * 60, end: 16 * 60, title: '予算検討会', organizerId: me, attendees: 6, participantIds: ['u06', 'u16'] });
  base({ roomId: 'tk-c', date: past(7), start: 13 * 60, end: 14 * 60, title: '備品発注打合せ', organizerId: me, attendees: 3 });
  const cancelled = base({ roomId: 'tk-b', date: past(9), start: 10 * 60 + 30, end: 11 * 60 + 30, title: '業者打合せ', organizerId: me, attendees: 4, external: true });
  if (cancelled) {
    cancelled.status = 'cancelled';
    cancelled.cancelledAt = new Date(new Date(cancelled.createdAt).getTime() + 86400_000).toISOString();
    cancelled.cancelReason = '先方都合により延期';
  }
  base({ roomId: 'tk-a', date: d(5), start: 13 * 60 + 30, end: 15 * 60, title: '総務部 月次報告会', organizerId: me, attendees: 9, participantIds: ['u10', 'u19'], online: true });
  base({ roomId: 'tk-large', date: d(8), start: 10 * 60, end: 12 * 60, title: '安全衛生委員会', organizerId: me, attendees: 18, purpose: '社内会議' });

  // 一般利用者（佐藤 花子）の予約
  base({
    roomId: 'tk-r1', date: d(2), start: 15 * 60, end: 16 * 60 + 30, title: 'お客様来社（商談）', organizerId: hanako, status: 'pending', attendees: 4,
    external: true, participantIds: ['u11', 'u18'], note: 'お茶出しをお願いします。',
  });
  base({
    roomId: 'tk-large', date: d(6), start: 13 * 60, end: 15 * 60, title: '営業第一部 全体会議', organizerId: hanako, status: 'pending', attendees: 22, online: true,
  });
  base({ roomId: 'tk-b', date: d(1), start: 11 * 60, end: 12 * 60, title: '提案資料レビュー', organizerId: hanako, attendees: 5, participantIds: ['u11'] });
  base({ roomId: 'tk-w1', date: d(4), start: 10 * 60, end: 11 * 60, title: 'オンライン商談', organizerId: hanako, attendees: 2, online: true, external: true });
  base({ roomId: 'tk-c', date: prevBusinessDay(addDays(today, -1)), start: 10 * 60, end: 11 * 60, title: '顧客訪問準備', organizerId: hanako, attendees: 3 });
  const rejected = base({
    roomId: 'tk-large', date: prevBusinessDay(addDays(today, -4)), start: 16 * 60, end: 17 * 60, title: '部内勉強会', organizerId: hanako, attendees: 15,
  });
  if (rejected) {
    rejected.status = 'rejected';
    rejected.decidedBy = me;
    rejected.decidedAt = new Date(new Date(rejected.createdAt).getTime() + 3 * 3600_000).toISOString();
    rejected.rejectReason = '同時間帯に全社行事の準備が入っているため。別日程でのご申請をお願いします。';
  }

  const approvedPast = base({ roomId: 'tk-r1', date: past(3), start: 14 * 60, end: 15 * 60, title: 'お客様来社', organizerId: hanako, attendees: 3, external: true });
  if (approvedPast) {
    approvedPast.decidedBy = me;
    approvedPast.decidedAt = new Date(new Date(approvedPast.createdAt).getTime() + 2 * 3600_000).toISOString();
  }
  base({ roomId: 'tk-b', date: past(8), start: 11 * 60, end: 12 * 60, title: '営業第一部 定例', organizerId: hanako, attendees: 7, online: true });

  // 他拠点の承認待ち
  base({ roomId: 'os-r', date: d(3), start: 13 * 60, end: 14 * 60, title: 'お客様来社', organizerId: 'u08', status: 'pending', attendees: 3, external: true });
}

function generateBlocks(today: DateStr, now: Date): Block[] {
  const createdAt = new Date(now.getTime() - 3 * 86400_000).toISOString();
  const osakaDays = [nextBusinessDay(addDays(today, 5))];
  osakaDays.push(nextBusinessDay(addDays(osakaDays[0], 1)));
  return [
    { id: 'blk_001', roomId: 'tk-w2', date: today, start: 18 * 60, end: 21 * 60, reason: '定期メンテナンス（機器点検）', createdBy: 'u03', createdAt },
    ...osakaDays.map((date, i) => ({
      id: `blk_10${i}`, roomId: 'os-3', date, start: 8 * 60, end: 21 * 60, reason: '内装工事のため利用停止', groupId: 'grp_osaka_3', createdBy: DEFAULT_USER_ID, createdAt,
    })),
    { id: 'blk_201', roomId: 'ng-os', date: nextBusinessDay(addDays(today, 8)), start: 13 * 60, end: 17 * 60, reason: '空調設備点検', createdBy: 'u03', createdAt },
  ];
}

function seasonalNotice(today: DateStr): Pick<Notice, 'title' | 'body'> {
  const m = Number(today.slice(5, 7));
  if (m === 11 || m === 12) {
    return {
      title: '年末年始の会議室利用について',
      body: '年末年始休業期間中は、全拠点の会議室をご利用いただけません。\n休業期間前後は予約が集中しますので、お早めのご予約をお願いいたします。\n不要になった予約は速やかにキャンセルしてください。',
    };
  }
  if (m === 1 || m === 2) {
    return {
      title: '年度末に向けた会議室の混雑について',
      body: '例年、2月〜3月は会議室の利用が増加します。\n定例会議はオンライン開催も併せてご検討ください。',
    };
  }
  if (m === 3 || m === 4) {
    return {
      title: '新年度の研修期間における大会議室の利用について',
      body: '新入社員研修期間中は大会議室・研修室が優先的に研修に使用されます。\nご不便をおかけしますが、ご協力をお願いいたします。',
    };
  }
  if (m === 7 || m === 8) {
    return {
      title: '夏季休業期間中の会議室利用について',
      body: '夏季休業期間中は空調運転を縮小するため、会議室の利用を一部制限します。\n詳しくは総務部までお問い合わせください。',
    };
  }
  return {
    title: '会議室の空調運用について',
    body: '省エネルギーの取り組みとして、会議室の空調は利用時間帯のみ運転します。\nご利用後は照明・空調の消し忘れにご注意ください。',
  };
}

function generateNotices(today: DateStr, osakaFirst: DateStr, osakaLast: DateStr): Notice[] {
  const s = seasonalNotice(today);
  return [
    {
      id: 'ntc_001', date: addDays(today, -9), category: 'important', pinned: true, createdBy: DEFAULT_USER_ID,
      title: '【全社】会議室利用ルールを改定しました',
      body: '会議室の利用ルールを以下のとおり改定しました。\n\n・予約は15分単位、1回あたり最大8時間まで\n・予約は90日先まで可能です\n・大会議室・応接室の利用には管理者の承認が必要です\n・利用後は机・椅子を元の配置に戻してください\n・不要になった予約は必ずキャンセルしてください\n\n詳しくは「会議室利用ルール」をご確認ください。',
    },
    { id: 'ntc_002', date: addDays(today, -3), category: 'info', pinned: false, createdBy: DEFAULT_USER_ID, ...s },
    {
      id: 'ntc_003', date: addDays(today, -2), category: 'maintenance', pinned: false, createdBy: 'u03',
      title: '大阪本社 会議室3 内装工事に伴う利用停止のお知らせ',
      body: `内装工事のため、以下の期間は大阪本社 会議室3 をご利用いただけません。\n\n期間: ${osakaFirst.replaceAll('-', '/')} 〜 ${osakaLast.replaceAll('-', '/')}\n\n期間中は会議室1・会議室2 をご利用ください。`,
    },
    {
      id: 'ntc_004', date: addDays(today, -25), category: 'info', pinned: false, createdBy: 'u03',
      title: '東京本社 12階 会議室Aの設備を更新しました',
      body: '東京本社 12階 会議室A に 65インチモニターと Webカメラ・マイクスピーカーを設置しました。\nTeams 会議をそのまま大画面で開催できます。',
    },
    {
      id: 'ntc_005', date: addDays(today, -41), category: 'info', pinned: false, createdBy: DEFAULT_USER_ID,
      title: 'Web会議ブースのご利用について',
      body: 'Web会議ブースは1回2時間までを目安にご利用ください。\n長時間の作業やご利用人数が多い場合は会議室をご予約ください。',
    },
    {
      id: 'ntc_006', date: addDays(today, -63), category: 'info', pinned: false, createdBy: DEFAULT_USER_ID,
      title: '会議室予約システムをリニューアルしました',
      body: '会議室予約システムをリニューアルしました。\nスマートフォンからも空き状況の確認・予約ができるようになりました。\nご不明な点は「お問い合わせ」からご連絡ください。',
    },
  ];
}

/** お知らせの既読状況（掲載から日が経つほど既読の利用者が多い。乱数は固定シード） */
function generateNoticeReads(notices: Notice[], today: DateStr): Record<string, string[]> {
  const rng = createRng(SEED + 7);
  const reads: Record<string, string[]> = { [DEFAULT_USER_ID]: ['ntc_004', 'ntc_005', 'ntc_006'] };
  for (const u of USERS) {
    if (u.id === DEFAULT_USER_ID || u.id === DEMO_GENERAL_USER_ID) continue;
    reads[u.id] = notices.filter((n) => rng.next() < Math.min(0.95, 0.3 + diffDays(n.date, today) * 0.03)).map((n) => n.id);
  }
  return reads;
}

function generateNotifications(reservations: Reservation[], now: Date): AppNotification[] {
  const users = new Map(USERS.map((u) => [u.id, u]));
  const rooms = roomById;
  const out: AppNotification[] = [];
  let n = 0;
  const pendings = reservations
    .filter((r) => r.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  for (const r of pendings) {
    const room = rooms.get(r.roomId);
    const site = SITES.find((s) => s.id === room?.siteId);
    const user = users.get(r.organizerId);
    if (!room || !user) continue;
    if (r.date > addDays(toDateStr(now), 10)) continue;
    for (const admin of USERS.filter((u) => u.role === 'admin')) {
      out.push({
        id: `ntf_${pad2(++n)}${admin.id}`,
        userId: admin.id,
        kind: 'approval-request',
        title: `承認依頼: ${r.title}`,
        body: `${user.name} さんから ${site?.name ?? ''} ${room.name} の予約申請があります（${r.date.slice(5).replace('-', '/')} ${minutesToTime(r.start)}〜${minutesToTime(r.end)}）`,
        link: `/admin/approvals`,
        createdAt: r.createdAt,
        read: false,
      });
    }
  }
  const rejected = reservations.find((r) => r.status === 'rejected' && r.organizerId === DEMO_GENERAL_USER_ID);
  if (rejected) {
    out.push({
      id: `ntf_${pad2(++n)}rej`,
      userId: DEMO_GENERAL_USER_ID,
      kind: 'rejected',
      title: `予約が却下されました: ${rejected.title}`,
      body: rejected.rejectReason ?? '',
      link: `/reservations/${rejected.id}`,
      createdAt: rejected.decidedAt ?? now.toISOString(),
      read: false,
    });
  }
  const approved = reservations
    .filter((r) => r.organizerId === DEMO_GENERAL_USER_ID && r.decidedBy && r.status === 'confirmed')
    .slice(-1)[0];
  if (approved) {
    out.push({
      id: `ntf_${pad2(n + 1)}apr`,
      userId: DEMO_GENERAL_USER_ID,
      kind: 'approved',
      title: `予約が承認されました: ${approved.title}`,
      body: `${approved.date.replaceAll('-', '/')} ${minutesToTime(approved.start)}〜${minutesToTime(approved.end)} の予約が確定しました。`,
      link: `/reservations/${approved.id}`,
      createdAt: approved.decidedAt ?? now.toISOString(),
      read: true,
    });
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function generateLogs(reservations: Reservation[], blocks: Block[], now: Date): OperationLog[] {
  const roomLabel = (id: string) => {
    const room = roomById.get(id);
    const site = SITES.find((s) => s.id === room?.siteId);
    return `${site?.name ?? ''} ${room?.name ?? ''}`.trim();
  };
  const logs: OperationLog[] = [];
  const recent = [...reservations]
    .filter((r) => new Date(r.createdAt).getTime() <= now.getTime())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 60);
  let i = 0;
  for (const r of recent) {
    const detail = `${r.date.replaceAll('-', '/')} ${minutesToTime(r.start)}〜${minutesToTime(r.end)} ${roomLabel(r.roomId)}`;
    logs.push({
      id: `log_${(++i).toString().padStart(4, '0')}`,
      at: r.createdAt,
      userId: r.organizerId,
      action: r.status === 'pending' ? '承認申請' : '予約登録',
      target: r.title,
      detail,
    });
    if (r.status === 'cancelled' && r.cancelledAt) {
      logs.push({ id: `log_${(++i).toString().padStart(4, '0')}`, at: r.cancelledAt, userId: r.organizerId, action: '予約キャンセル', target: r.title, detail });
    }
    if (r.decidedAt && r.decidedBy) {
      logs.push({
        id: `log_${(++i).toString().padStart(4, '0')}`,
        at: r.decidedAt,
        userId: r.decidedBy,
        action: r.status === 'rejected' ? '却下' : '承認',
        target: r.title,
        detail,
      });
    }
  }
  for (const b of blocks) {
    logs.push({
      id: `log_${(++i).toString().padStart(4, '0')}`,
      at: b.createdAt,
      userId: b.createdBy,
      action: '利用停止設定',
      target: roomLabel(b.roomId),
      detail: `${b.date.replaceAll('-', '/')} ${minutesToTime(b.start)}〜${minutesToTime(b.end)} ${b.reason}`,
    });
  }
  logs.push({
    id: `log_${(++i).toString().padStart(4, '0')}`,
    at: new Date(now.getTime() - 9 * 86400_000).toISOString(),
    userId: DEFAULT_USER_ID,
    action: 'お知らせ登録',
    target: '【全社】会議室利用ルールを改定しました',
  });
  logs.push({
    id: `log_${(i + 1).toString().padStart(4, '0')}`,
    at: new Date(now.getTime() - 25 * 86400_000).toISOString(),
    userId: 'u03',
    action: '会議室更新',
    target: '東京本社 会議室A',
    detail: '設備を更新（モニター 65インチ、Webカメラ・マイクスピーカー）',
  });
  return logs
    .filter((l) => new Date(l.at).getTime() <= now.getTime())
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 200);
}

/**
 * デモデータを生成する。
 * 実行日を基準に「約半年前〜2か月先」の予約を再現性のある乱数で作成する。
 */
export function generateDemoData(now: Date = new Date()): AppData {
  const today = toDateStr(now);
  const historyStart = monthStart(monthOf(addMonths(today, -6)));
  const futureEnd = addDays(today, 60);
  const ctx: Ctx = {
    rng: createRng(SEED),
    now,
    today,
    seq: 0,
    reservations: [],
    occupied: new Map(),
  };

  generateShowcase(ctx);
  generateRoutine(ctx, historyStart, futureEnd);

  // 当日の過去の時間帯に「承認待ち」が残らないようにする
  const nowMin = nowMinutes(now);
  for (const r of ctx.reservations) {
    if (r.status === 'pending' && (r.date < today || (r.date === today && r.start <= nowMin))) {
      r.status = 'confirmed';
      r.decidedBy = DEFAULT_USER_ID;
      r.decidedAt = r.createdAt;
    }
  }

  const reservations = ctx.reservations.sort((a, b) => (a.date === b.date ? a.start - b.start : a.date.localeCompare(b.date)));
  const blocks = generateBlocks(today, now);
  // 利用停止枠と重なる予約は生成しない（工事期間など）
  const blocked = reservations.filter(
    (r) => (r.status === 'confirmed' || r.status === 'pending') && blocks.some((b) => b.roomId === r.roomId && b.date === r.date && overlaps(r.start, r.end, b.start, b.end)),
  );
  const blockedIds = new Set(blocked.map((r) => r.id));
  const finalReservations = reservations.filter((r) => !blockedIds.has(r.id));

  const osakaBlocks = blocks.filter((b) => b.roomId === 'os-3').map((b) => b.date).sort();
  const notices = generateNotices(today, osakaBlocks[0], osakaBlocks[osakaBlocks.length - 1]);
  return {
    sites: SITES.map((s) => ({ ...s })),
    rooms: ROOMS.map((r) => ({ ...r, equipmentIds: [...r.equipmentIds] })),
    equipment: EQUIPMENT.map((e) => ({ ...e })),
    departments: DEPARTMENTS.map((d) => ({ ...d })),
    users: USERS.map((u) => ({ ...u })),
    reservations: finalReservations,
    blocks,
    notices,
    notifications: generateNotifications(finalReservations, now),
    logs: generateLogs(finalReservations, blocks, now),
    settings: { ...DEFAULT_SETTINGS },
    favorites: { [DEFAULT_USER_ID]: ['tk-a', 'tk-b'], [DEMO_GENERAL_USER_ID]: ['tk-r1', 'tk-w1'] },
    noticeReads: generateNoticeReads(notices, today),
    meta: { schemaVersion: SCHEMA_VERSION, seededOn: today },
  };
}

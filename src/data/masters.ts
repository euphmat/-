import type { Department, Equipment, Room, Settings, Site, User } from '../domain/types';

/*
 * デモ用のマスターデータ。
 * 人名・組織名はすべて架空のサンプルです（メールアドレスは example.com）。
 */

export const SITES: Site[] = [
  { id: 'tokyo', name: '東京本社', area: '東京都千代田区', order: 1 },
  { id: 'osaka', name: '大阪本社', area: '大阪府大阪市', order: 2 },
  { id: 'nagoya', name: '名古屋支社', area: '愛知県名古屋市', order: 3 },
  { id: 'fukuoka', name: '福岡支社', area: '福岡県福岡市', order: 4 },
];

export const EQUIPMENT: Equipment[] = [
  { id: 'monitor', name: 'モニター', icon: 'monitor', filterable: true, filterLabel: 'モニターあり', order: 2 },
  { id: 'teams', name: 'Teams対応', icon: 'video', filterable: true, filterLabel: 'Teams会議対応', order: 1 },
  { id: 'tvconf', name: 'テレビ会議設備', icon: 'tv', filterable: true, filterLabel: 'テレビ会議設備あり', order: 3 },
  { id: 'whiteboard', name: 'ホワイトボード', icon: 'whiteboard', filterable: true, filterLabel: 'ホワイトボードあり', order: 4 },
  { id: 'projector', name: 'プロジェクター', icon: 'projector', filterable: false, filterLabel: 'プロジェクターあり', order: 5 },
  { id: 'camera', name: 'Webカメラ・マイクスピーカー', icon: 'camera', filterable: false, order: 6 },
  { id: 'reception', name: '応接セット', icon: 'sofa', filterable: false, order: 7 },
  { id: 'booth', name: 'Web会議専用', icon: 'booth', filterable: false, order: 8 },
  { id: 'food', name: '飲食可', icon: 'food', filterable: true, filterLabel: '飲食可', order: 9 },
];

type RoomSeed = Omit<Room, 'order' | 'status'> & { status?: Room['status'] };

const ROOM_SEEDS: RoomSeed[] = [
  // 東京本社
  {
    id: 'tk-large', siteId: 'tokyo', name: '大会議室', type: 'large', capacity: 30, floor: 12, area: 80,
    equipmentIds: ['monitor', 'teams', 'tvconf', 'whiteboard', 'projector', 'camera'],
    equipmentNotes: { monitor: '85インチ×2台' }, requiresApproval: true,
    description: '最大30名まで利用できる東京本社最大の会議室です。全社説明会や研修、役員会などにご利用ください。利用には管理者の承認が必要です。',
  },
  {
    id: 'tk-a', siteId: 'tokyo', name: '会議室A', type: 'meeting', capacity: 12, floor: 12, area: 36,
    equipmentIds: ['monitor', 'teams', 'whiteboard', 'camera'], equipmentNotes: { monitor: '65インチ' }, requiresApproval: false,
    description: '窓際の明るい中規模会議室です。65インチモニターとWebカメラを備え、社内外をつなぐハイブリッド会議に適しています。',
  },
  {
    id: 'tk-b', siteId: 'tokyo', name: '会議室B', type: 'meeting', capacity: 8, floor: 12, area: 24,
    equipmentIds: ['monitor', 'teams'], equipmentNotes: { monitor: '55インチ' }, requiresApproval: false,
    description: '少人数の打合せや定例会議に使いやすい会議室です。',
  },
  {
    id: 'tk-c', siteId: 'tokyo', name: '会議室C', type: 'meeting', capacity: 6, floor: 12, area: 18,
    equipmentIds: ['monitor', 'whiteboard'], equipmentNotes: { monitor: '43インチ' }, requiresApproval: false,
    description: 'ホワイトボード壁面のある小会議室です。ブレインストーミングに最適です。',
  },
  {
    id: 'tk-r1', siteId: 'tokyo', name: '応接室1', type: 'reception', capacity: 6, floor: 10, area: 22,
    equipmentIds: ['monitor', 'reception'], requiresApproval: true,
    description: 'お客様をお迎えするための応接室です。利用には管理者の承認が必要です。',
  },
  {
    id: 'tk-r2', siteId: 'tokyo', name: '応接室2', type: 'reception', capacity: 6, floor: 10, area: 20,
    equipmentIds: ['reception'], requiresApproval: true,
    description: '落ち着いた雰囲気の応接室です。面接や個別面談にもご利用いただけます。',
  },
  {
    id: 'tk-w1', siteId: 'tokyo', name: 'Web会議ブース1', type: 'booth', capacity: 4, floor: 12, area: 6,
    equipmentIds: ['booth', 'monitor', 'teams', 'camera'], requiresApproval: false,
    description: '防音仕様のWeb会議専用ブースです（最大4名）。',
  },
  {
    id: 'tk-w2', siteId: 'tokyo', name: 'Web会議ブース2', type: 'booth', capacity: 2, floor: 12, area: 4,
    equipmentIds: ['booth', 'teams', 'camera'], requiresApproval: false,
    description: '1〜2名向けの防音Web会議ブースです。',
  },
  {
    id: 'tk-ms', siteId: 'tokyo', name: 'ミーティングスペース', type: 'space', capacity: 8, floor: 1, area: 30,
    equipmentIds: ['whiteboard', 'food'], requiresApproval: false,
    description: '1階ラウンジ横のオープンなミーティングスペースです。飲食しながらの打合せも可能です。',
  },
  // 大阪本社
  {
    id: 'os-large', siteId: 'osaka', name: '大会議室', type: 'large', capacity: 40, floor: 8, area: 110,
    equipmentIds: ['monitor', 'teams', 'tvconf', 'whiteboard', 'projector', 'camera'],
    equipmentNotes: { monitor: '98インチ' }, requiresApproval: true,
    description: '最大40名を収容できる大会議室です。可動式の間仕切りで2分割も可能です。利用には管理者の承認が必要です。',
  },
  {
    id: 'os-1', siteId: 'osaka', name: '会議室1', type: 'meeting', capacity: 12, floor: 8, area: 34,
    equipmentIds: ['monitor', 'teams', 'whiteboard', 'camera'], equipmentNotes: { monitor: '65インチ' }, requiresApproval: false,
    description: 'Web会議設備を備えた中規模会議室です。',
  },
  {
    id: 'os-2', siteId: 'osaka', name: '会議室2', type: 'meeting', capacity: 10, floor: 8, area: 28,
    equipmentIds: ['monitor', 'teams', 'tvconf'], requiresApproval: false,
    description: 'テレビ会議システムを常設した会議室です。拠点間会議にご利用ください。',
  },
  {
    id: 'os-3', siteId: 'osaka', name: '会議室3', type: 'meeting', capacity: 6, floor: 5, area: 18,
    equipmentIds: ['monitor', 'whiteboard'], requiresApproval: false,
    description: '少人数向けの会議室です。',
  },
  {
    id: 'os-train', siteId: 'osaka', name: '研修室', type: 'large', capacity: 24, floor: 5, area: 70,
    equipmentIds: ['monitor', 'whiteboard', 'projector'], requiresApproval: false,
    description: 'スクール形式で24名まで着席できる研修室です。',
  },
  {
    id: 'os-r', siteId: 'osaka', name: '応接室A', type: 'reception', capacity: 6, floor: 5, area: 22,
    equipmentIds: ['reception', 'monitor'], requiresApproval: true,
    description: '来客用の応接室です。利用には管理者の承認が必要です。',
  },
  {
    id: 'os-w', siteId: 'osaka', name: 'Web会議ブースA', type: 'booth', capacity: 1, floor: 5, area: 3,
    equipmentIds: ['booth', 'teams', 'camera'], requiresApproval: false,
    description: '1名用の防音Web会議ブースです。',
  },
  {
    id: 'os-rs', siteId: 'osaka', name: 'リフレッシュスペース', type: 'space', capacity: 12, floor: 3, area: 45,
    equipmentIds: ['monitor', 'food'], requiresApproval: false,
    description: 'カフェスペースを兼ねたオープンスペースです。',
  },
  // 名古屋支社
  {
    id: 'ng-1', siteId: 'nagoya', name: '会議室1', type: 'meeting', capacity: 10, floor: 7, area: 28,
    equipmentIds: ['monitor', 'teams', 'whiteboard', 'camera'], requiresApproval: false,
    description: '名古屋支社のメイン会議室です。',
  },
  {
    id: 'ng-2', siteId: 'nagoya', name: '会議室2', type: 'meeting', capacity: 6, floor: 7, area: 18,
    equipmentIds: ['monitor', 'whiteboard'], requiresApproval: false,
    description: '少人数向けの会議室です。',
  },
  {
    id: 'ng-r', siteId: 'nagoya', name: '応接室', type: 'reception', capacity: 4, floor: 7, area: 16,
    equipmentIds: ['reception'], requiresApproval: true,
    description: '来客用の応接室です。利用には管理者の承認が必要です。',
  },
  {
    id: 'ng-w', siteId: 'nagoya', name: 'Web会議ブース', type: 'booth', capacity: 1, floor: 6, area: 3,
    equipmentIds: ['booth', 'teams', 'camera'], requiresApproval: false,
    description: '1名用の防音Web会議ブースです。',
  },
  {
    id: 'ng-os', siteId: 'nagoya', name: 'オープンスペース', type: 'space', capacity: 8, floor: 6, area: 26,
    equipmentIds: ['whiteboard', 'food'], requiresApproval: false,
    description: '執務エリアに隣接したオープンスペースです。',
  },
  // 福岡支社
  {
    id: 'fk-a', siteId: 'fukuoka', name: '会議室A', type: 'meeting', capacity: 8, floor: 4, area: 24,
    equipmentIds: ['monitor', 'teams', 'whiteboard', 'camera'], requiresApproval: false,
    description: '福岡支社のメイン会議室です。',
  },
  {
    id: 'fk-b', siteId: 'fukuoka', name: '会議室B', type: 'meeting', capacity: 6, floor: 4, area: 18,
    equipmentIds: ['monitor'], requiresApproval: false,
    description: '少人数向けの会議室です。',
  },
  {
    id: 'fk-r', siteId: 'fukuoka', name: '応接室', type: 'reception', capacity: 4, floor: 4, area: 15,
    equipmentIds: ['reception'], requiresApproval: true,
    description: '来客用の応接室です。利用には管理者の承認が必要です。',
  },
  {
    id: 'fk-w', siteId: 'fukuoka', name: 'Web会議ブース', type: 'booth', capacity: 1, floor: 4, area: 3,
    equipmentIds: ['booth', 'teams', 'camera'], requiresApproval: false,
    description: '1名用の防音Web会議ブースです。',
  },
];

export const ROOMS: Room[] = ROOM_SEEDS.map((r, i) => ({ ...r, status: r.status ?? 'active', order: i + 1 }));

export const DEPARTMENTS: Department[] = [
  { id: 'd-soumu', name: '総務部' },
  { id: 'd-jinji', name: '人事部' },
  { id: 'd-keiri', name: '経理部' },
  { id: 'd-eigyo1', name: '営業第一部' },
  { id: 'd-eigyo2', name: '営業第二部' },
  { id: 'd-kikaku', name: '企画部' },
  { id: 'd-joho', name: '情報システム部' },
  { id: 'd-kaihatsu', name: '開発部' },
];

/** 架空のサンプル利用者 */
const USER_SEEDS: Array<[string, string, string, string, string, User['role']]> = [
  ['u01', '森田 啓介', 'モリタ ケイスケ', 'd-soumu', 'keisuke.morita', 'admin'],
  ['u02', '佐藤 花子', 'サトウ ハナコ', 'd-eigyo1', 'hanako.sato', 'user'],
  ['u03', '高橋 健太', 'タカハシ ケンタ', 'd-joho', 'kenta.takahashi', 'admin'],
  ['u04', '田中 美咲', 'タナカ ミサキ', 'd-jinji', 'misaki.tanaka', 'user'],
  ['u05', '伊藤 翔太', 'イトウ ショウタ', 'd-kikaku', 'shota.ito', 'user'],
  ['u06', '渡辺 真由美', 'ワタナベ マユミ', 'd-keiri', 'mayumi.watanabe', 'user'],
  ['u07', '山本 大輔', 'ヤマモト ダイスケ', 'd-kaihatsu', 'daisuke.yamamoto', 'user'],
  ['u08', '中村 さくら', 'ナカムラ サクラ', 'd-eigyo2', 'sakura.nakamura', 'user'],
  ['u09', '小林 拓也', 'コバヤシ タクヤ', 'd-kaihatsu', 'takuya.kobayashi', 'user'],
  ['u10', '加藤 優子', 'カトウ ユウコ', 'd-soumu', 'yuko.kato', 'user'],
  ['u11', '原田 悠斗', 'ハラダ ユウト', 'd-eigyo1', 'yuto.harada', 'user'],
  ['u12', '山田 太郎', 'ヤマダ タロウ', 'd-joho', 'taro.yamada', 'user'],
  ['u13', '佐々木 恵', 'ササキ メグミ', 'd-kikaku', 'megumi.sasaki', 'user'],
  ['u14', '山口 修平', 'ヤマグチ シュウヘイ', 'd-eigyo2', 'shuhei.yamaguchi', 'user'],
  ['u15', '松本 彩', 'マツモト アヤ', 'd-jinji', 'aya.matsumoto', 'user'],
  ['u16', '井上 誠', 'イノウエ マコト', 'd-keiri', 'makoto.inoue', 'user'],
  ['u17', '木村 葵', 'キムラ アオイ', 'd-kaihatsu', 'aoi.kimura', 'user'],
  ['u18', '林 浩二', 'ハヤシ コウジ', 'd-eigyo1', 'koji.hayashi', 'user'],
  ['u19', '斎藤 結衣', 'サイトウ ユイ', 'd-soumu', 'yui.saito', 'user'],
  ['u20', '清水 陽介', 'シミズ ヨウスケ', 'd-kikaku', 'yosuke.shimizu', 'user'],
];

export const USERS: User[] = USER_SEEDS.map(([id, name, kana, departmentId, mail, role]) => ({
  id,
  name,
  kana,
  departmentId,
  email: `${mail}@example.com`,
  role,
  active: true,
}));

/** 初回表示時のログインユーザー（管理者） */
export const DEFAULT_USER_ID = 'u01';
/** 一般利用者としての動作確認用 */
export const DEMO_GENERAL_USER_ID = 'u02';

export const DEFAULT_SETTINGS: Settings = {
  orgName: '',
  systemName: '会議室予約システム',
  openTime: 8 * 60,
  closeTime: 21 * 60,
  coreStart: 9 * 60,
  coreEnd: 18 * 60,
  slotMinutes: 15,
  maxAdvanceDays: 90,
  maxDurationMinutes: 8 * 60,
  allowWeekendHoliday: true,
  defaultDuration: 60,
};

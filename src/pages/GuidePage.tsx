import {
  BookOpen,
  CalendarCheck,
  CalendarPlus,
  CircleHelp,
  ClipboardCheck,
  Database,
  DoorOpen,
  Headphones,
  Mail,
  Phone,
  Repeat,
  Search,
  ShieldCheck,
  UserRoundCog,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { formatDuration, minutesToTime } from '../domain/time';
import { useDocumentTitle } from '../store/hooks';
import { useAppStore } from '../store/store';

type Tab = 'guide' | 'rules' | 'faq' | 'contact' | 'about';
const TABS: { key: Tab; label: string }[] = [
  { key: 'guide', label: '使い方' },
  { key: 'rules', label: '利用ルール' },
  { key: 'faq', label: 'よくある質問' },
  { key: 'contact', label: 'お問い合わせ' },
  { key: 'about', label: 'このデモについて' },
];

export function GuidePage() {
  useDocumentTitle('利用ガイド');
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab') as Tab | null;
  const tab: Tab = tabParam && TABS.some((t) => t.key === tabParam) ? tabParam : 'guide';

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">利用ガイド</h1>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label="ガイドの項目" style={{ marginBottom: 16 }}>
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" className="tab" aria-selected={tab === t.key} onClick={() => setParams(t.key === 'guide' ? {} : { tab: t.key }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'guide' && <HowTo />}
      {tab === 'rules' && <Rules />}
      {tab === 'faq' && <Faq />}
      {tab === 'contact' && <Contact />}
      {tab === 'about' && <About />}
    </div>
  );
}

const STEPS = [
  {
    icon: Search,
    title: '1. 会議室を探す',
    body: '拠点・日時・人数・設備で空いている会議室を探します。ホームのタイムラインで空き時間をドラッグしても予約できます。',
    link: { to: '/search', label: '空室検索へ' },
  },
  {
    icon: CalendarPlus,
    title: '2. 予約する',
    body: '会議名と人数を入力して登録します。時間が重なるときは、空いている時間と別の会議室を表示します。定例会議は「繰り返し」でまとめて登録できます。',
    link: { to: '/reserve', label: '予約登録へ' },
  },
  {
    icon: ShieldCheck,
    title: '3. 承認を待つ',
    body: '大会議室・応接室など承認制の会議室は、管理者の承認後に確定します。結果は右上の通知に届きます。',
    link: { to: '/reservations?tab=pending', label: '承認待ちの予約を見る' },
  },
  {
    icon: CalendarCheck,
    title: '4. 確認・変更・キャンセル',
    body: '「予約の確認・変更」から、変更・複製・キャンセル・カレンダーへの追加ができます。',
    link: { to: '/reservations', label: '自分の予約を見る' },
  },
];

function HowTo() {
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="guide-steps">
        {STEPS.map((s) => (
          <section key={s.title} className="card guide-step">
            <div className="guide-step-icon">
              <s.icon aria-hidden="true" />
            </div>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
            <Link to={s.link.to} className="link-btn">
              {s.link.label} →
            </Link>
          </section>
        ))}
      </div>
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <BookOpen aria-hidden="true" /> 便利な使い方
          </h2>
        </div>
        <ul className="guide-tips">
          <li>
            <strong>ドラッグで予約：</strong>タイムラインとカレンダーで空き時間をドラッグすると、その時間で予約画面が開きます。
          </li>
          <li>
            <strong>お気に入り：</strong>☆ を付けた会議室は、空室検索の「おすすめ順」で上に表示されます。
          </li>
          <li>
            <strong>複製して予約：</strong>過去の予約と同じ内容で、別の日時を予約できます。
          </li>
          <li>
            <strong>フロアマップ：</strong>「施設一覧」で各フロアの配置と空き状況を確認できます。
          </li>
          <li>
            <strong>ヘッダーの検索：</strong>会議室名・拠点名・設備名（例：モニター、Teams）で探せます。
          </li>
        </ul>
      </section>
    </div>
  );
}

function Rules() {
  const s = useAppStore((st) => st.settings);
  const rooms = useAppStore((st) => st.rooms);
  const approvalRooms = rooms.filter((r) => r.requiresApproval && r.status === 'active');
  const rules = [
    { icon: CalendarCheck, title: '利用できる時間', body: `${minutesToTime(s.openTime)}〜${minutesToTime(s.closeTime)}（${s.slotMinutes}分単位）` },
    { icon: Repeat, title: '予約できる期間', body: `今日から${s.maxAdvanceDays}日先まで（繰り返し予約も同じ）` },
    { icon: ClipboardCheck, title: '1回あたりの利用時間', body: `最長${formatDuration(s.maxDurationMinutes)}。これを超える場合は管理者に相談してください。` },
    {
      icon: ShieldCheck,
      title: '承認が必要な会議室',
      body: approvalRooms.length ? `${[...new Set(approvalRooms.map((r) => r.name))].join('・')}（管理者の承認後に確定）` : 'なし',
    },
    { icon: DoorOpen, title: '土日・祝日の利用', body: s.allowWeekendHoliday ? '予約できます（空調は事前に総務部へ連絡）' : '予約できません（管理者のみ登録可）' },
    { icon: UserRoundCog, title: '人数に合った会議室', body: '少人数の打合せで大きな会議室は使わないでください。' },
  ];
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="rule-grid">
        {rules.map((r) => (
          <section key={r.title} className="card rule-card">
            <r.icon aria-hidden="true" />
            <div>
              <h2>{r.title}</h2>
              <p>{r.body}</p>
            </div>
          </section>
        ))}
      </div>
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">利用時のお願い</h2>
        </div>
        <ul className="guide-tips">
          <li>使わない予約は早めにキャンセルする</li>
          <li>利用後は机・椅子を戻し、ホワイトボードを消してモニターの電源を切る</li>
          <li>終了時刻を守る。延長するときは空きを確認して予約を変更する</li>
          <li>飲食は「飲食可」の会議室のみ（飲み物はどの会議室でも可）</li>
          <li>来客がある場合は受付に事前連絡する</li>
        </ul>
      </section>
    </div>
  );
}

const FAQ: { q: string; a: string }[] = [
  { q: '予約が重なることはありますか？', a: 'ありません。同じ会議室・同じ時間には予約できません。重なるときは空いている時間と別の会議室を表示します。' },
  { q: '承認制の会議室の予約はいつ確定しますか？', a: '管理者が承認した時点で確定し、右上の通知に届きます。承認待ちの間、その時間はほかの人は予約できません。' },
  { q: 'ほかの人の代わりに予約できますか？', a: '管理者は予約画面の「予約者」を変えて代理予約できます。一般利用者は自分を予約者にして、相手を参加者に追加してください。' },
  { q: '会議名をほかの人に見せたくない', a: '予約画面で「会議名をほかの人に表示しない」を選ぶと、本人・参加者・管理者以外には「予約済み」とだけ表示されます。' },
  { q: '繰り返し予約の一部だけキャンセルできますか？', a: 'できます。「この予約のみ」「この日以降すべて」「繰り返し予約すべて」から選べます。' },
  { q: 'Outlook などのカレンダーに登録できますか？', a: '予約の詳細で「カレンダーに追加」を押すと .ics ファイルを保存できます。Outlook などの予定表アプリに取り込めます。' },
  { q: '利用停止中の会議室は予約できますか？', a: 'できません。利用停止の時間はタイムラインに斜線で表示されます。' },
];

function Faq() {
  return (
    <section className="card">
      <div className="faq-list">
        {FAQ.map((f, i) => (
          <details key={f.q} className="faq" open={i === 0}>
            <summary>
              <CircleHelp aria-hidden="true" />
              {f.q}
            </summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Contact() {
  return (
    <div className="rule-grid">
      <section className="card rule-card">
        <Headphones aria-hidden="true" />
        <div>
          <h2>会議室・設備について</h2>
          <p>
            総務部 施設管理担当（サンプル）
            <br />
            <span className="row" style={{ gap: 6 }}>
              <Phone size={14} aria-hidden="true" /> 内線 1234（平日 9:00〜18:00）
            </span>
            <span className="row" style={{ gap: 6 }}>
              <Mail size={14} aria-hidden="true" /> facility@example.com
            </span>
          </p>
        </div>
      </section>
      <section className="card rule-card">
        <UserRoundCog aria-hidden="true" />
        <div>
          <h2>システムの操作について</h2>
          <p>
            情報システム部 ヘルプデスク（サンプル）
            <br />
            <span className="row" style={{ gap: 6 }}>
              <Phone size={14} aria-hidden="true" /> 内線 5678
            </span>
            <span className="row" style={{ gap: 6 }}>
              <Mail size={14} aria-hidden="true" /> helpdesk@example.com
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}

function About() {
  return (
    <section className="card">
      <div className="card-body about">
        <p>
          <strong>施設予約システムのデモ</strong>です。GitHub Pages 上の静的サイトとして動き、データはすべてこのブラウザ（IndexedDB）に保存します。サーバーとの通信は待ち時間を入れて再現しています。
        </p>
        <ul className="guide-tips" style={{ padding: 0 }}>
          <li>
            <strong>利用者の切り替え：</strong>右上のメニューで管理者と一般利用者を切り替えられます。一般利用者で承認制の会議室を予約し、管理者で承認する流れを試せます。
          </li>
          <li>
            <strong>デモデータ：</strong>拠点・会議室・利用者・予約はすべて架空です。初めて開いたときに、今日を基準に約半年分の予約を作ります。会議室の写真はフリー素材です。
          </li>
          <li>
            <strong>データの初期化・バックアップ：</strong>
            <Link to="/admin/settings#data">各種設定 &gt; データ管理</Link> で初期化と、JSON での書き出し・読み込みができます。
          </li>
          <li>
            <strong>複数タブ：</strong>同じブラウザの別タブで変更した内容は自動で反映されます。
          </li>
        </ul>
        <p className="muted text-sm row" style={{ gap: 6 }}>
          <Database size={14} aria-hidden="true" /> ブラウザのデータを消すと、登録した予約も消えます。
        </p>
      </div>
    </section>
  );
}

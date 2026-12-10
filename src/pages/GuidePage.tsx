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
          <p className="page-desc">会議室予約システムの使い方と、会議室を利用する際のルールをまとめています。</p>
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
    body: 'ホームの「空き状況」や「会議室を予約」から、拠点・日時・人数・設備を指定して空いている会議室を探します。タイムラインの空き時間をドラッグして、そのまま予約に進むこともできます。',
    link: { to: '/search', label: '空室検索へ' },
  },
  {
    icon: CalendarPlus,
    title: '2. 予約する',
    body: '会議名・利用人数などを入力して登録します。時間が重なっている場合は、空いている時間や別の会議室を提案します。毎週の定例は「繰り返し」を設定すると一度に登録できます。',
    link: { to: '/reserve', label: '予約登録へ' },
  },
  {
    icon: ShieldCheck,
    title: '3. 承認を待つ（承認制の会議室のみ）',
    body: '大会議室・応接室など一部の会議室は、管理者の承認後に予約が確定します。承認・却下の結果は画面右上の通知でお知らせします。',
    link: { to: '/reservations?tab=pending', label: '承認待ちの予約を見る' },
  },
  {
    icon: CalendarCheck,
    title: '4. 確認・変更・キャンセル',
    body: '「予約の確認・変更」で自分の予約を一覧できます。日時や会議室の変更、複製、キャンセル、カレンダー（.ics）への追加ができます。',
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
            <strong>ドラッグで予約：</strong>ホームのタイムラインや「利用状況」のカレンダーで、空いている時間をドラッグすると、その時間で予約登録が始まります。
          </li>
          <li>
            <strong>お気に入り：</strong>よく使う会議室は ☆ を付けておくと、空室検索の「おすすめ順」で上位に表示されます。
          </li>
          <li>
            <strong>複製して予約：</strong>過去の予約のメニューから「複製して予約」を選ぶと、同じ内容で別の日時を予約できます。
          </li>
          <li>
            <strong>フロアマップ：</strong>「施設一覧」のフロアマップで、各フロアの会議室の配置と、現在（または指定した時刻）の空き状況が分かります。
          </li>
          <li>
            <strong>ヘッダーの検索：</strong>会議室名・拠点名・設備名（例：「モニター」「Teams」）で会議室をすばやく探せます。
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
    { icon: CalendarCheck, title: '利用できる時間', body: `${minutesToTime(s.openTime)}〜${minutesToTime(s.closeTime)}（${s.slotMinutes}分単位で予約できます）` },
    { icon: Repeat, title: '予約できる期間', body: `本日から${s.maxAdvanceDays}日先まで。繰り返し予約も同じ期間内で登録できます。` },
    { icon: ClipboardCheck, title: '1回あたりの利用時間', body: `最長${formatDuration(s.maxDurationMinutes)}まで。長時間の利用は管理者にご相談ください。` },
    {
      icon: ShieldCheck,
      title: '承認が必要な会議室',
      body: approvalRooms.length ? `${[...new Set(approvalRooms.map((r) => r.name))].join('・')} は管理者の承認後に確定します。` : '現在、承認が必要な会議室はありません。',
    },
    { icon: DoorOpen, title: '土日・祝日の利用', body: s.allowWeekendHoliday ? '土日・祝日も予約できます（空調は事前に総務部へご連絡ください）。' : '土日・祝日は予約できません（管理者のみ登録できます）。' },
    { icon: UserRoundCog, title: '人数に合った会議室を', body: '少人数の打合せで大きな会議室を使うと、ほかの方が使えなくなります。人数に合った会議室を選んでください。' },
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
          <h2 className="card-title">ご利用時のお願い</h2>
        </div>
        <ul className="guide-tips">
          <li>使わなくなった予約は、早めにキャンセルしてください。直前のキャンセルが続くと、ほかの方の利用機会が失われます。</li>
          <li>利用後は机・椅子を元の位置に戻し、ホワイトボードを消して、モニターの電源を切ってください。</li>
          <li>終了時刻を守り、次の利用者に配慮してください。延長する場合は空き状況を確認のうえ予約を変更してください。</li>
          <li>飲食は「飲食可」の会議室でのみ可能です（飲み物は全会議室で可）。</li>
          <li>来客を伴う会議では、受付への事前連絡をお願いします。</li>
        </ul>
      </section>
    </div>
  );
}

const FAQ: { q: string; a: string }[] = [
  { q: '予約が重複してしまった場合はどうなりますか？', a: '同じ会議室・同じ時間帯には予約できない仕組みのため、重複は発生しません。登録時に重なりがある場合は、空いている時間や別の会議室の候補が表示されます。' },
  { q: '承認制の会議室の予約はいつ確定しますか？', a: '管理者が承認した時点で確定し、画面右上の通知でお知らせします。承認待ちの間も、その時間帯はほかの方が予約できないよう仮押さえされます。' },
  { q: 'ほかの人の代わりに予約できますか？', a: '管理者は、予約登録画面の「予約者」を変更することで代理予約ができます。一般の利用者は自分を予約者として登録し、参加者に相手を追加してください。' },
  { q: '会議名をほかの人に見せたくありません。', a: '予約登録時に「会議名を他の利用者に表示しない（非公開）」にチェックを入れると、本人・参加者・管理者以外には「予約済み（非公開）」と表示されます。面接や人事面談などにご利用ください。' },
  { q: '繰り返し予約の一部だけをキャンセルできますか？', a: 'できます。キャンセル時に「この予約のみ」「この予約以降のすべて」「繰り返し予約のすべて」から選べます。' },
  { q: '自分のカレンダー（Outlook など）に登録できますか？', a: '予約の詳細から「カレンダーに追加」を押すと、.ics ファイルをダウンロードできます。Outlook や Google カレンダーに取り込めます。' },
  { q: 'メンテナンス中の会議室は予約できますか？', a: '管理者が設定した利用停止時間は予約できません。タイムライン上では斜線で表示されます。' },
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
          このサイトは、静的な Web サイト（GitHub Pages）として動作する <strong>会議室予約システムのデモ</strong> です。サーバーは使用せず、すべてのデータはお使いのブラウザ内（IndexedDB）に保存されます。
        </p>
        <ul className="guide-tips" style={{ padding: 0 }}>
          <li>
            <strong>利用者の切り替え：</strong>画面右上の利用者メニューから、管理者・一般利用者を切り替えられます。一般利用者で承認制の会議室を予約し、管理者に切り替えて承認する、といった流れを試せます。
          </li>
          <li>
            <strong>デモデータ：</strong>拠点・会議室・利用者・予約はすべて架空のサンプルです（実在の人物・団体とは関係ありません）。初回表示時に、今日の日付を基準とした約半年分の予約を自動生成します。
          </li>
          <li>
            <strong>データの初期化・バックアップ：</strong>
            <Link to="/admin/settings#data">各種設定 &gt; データ管理</Link> から、デモデータの初期化、JSON 形式でのエクスポート・インポートができます。
          </li>
          <li>
            <strong>複数タブ：</strong>同じブラウザで複数のタブを開いている場合、ほかのタブでの変更は自動的に反映されます。
          </li>
        </ul>
        <p className="muted text-sm row" style={{ gap: 6 }}>
          <Database size={14} aria-hidden="true" /> ブラウザのデータを消去すると、登録した予約も消去されます。
        </p>
      </div>
    </section>
  );
}

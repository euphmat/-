import { Search } from 'lucide-react';
import { Fragment, type FormEvent } from 'react';
import { toDateStr, addDays } from '../../domain/time';
import { useSortedSites } from '../../store/hooks';
import { useAppStore } from '../../store/store';
import { PEOPLE_OPTIONS, type SearchCriteria } from '../../pages/searchParams';
import { DatePicker } from '../ui/DatePicker';
import { TimeSelect } from '../ui/TimeSelect';

interface Props {
  criteria: SearchCriteria;
  onChange: (patch: Partial<SearchCriteria>) => void;
  onSubmit: () => void;
  onClear: () => void;
}

export function QuickSearch({ criteria: c, onChange, onSubmit, onClear }: Props) {
  const sites = useSortedSites();
  const equipment = useAppStore((s) => s.equipment);
  const settings = useAppStore((s) => s.settings);
  const filters = [...equipment].filter((e) => e.filterable).sort((a, b) => a.order - b.order);
  const today = toDateStr(new Date());

  const boothCheck = (
    <label className="check">
      <input
        type="checkbox"
        checked={c.types.includes('booth')}
        onChange={(e) => onChange({ types: e.target.checked ? [...c.types, 'booth'] : c.types.filter((t) => t !== 'booth') })}
      />
      Web会議ブース
    </label>
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form className="card quick-search" onSubmit={submit} aria-label="会議室を検索">
      <div className="qs-main">
        <div className="card-title" style={{ marginBottom: 12 }}>
          <Search aria-hidden="true" />
          会議室を検索
          <span className="spacer" />
          <button type="button" className="link-btn" onClick={onClear}>
            条件をクリア
          </button>
        </div>
        <div className="qs-fields">
          <label className="field">
            <span className="field-label">拠点</span>
            <select className="select" value={c.site} onChange={(e) => onChange({ site: e.target.value })}>
              <option value="all">すべての拠点</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="field qs-datetime">
            <span className="field-label">利用日時</span>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <DatePicker value={c.date} onChange={(date) => onChange({ date })} min={today} max={addDays(today, 365)} ariaLabel="利用日" />
              <div className="time-range">
                <TimeSelect
                  value={c.start}
                  onChange={(start) => onChange({ start, end: Math.max(c.end, start + settings.slotMinutes) > settings.closeTime ? settings.closeTime : Math.max(c.end, start + settings.slotMinutes) })}
                  max={settings.closeTime - settings.slotMinutes}
                  ariaLabel="開始時刻"
                />
                <span>〜</span>
                <TimeSelect value={c.end} onChange={(end) => onChange({ end })} min={c.start + settings.slotMinutes} ariaLabel="終了時刻" />
              </div>
            </div>
          </div>
          <label className="field">
            <span className="field-label">利用人数</span>
            <select className="select" value={c.people} onChange={(e) => onChange({ people: Number(e.target.value) })}>
              {PEOPLE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? '指定なし' : `${n}名以上`}
                </option>
              ))}
            </select>
          </label>
          <label className="field qs-keyword">
            <span className="field-label">フリーワード</span>
            <input className="input" placeholder="会議室名・設備など" value={c.q} onChange={(e) => onChange({ q: e.target.value })} />
          </label>
        </div>
        <div className="qs-checks" role="group" aria-label="設備条件">
          {filters.map((eq) => (
            <Fragment key={eq.id}>
              {eq.id === 'food' && boothCheck}
              <label className="check">
                <input
                  type="checkbox"
                  checked={c.eq.includes(eq.id)}
                  onChange={(e) => onChange({ eq: e.target.checked ? [...c.eq, eq.id] : c.eq.filter((x) => x !== eq.id) })}
                />
                {eq.filterLabel ?? eq.name}
              </label>
            </Fragment>
          ))}
          {!filters.some((f) => f.id === 'food') && boothCheck}
        </div>
      </div>
      <div className="qs-side">
        <button type="submit" className="btn btn-primary btn-lg btn-block">
          <Search /> 検索する
        </button>
        <p className="text-xs muted" style={{ marginTop: 8 }}>
          条件を変えると下の空き状況にもすぐ反映されます
        </p>
      </div>
    </form>
  );
}

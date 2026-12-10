import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { getHolidayName } from '../../domain/holidays';
import { addDays, addMonths, dayOfWeek, formatDate, formatDateLong, monthOf, parseDateStr, startOfWeek, toDateStr, WEEKDAYS_JA } from '../../domain/time';
import type { DateStr } from '../../domain/types';

interface DatePickerProps {
  value: DateStr;
  onChange: (d: DateStr) => void;
  min?: DateStr;
  max?: DateStr;
  id?: string;
  invalid?: boolean;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** 曜日・祝日付きの日付選択（カレンダーポップアップ） */
export function DatePicker({ value, onChange, min, max, id, invalid, ariaLabel, size = 'md', className }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthOf(value));
  const [focusDay, setFocusDay] = useState(value);
  const ref = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const today = toDateStr(new Date());

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusDay}"]`)?.focus();
  }, [open, focusDay]);

  const openPicker = () => {
    setMonth(monthOf(value));
    setFocusDay(value);
    setOpen((v) => !v);
  };

  const disabled = (d: DateStr) => (min !== undefined && d < min) || (max !== undefined && d > max);

  const select = (d: DateStr) => {
    if (disabled(d)) return;
    onChange(d);
    setOpen(false);
  };

  const moveFocus = (d: DateStr) => {
    setFocusDay(d);
    setMonth(monthOf(d));
  };

  const onGridKey = (e: KeyboardEvent) => {
    const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in map) {
      e.preventDefault();
      moveFocus(addDays(focusDay, map[e.key]));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      moveFocus(addMonths(focusDay, -1));
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      moveFocus(addMonths(focusDay, 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const first = `${month}-01`;
  const gridStart = startOfWeek(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const [y, m] = month.split('-').map(Number);

  return (
    <div ref={ref} className={`rel ${className ?? ''}`}>
      <button
        type="button"
        id={id}
        className={`input date-btn ${size === 'sm' ? 'input-sm' : ''}`}
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel ? `${ariaLabel}: ${formatDateLong(value)}` : formatDateLong(value)}
        data-value={value}
      >
        <span className="num">{formatDate(value)}</span>
        <CalendarDays aria-hidden="true" />
      </button>
      {open && (
        <div className="datepicker" role="dialog" aria-modal="false" aria-label="日付を選択" id={dialogId}>
          <div className="row" style={{ marginBottom: 8 }}>
            <button type="button" className="icon-btn icon-btn-sm" onClick={() => setMonth(monthOf(addMonths(first, -1)))} aria-label="前の月">
              <ChevronLeft />
            </button>
            <div className="spacer" style={{ textAlign: 'center', fontWeight: 700 }}>
              {y}年{m}月
            </div>
            <button type="button" className="icon-btn icon-btn-sm" onClick={() => setMonth(monthOf(addMonths(first, 1)))} aria-label="次の月">
              <ChevronRight />
            </button>
          </div>
          <div className="dp-grid" role="grid" ref={gridRef} onKeyDown={onGridKey}>
            {[1, 2, 3, 4, 5, 6, 0].map((w) => (
              <div key={w} className={`dp-wd ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}`} role="columnheader">
                {WEEKDAYS_JA[w]}
              </div>
            ))}
            {days.map((d) => {
              const w = dayOfWeek(d);
              const holiday = getHolidayName(d);
              const outside = monthOf(d) !== month;
              const dis = disabled(d);
              return (
                <button
                  type="button"
                  key={d}
                  data-date={d}
                  className={`dp-day ${outside ? 'outside' : ''} ${w === 0 || holiday ? 'sun' : w === 6 ? 'sat' : ''} ${d === today ? 'today' : ''}`}
                  aria-selected={d === value}
                  aria-label={`${formatDateLong(d)}${holiday ? ` ${holiday}` : ''}`}
                  title={holiday}
                  tabIndex={d === focusDay ? 0 : -1}
                  disabled={dis}
                  onClick={() => select(d)}
                >
                  {parseDateStr(d).getDate()}
                </button>
              );
            })}
          </div>
          <div className="row" style={{ marginTop: 8, justifyContent: 'space-between' }}>
            <span className="text-xs muted">赤字は日曜・祝日</span>
            <button type="button" className="link-btn" onClick={() => select(today)} disabled={disabled(today)}>
              今日
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

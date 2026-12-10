import { minutesToTime, timeOptions } from '../../domain/time';
import { useAppStore } from '../../store/store';

interface TimeSelectProps {
  value: number;
  onChange: (m: number) => void;
  /** 選択肢の下限・上限（含む） */
  min?: number;
  max?: number;
  step?: number;
  id?: string;
  ariaLabel: string;
  invalid?: boolean;
  size?: 'sm' | 'md';
}

export function TimeSelect({ value, onChange, min, max, step, id, ariaLabel, invalid, size = 'md' }: TimeSelectProps) {
  const settings = useAppStore((s) => s.settings);
  const opts = timeOptions(min ?? settings.openTime, max ?? settings.closeTime, step ?? settings.slotMinutes);
  const hasValue = opts.includes(value);
  return (
    <select
      id={id}
      className={`select ${size === 'sm' ? 'select-sm' : ''}`}
      value={hasValue ? value : ''}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      style={{ minWidth: 92 }}
    >
      {!hasValue && <option value="">{Number.isFinite(value) ? minutesToTime(value) : '--:--'}</option>}
      {opts.map((m) => (
        <option key={m} value={m}>
          {minutesToTime(m)}
        </option>
      ))}
    </select>
  );
}

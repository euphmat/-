import { X } from 'lucide-react';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useDepartmentMap } from '../../store/hooks';
import { useAppStore } from '../../store/store';

interface Props {
  value: string[];
  onChange: (ids: string[]) => void;
  exclude?: string[];
  id?: string;
}

/** 参加者の選択（氏名・部署で検索して追加） */
export function ParticipantsInput({ value, onChange, exclude = [], id }: Props) {
  const users = useAppStore((s) => s.users);
  const deps = useDepartmentMap();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const candidates = useMemo(() => {
    const nq = q.trim();
    return users
      .filter((u) => u.active && !value.includes(u.id) && !exclude.includes(u.id))
      .filter((u) => !nq || `${u.name}${u.kana}${u.email}${deps.get(u.departmentId)?.name ?? ''}`.includes(nq))
      .slice(0, 8);
  }, [users, value, exclude, q, deps]);

  const add = (uid: string) => {
    onChange([...value, uid]);
    setQ('');
    setActive(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(candidates.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      if (open && candidates[active]) {
        e.preventDefault();
        add(candidates[active].id);
      }
    } else if (e.key === 'Backspace' && !q && value.length) {
      onChange(value.slice(0, -1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const shown = expanded ? value : value.slice(0, 3);
  const hidden = value.length - shown.length;

  return (
    <div className="rel">
      <div className="tag-input" onClick={() => inputRef.current?.focus()}>
        {shown.map((uid) => {
          const u = users.find((x) => x.id === uid);
          return (
            <span key={uid} className="tag tag-removable">
              {u?.name ?? '不明'}
              <button
                type="button"
                aria-label={`${u?.name ?? ''}を削除`}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(value.filter((x) => x !== uid));
                }}
              >
                <X />
              </button>
            </span>
          );
        })}
        {hidden > 0 && (
          <button type="button" className="tag" style={{ border: 0, cursor: 'pointer' }} onClick={() => setExpanded(true)}>
            他{hidden}名
          </button>
        )}
        <input
          ref={inputRef}
          id={id}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          placeholder={value.length ? '' : '氏名・部署で検索して追加'}
          aria-label="参加者を追加"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
        />
      </div>
      {open && candidates.length > 0 && (
        <div className="menu" role="listbox" style={{ left: 0, right: 0, top: 'calc(100% + 4px)', maxHeight: 260, overflowY: 'auto' }}>
          {candidates.map((u, i) => (
            <button
              type="button"
              key={u.id}
              className="menu-item"
              role="option"
              aria-selected={i === active}
              style={i === active ? { background: 'var(--c-gray-100)' } : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(u.id)}
            >
              <span style={{ fontWeight: 600 }}>{u.name}</span>
              <span className="muted text-sm">{deps.get(u.departmentId)?.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

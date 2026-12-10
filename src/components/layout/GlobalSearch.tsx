import { Building2, CalendarPlus, DoorOpen, MapPin, Search } from 'lucide-react';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { ROOM_TYPE_LABEL } from '../../domain/types';
import { useEquipmentMap, useSiteMap, useSortedSites } from '../../store/hooks';
import { useAppStore } from '../../store/store';

interface Hit {
  key: string;
  icon: 'room' | 'site' | 'action';
  title: string;
  sub: string;
  to: string;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\s+/g, '');
}

/** ヘッダーの検索（会議室・拠点・設備） */
export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const rooms = useAppStore((s) => s.rooms);
  const sites = useSortedSites();
  const siteMap = useSiteMap();
  const eqMap = useEquipmentMap();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const hits = useMemo<Hit[]>(() => {
    const nq = normalize(q);
    if (!nq) return [];
    const out: Hit[] = [];
    for (const site of sites) {
      if (normalize(site.name + site.area).includes(nq)) {
        out.push({ key: `s-${site.id}`, icon: 'site', title: site.name, sub: `${site.area}・この拠点の会議室`, to: `/search?site=${site.id}` });
      }
    }
    for (const room of rooms) {
      const site = siteMap.get(room.siteId);
      const eqNames = room.equipmentIds.map((id) => eqMap.get(id)?.name ?? '').join(' ');
      const hay = normalize(`${site?.name ?? ''}${room.name}${ROOM_TYPE_LABEL[room.type]}${eqNames}${room.floor}階`);
      if (hay.includes(nq)) {
        out.push({
          key: `r-${room.id}`,
          icon: 'room',
          title: `${site?.name ?? ''} ${room.name}`,
          sub: `${ROOM_TYPE_LABEL[room.type]}・${room.capacity}名・${room.floor}階${room.status !== 'active' ? '・利用停止中' : ''}`,
          to: `/rooms/${room.id}`,
        });
      }
    }
    for (const eq of eqMap.values()) {
      if (normalize(eq.name + (eq.filterLabel ?? '')).includes(nq) && eq.filterable) {
        out.push({ key: `e-${eq.id}`, icon: 'action', title: `「${eq.filterLabel ?? eq.name}」で空室を検索`, sub: '設備で絞り込む', to: `/search?site=all&eq=${eq.id}` });
      }
    }
    out.push({ key: 'kw', icon: 'action', title: `「${q.trim()}」で空室を検索`, sub: 'キーワード検索', to: `/search?site=all&q=${encodeURIComponent(q.trim())}` });
    return out.slice(0, 12);
  }, [q, rooms, sites, siteMap, eqMap]);

  const go = (hit: Hit) => {
    navigate(hit.to);
    setQ('');
    setFocused(false);
    inputRef.current?.blur();
    onClose();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 日本語入力の変換確定中のキー（Enter など）は確定だけに使い、検索は動かさない。
    // Chrome は isComposing、Safari は確定直後の keyCode 229 で判定する。
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(hits.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = hits[active] ?? hits[hits.length - 1];
      if (hit) go(hit);
    } else if (e.key === 'Escape') {
      setQ('');
      inputRef.current?.blur();
      onClose();
    }
  };

  const showResults = focused && q.trim().length > 0;

  return (
    <div className="header-search" data-open={open} role="search">
      <Search aria-hidden="true" />
      <input
        ref={inputRef}
        className="input"
        type="search"
        placeholder="会議室・拠点・設備で検索"
        aria-label="会議室・拠点・設備で検索"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={showResults}
        aria-controls="global-search-results"
        aria-autocomplete="list"
      />
      {showResults && (
        <div className="search-results" id="global-search-results" role="listbox">
          {hits.map((hit, i) => (
            <button
              type="button"
              key={hit.key}
              className="search-result"
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(hit)}
            >
              <span className="search-result-icon">
                {hit.icon === 'room' ? <DoorOpen /> : hit.icon === 'site' ? <MapPin /> : hit.key === 'kw' ? <Search /> : hit.key.startsWith('e-') ? <CalendarPlus /> : <Building2 />}
              </span>
              <span style={{ minWidth: 0 }}>
                <span className="search-result-title truncate" style={{ display: 'block' }}>
                  {hit.title}
                </span>
                <span className="search-result-sub">{hit.sub}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

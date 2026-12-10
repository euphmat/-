import { useId } from 'react';
import type { RoomType } from '../../domain/types';

/**
 * 会議室のイラスト（写真が未登録のときに表示）。
 * 種別ごとにレイアウトを変え、部屋 ID から色味を少し変える。
 */

const CHAIRS = ['#2b3038', '#2f3f56', '#3a3f47', '#33473d'];
const WALLS: Array<[string, string]> = [
  ['#efeeeb', '#e2e0dc'],
  ['#eef1f4', '#dfe4ea'],
  ['#f1eee9', '#e5dfd6'],
];
const ACCENTS = ['#5b7c99', '#6f8f72', '#8c6f9b', '#b0805a'];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface Props {
  type: RoomType;
  seed: string;
  className?: string;
  label?: string;
}

export function RoomIllustration({ type, seed, className, label }: Props) {
  const uid = useId().replace(/:/g, '');
  const h = hash(seed);
  const chair = CHAIRS[h % CHAIRS.length];
  const [wallA, wallB] = WALLS[(h >>> 3) % WALLS.length];
  const accent = ACCENTS[(h >>> 5) % ACCENTS.length];
  const id = (n: string) => `${uid}-${n}`;

  return (
    <svg
      className={className}
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label ?? '会議室のイメージ'}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={wallA} />
          <stop offset="1" stopColor={wallB} />
        </linearGradient>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9d2ea" />
          <stop offset="1" stopColor="#e7f0f8" />
        </linearGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8d929b" />
          <stop offset="1" stopColor="#6c717a" />
        </linearGradient>
        <linearGradient id={id('wood')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dcb88f" />
          <stop offset="1" stopColor="#c39668" />
        </linearGradient>
        <linearGradient id={id('screen')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#33445c" />
          <stop offset="0.55" stopColor="#1d2836" />
          <stop offset="1" stopColor="#141b25" />
        </linearGradient>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#cfe3f3" stopOpacity="0.25" />
        </linearGradient>
        <radialGradient id={id('light')} cx="0.5" cy="0" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 天井・壁・床 */}
      <rect width="320" height="22" fill="#f6f6f7" />
      <rect y="22" width="320" height="100" fill={`url(#${id('wall')})`} />
      <rect y="122" width="320" height="78" fill={`url(#${id('floor')})`} />
      <rect y="120" width="320" height="3" fill="#c9c6c0" />
      <rect x="70" y="8" width="70" height="3" rx="1.5" fill="#fff" />
      <rect x="180" y="8" width="70" height="3" rx="1.5" fill="#fff" />
      <ellipse cx="105" cy="22" rx="60" ry="14" fill={`url(#${id('light')})`} />
      <ellipse cx="215" cy="22" rx="60" ry="14" fill={`url(#${id('light')})`} />

      {type === 'booth' ? (
        <Booth id={id} accent={accent} chair={chair} />
      ) : type === 'reception' ? (
        <Reception id={id} accent={accent} />
      ) : type === 'space' ? (
        <Space id={id} accent={accent} chair={chair} />
      ) : (
        <Meeting id={id} chair={chair} large={type === 'large'} />
      )}
    </svg>
  );
}

type IdFn = (n: string) => string;

function Window({ id, x, w }: { id: IdFn; x: number; w: number }) {
  const buildings = [
    [0.02, 40], [0.12, 58], [0.22, 34], [0.3, 66], [0.42, 46], [0.52, 74], [0.63, 40], [0.72, 56], [0.84, 38], [0.92, 62],
  ];
  const mullions = Math.max(2, Math.round(w / 34));
  return (
    <g>
      <rect x={x} y="26" width={w} height="94" fill={`url(#${id('sky')})`} />
      {buildings.map(([bx, bh], i) => (
        <rect key={i} x={x + bx * w} y={120 - bh} width={w * 0.1} height={bh} fill={i % 2 ? '#9fb3c8' : '#b3c4d6'} />
      ))}
      {buildings.map(([bx, bh], i) =>
        i % 3 === 0 ? (
          <g key={`w${i}`} fill="#e7eef6" opacity="0.7">
            <rect x={x + bx * w + 3} y={120 - bh + 6} width="3" height="3" />
            <rect x={x + bx * w + 9} y={120 - bh + 6} width="3" height="3" />
            <rect x={x + bx * w + 3} y={120 - bh + 14} width="3" height="3" />
          </g>
        ) : null,
      )}
      {Array.from({ length: mullions - 1 }, (_, i) => (
        <rect key={i} x={x + ((i + 1) * w) / mullions - 1.5} y="26" width="3" height="94" fill="#d5d9df" />
      ))}
      <rect x={x} y="26" width={w} height="94" fill="none" stroke="#cfd4da" strokeWidth="3" />
      <rect x={x} y="26" width={w} height="94" fill={`url(#${id('glass')})`} opacity="0.35" />
    </g>
  );
}

function Plant({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-7 0 L7 0 L5 16 L-5 16 Z" fill="#f2f2f0" stroke="#d6d6d2" />
      <ellipse cx="-6" cy="-8" rx="5" ry="10" fill="#3f7d4e" transform="rotate(-25 -6 -8)" />
      <ellipse cx="6" cy="-9" rx="5" ry="11" fill="#4f9a5f" transform="rotate(22 6 -9)" />
      <ellipse cx="0" cy="-14" rx="5" ry="12" fill="#468c57" />
      <ellipse cx="-11" cy="-2" rx="4" ry="8" fill="#5aa66a" transform="rotate(-55 -11 -2)" />
      <ellipse cx="11" cy="-2" rx="4" ry="8" fill="#3f7d4e" transform="rotate(55 11 -2)" />
    </g>
  );
}

function Chair({ x, y, w, h, color }: { x: number; y: number; w: number; h: number; color: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={w * 0.28} fill={color} />
      <rect x={x + w * 0.18} y={y + h * 0.12} width={w * 0.64} height={h * 0.18} rx={2} fill="#ffffff" opacity="0.08" />
    </g>
  );
}

function Meeting({ id, chair, large }: { id: IdFn; chair: string; large: boolean }) {
  const top: [number, number] = large ? [70, 250] : [98, 222];
  const bottom: [number, number] = large ? [28, 292] : [58, 262];
  const backChairs = large ? [86, 112, 138, 164, 190, 216] : [110, 138, 166, 194];
  const frontChairs = large ? [52, 112, 172, 232] : [82, 146, 210];
  return (
    <g>
      <Window id={id} x={large ? 196 : 206} w={large ? 124 : 114} />
      {/* モニター / スクリーン */}
      {large ? (
        <g>
          <rect x="22" y="36" width="76" height="46" rx="2" fill="#2a3442" />
          <rect x="25" y="39" width="70" height="40" fill={`url(#${id('screen')})`} />
          <rect x="106" y="36" width="76" height="46" rx="2" fill="#2a3442" />
          <rect x="109" y="39" width="70" height="40" fill={`url(#${id('screen')})`} />
          <path d="M30 70 L48 56 L60 64 L80 48 L90 54" stroke="#4a8de3" strokeWidth="2" fill="none" opacity="0.6" />
        </g>
      ) : (
        <g>
          <rect x="38" y="40" width="96" height="56" rx="3" fill="#232b36" />
          <rect x="42" y="44" width="88" height="48" fill={`url(#${id('screen')})`} />
          <rect x="74" y="65" width="24" height="3" rx="1.5" fill="#4a8de3" opacity="0.55" />
          <rect x="30" y="100" width="112" height="20" rx="2" fill="#d4d0ca" />
          <rect x="30" y="100" width="112" height="3" fill="#e4e1dc" />
        </g>
      )}
      <Plant x={large ? 186 : 192} y={104} scale={0.9} />
      {/* 奥の椅子（テーブルより先に描画） */}
      {backChairs.map((x) => (
        <Chair key={x} x={x} y={112} w={20} h={22} color={chair} />
      ))}
      {/* テーブル */}
      <ellipse cx="160" cy="188" rx="140" ry="10" fill="#000" opacity="0.12" />
      <polygon points={`${top[0]},128 ${top[1]},128 ${bottom[1]},176 ${bottom[0]},176`} fill={`url(#${id('wood')})`} />
      <polygon points={`${bottom[0]},176 ${bottom[1]},176 ${bottom[1]},182 ${bottom[0]},182`} fill="#a87d52" />
      <line x1={(top[0] + bottom[0]) / 2 + 10} y1="152" x2={(top[1] + bottom[1]) / 2 - 10} y2="152" stroke="#e8cba6" strokeWidth="1" opacity="0.7" />
      {/* 手前の椅子 */}
      {frontChairs.map((x) => (
        <Chair key={x} x={x} y={174} w={large ? 44 : 40} h={40} color={chair} />
      ))}
    </g>
  );
}

function Reception({ id, accent }: { id: IdFn; accent: string }) {
  return (
    <g>
      <Window id={id} x={214} w={106} />
      {/* 絵画 */}
      <rect x="44" y="38" width="80" height="50" fill="#fff" stroke="#c9b79c" strokeWidth="3" />
      <rect x="50" y="44" width="68" height="38" fill="#e9eef3" />
      <circle cx="96" cy="56" r="8" fill="#e8b86a" opacity="0.85" />
      <path d="M50 82 L70 62 L84 74 L96 66 L118 82 Z" fill={accent} opacity="0.7" />
      <Plant x={196} y={104} />
      {/* ソファ */}
      <rect x="30" y="112" width="132" height="34" rx="8" fill={accent} />
      <rect x="22" y="128" width="148" height="38" rx="8" fill={accent} />
      <rect x="22" y="128" width="148" height="38" rx="8" fill="#000" opacity="0.12" />
      <rect x="38" y="124" width="56" height="22" rx="5" fill="#fff" opacity="0.14" />
      <rect x="98" y="124" width="56" height="22" rx="5" fill="#fff" opacity="0.14" />
      <rect x="18" y="122" width="16" height="48" rx="6" fill={accent} />
      <rect x="158" y="122" width="16" height="48" rx="6" fill={accent} />
      {/* ローテーブル */}
      <ellipse cx="200" cy="186" rx="64" ry="7" fill="#000" opacity="0.12" />
      <rect x="146" y="164" width="104" height="9" rx="3" fill={`url(#${id('wood')})`} />
      <rect x="154" y="173" width="5" height="14" fill="#a87d52" />
      <rect x="237" y="173" width="5" height="14" fill="#a87d52" />
      <rect x="186" y="156" width="20" height="8" rx="2" fill="#fff" />
      {/* 1人掛けソファ */}
      <rect x="262" y="128" width="50" height="48" rx="9" fill={accent} />
      <rect x="262" y="146" width="50" height="34" rx="8" fill="#000" opacity="0.1" />
    </g>
  );
}

function Booth({ id, accent, chair }: { id: IdFn; accent: string; chair: string }) {
  return (
    <g>
      <Window id={id} x={0} w={70} />
      <Plant x={270} y={104} />
      <ellipse cx="160" cy="194" rx="86" ry="6" fill="#000" opacity="0.15" />
      {/* ブース本体 */}
      <rect x="88" y="16" width="144" height="178" rx="6" fill="#39414d" />
      <rect x="96" y="24" width="128" height="162" rx="3" fill={accent} />
      <rect x="96" y="24" width="128" height="162" rx="3" fill="#000" opacity="0.08" />
      {/* 室内: デスクとモニター */}
      <rect x="126" y="70" width="68" height="40" rx="2" fill="#232b36" />
      <rect x="129" y="73" width="62" height="34" fill={`url(#${id('screen')})`} />
      <rect x="157" y="110" width="6" height="12" fill="#5b6370" />
      <rect x="104" y="122" width="112" height="8" rx="2" fill={`url(#${id('wood')})`} />
      <Chair x={138} y={134} w={44} h={40} color={chair} />
      {/* ガラス扉 */}
      <rect x="96" y="24" width="128" height="162" rx="3" fill={`url(#${id('glass')})`} />
      <path d="M110 30 L150 30 L110 90 Z" fill="#fff" opacity="0.18" />
      <path d="M200 120 L220 92 L220 140 Z" fill="#fff" opacity="0.12" />
      <rect x="214" y="96" width="4" height="26" rx="2" fill="#cfd5dc" />
      <rect x="96" y="20" width="128" height="4" fill="#4c5563" />
      <circle cx="226" cy="20" r="2.5" fill="#4ade80" />
    </g>
  );
}

function Space({ id, accent, chair }: { id: IdFn; accent: string; chair: string }) {
  return (
    <g>
      <Window id={id} x={0} w={320} />
      {/* ペンダントライト */}
      {[90, 230].map((x) => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="40" stroke="#3a3f47" strokeWidth="1.2" />
          <path d={`M${x - 14} 52 Q${x} 34 ${x + 14} 52 Z`} fill="#2f343b" />
          <ellipse cx={x} cy="52" rx="14" ry="3" fill="#ffe9b0" />
        </g>
      ))}
      <Plant x={300} y={104} scale={1.2} />
      <Plant x={18} y={104} scale={1.1} />
      {/* 丸テーブルとスツール */}
      {[90, 230].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="190" rx="54" ry="6" fill="#000" opacity="0.12" />
          <rect x={x - 3} y="150" width="6" height="38" fill="#3a3f47" />
          <ellipse cx={x} cy="150" rx="46" ry="11" fill={`url(#${id('wood')})`} />
          <ellipse cx={x} cy="148" rx="46" ry="9" fill="#e4c59f" opacity="0.5" />
          <rect x={x - 66} y="160" width="20" height="26" rx="6" fill={accent} />
          <rect x={x + 46} y="160" width="20" height="26" rx="6" fill={chair} />
        </g>
      ))}
    </g>
  );
}

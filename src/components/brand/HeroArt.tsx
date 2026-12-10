import { useId } from 'react';

/** ホーム画面のヒーロー背景（高層階の会議室から見た街並みのイメージ） */
export function HeroArt({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${uid}-${n}`;
  const far = [
    [0, 70], [26, 96], [48, 62], [70, 120], [96, 84], [118, 140], [146, 92], [170, 110], [196, 76], [220, 128], [248, 98],
    [272, 150], [300, 88], [326, 116], [352, 72], [378, 132], [404, 94], [430, 160], [458, 104], [486, 82], [512, 136],
    [540, 98], [566, 122], [592, 86], [620, 146], [648, 92], [676, 118], [704, 74], [730, 138], [758, 100], [786, 124],
    [812, 90], [840, 150], [868, 104], [896, 80], [924, 132], [952, 96], [980, 118], [1008, 84], [1036, 140], [1064, 100],
    [1092, 126], [1120, 90], [1148, 112], [1176, 76],
  ];
  return (
    <svg className={className} viewBox="0 0 1200 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5f7f9f" />
          <stop offset="0.6" stopColor="#9db4c9" />
          <stop offset="1" stopColor="#c7d5e2" />
        </linearGradient>
        <linearGradient id={id('shade')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0b1a2e" stopOpacity="0.96" />
          <stop offset="0.45" stopColor="#0d2035" stopOpacity="0.78" />
          <stop offset="1" stopColor="#0d2035" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={id('table')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a6a4b" />
          <stop offset="1" stopColor="#5e4632" />
        </linearGradient>
      </defs>
      <rect width="1200" height="240" fill={`url(#${id('sky')})`} />
      {far.map(([x, h], i) => (
        <rect key={i} x={x} y={200 - h} width="24" height={h + 40} fill={i % 3 === 0 ? '#6d8299' : i % 3 === 1 ? '#7d91a6' : '#5f748b'} opacity="0.9" />
      ))}
      {far.map(([x, h], i) =>
        i % 2 === 0 ? (
          <g key={`w${i}`} fill="#dfe8f1" opacity="0.35">
            {Array.from({ length: Math.floor(h / 14) }, (_, j) => (
              <rect key={j} x={x + 5} y={206 - h + j * 14} width="14" height="3" />
            ))}
          </g>
        ) : null,
      )}
      {/* 窓枠 */}
      {[160, 400, 640, 880, 1120].map((x) => (
        <rect key={x} x={x} y="0" width="10" height="240" fill="#1d2a3a" opacity="0.85" />
      ))}
      <rect x="0" y="0" width="1200" height="12" fill="#1d2a3a" opacity="0.9" />
      {/* 室内: テーブルと椅子 */}
      <polygon points="560,196 1060,196 1140,240 500,240" fill={`url(#${id('table')})`} />
      {[600, 680, 760, 840, 920, 1000].map((x) => (
        <rect key={x} x={x} y="160" width="44" height="44" rx="12" fill="#161b22" />
      ))}
      <rect x="1060" y="70" width="110" height="64" rx="3" fill="#12171f" />
      <rect x="1065" y="75" width="100" height="54" fill="#223146" />
      <rect width="1200" height="240" fill={`url(#${id('shade')})`} />
    </svg>
  );
}

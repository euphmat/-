/*
 * グラフの配色（dataviz の検証済みパレット）。
 * - 系列が1つのグラフは SERIES[0] のみを使う
 * - 種別の内訳は種別ごとに固定の色（順位で塗り替えない）
 * - 量の大小は単色（青）の濃淡（SEQUENTIAL）
 * 検証: node scripts/validate_palette.js "#257de0,#f47230,#00b894,#f2a600,#ee7fac" --mode light
 *   → 隣接ペアの CVD ΔE 11.8 以上で合格。橙・水色・黄・桃は白背景で 3:1 未満のため、
 *     凡例とテーブル表示（表で見る）を必ず併記する。
 */
import type { RoomType } from '../../domain/types';

export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'] as const;

/** 色の割り当て順 = 並び順（隣り合う色の組み合わせが検証済み） */
export const TYPE_ORDER: RoomType[] = ['meeting', 'large', 'reception', 'booth', 'space'];
export const TYPE_COLOR: Record<RoomType, string> = {
  meeting: SERIES[0],
  large: SERIES[1],
  reception: SERIES[2],
  booth: SERIES[3],
  space: SERIES[4],
};
/** 色の上に置く文字色（黄色のみ黒、その他は白） */
export const TYPE_INK: Record<RoomType, string> = {
  meeting: '#ffffff',
  large: '#ffffff',
  reception: '#ffffff',
  booth: '#0b0b0b',
  space: '#ffffff',
};

/** 単色の濃淡（稼働率ヒートマップ用）。0 は背景になじむ薄いグレー */
export const SEQ_ZERO = '#f1f4f8';
export const SEQUENTIAL = ['#cce3fd', '#9dc8f7', '#6aabf1', '#257de0', '#1b64be', '#0e3d7e'] as const;
/** 稼働率（0〜1）の区切り（6段階） */
export const SEQ_BREAKS = [0.15, 0.3, 0.45, 0.6, 0.75] as const;

export function seqIndex(v: number): number {
  if (v <= 0) return -1;
  let i = 0;
  while (i < SEQ_BREAKS.length && v >= SEQ_BREAKS[i]) i++;
  return i;
}

export function seqColor(v: number): string {
  const i = seqIndex(v);
  return i < 0 ? SEQ_ZERO : SEQUENTIAL[i];
}

/** 濃い色の上は白文字 */
export function seqInk(v: number): string {
  return seqIndex(v) >= 3 ? '#ffffff' : '#0b0b0b';
}

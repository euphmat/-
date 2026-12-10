import { useCallback, useEffect, useRef, useState } from "react";
import { create } from "zustand";

/*
 * サーバーとの通信の待ち時間を再現する（デモ用）。
 * データはブラウザ内に保存しているため処理は一瞬で終わるが、
 * 実際のシステムと同じく「送信中」「検索中」の表示を出すために短く待つ。
 */

interface NetworkState {
  /** 通信中の処理の数（画面上部の進捗バーに使う） */
  pending: number;
}

export const useNetworkStore = create<NetworkState>()(() => ({ pending: 0 }));

const RANGE = {
  /** 画面の表示（画面の切り替え・詳細を開く） */
  page: [300, 600],
  /** 検索・読み込み */
  read: [380, 760],
  /** 登録・更新・削除 */
  write: [650, 1150],
} as const;

export type RequestKind = keyof typeof RANGE;

export function latencyMs(kind: RequestKind): number {
  const [min, max] = RANGE[kind];
  return Math.round(min + Math.random() * (max - min));
}

/** 通信の開始を記録し、終了時に呼ぶ関数を返す（2回呼んでも1回分だけ減らす） */
export function beginRequest(): () => void {
  useNetworkStore.setState((s) => ({ pending: s.pending + 1 }));
  let done = false;
  return () => {
    if (done) return;
    done = true;
    useNetworkStore.setState((s) => ({ pending: Math.max(0, s.pending - 1) }));
  };
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 待ち時間のあとで fn を実行して結果を返す */
export async function request<T>(
  fn: () => T | Promise<T>,
  kind: RequestKind = "write",
): Promise<T> {
  const end = beginRequest();
  try {
    await wait(latencyMs(kind));
    return await fn();
  } finally {
    end();
  }
}

/**
 * ボタンごとの送信中状態。
 * run(key, fn) で送信し、送信中は busy === key になる。送信中の二重送信は無視する。
 */
export function useBusy() {
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  const run = useCallback(
    async <T>(
      key: string,
      fn: () => T | Promise<T>,
      kind: RequestKind = "write",
    ): Promise<T | undefined> => {
      if (lock.current) return undefined;
      lock.current = true;
      setBusy(key);
      try {
        return await request(fn, kind);
      } finally {
        lock.current = false;
        setBusy(null);
      }
    },
    [],
  );
  return [busy, run] as const;
}

/**
 * 検索条件（key）が変わるたびに短く待ってから結果を出す。
 * 待っている間は loading が true。条件を続けて変えた場合は最後の変更から待つ。
 * initial: true なら最初の表示は待たずに出す（条件を変えたときだけ待つ）。
 */
export function useSimulatedQuery<T>(
  value: T,
  key: string,
  options?: { initial?: boolean },
): { value: T | undefined; loading: boolean } {
  const [loaded, setLoaded] = useState<{ key: string; value: T } | null>(() =>
    options?.initial ? { key, value } : null,
  );
  const settled = loaded?.key === key;
  useEffect(() => {
    if (settled) return;
    const end = beginRequest();
    const timer = setTimeout(() => {
      setLoaded({ key, value });
      end();
    }, latencyMs("read"));
    return () => {
      clearTimeout(timer);
      end();
    };
  }, [key, value, settled]);
  return { value: settled ? value : loaded?.value, loading: !settled };
}

/**
 * key が変わるたびに短く「読み込み中」にする（画面の切り替え・詳細を開くとき用）。
 * key が null の間は何もしない。initial: true なら最初の表示は待たずに出す。
 */
export function useSimulatedLoad(
  key: string | null,
  kind: RequestKind = "page",
  options?: { initial?: boolean },
): boolean {
  const [loadedKey, setLoadedKey] = useState<string | null>(() =>
    options?.initial ? key : null,
  );
  // 閉じたら（key が null）忘れて、同じものを開き直したときも読み込み中にする
  if (key === null && loadedKey !== null) setLoadedKey(null);
  const loading = key !== null && loadedKey !== key;
  useEffect(() => {
    if (key === null || loadedKey === key) return;
    const end = beginRequest();
    const timer = setTimeout(() => {
      setLoadedKey(key);
      end();
    }, latencyMs(kind));
    return () => {
      clearTimeout(timer);
      end();
    };
  }, [key, loadedKey, kind]);
  return loading;
}

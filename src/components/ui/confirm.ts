import { create } from 'zustand';
import type { ReactNode } from 'react';

export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** 理由などの入力欄を表示 */
  input?: { label: string; placeholder?: string; required?: boolean; defaultValue?: string };
  /** ラジオの選択肢（繰り返し予約のキャンセル範囲など） */
  choices?: { value: string; label: string; description?: string }[];
  defaultChoice?: string;
  /**
   * 確定ボタンを押したときの処理。指定すると処理が終わるまでダイアログを開いたまま
   * ボタンに送信中の表示を出す。
   */
  onConfirm?: (input: { value: string; choice?: string }) => Promise<unknown>;
  /** 送信中のボタンの文言（例: キャンセルしています…） */
  busyLabel?: string;
}

export interface ConfirmResult {
  confirmed: boolean;
  value: string;
  choice?: string;
}

interface ConfirmState {
  current: (ConfirmOptions & { resolve: (r: ConfirmResult) => void }) | null;
}

export const useConfirmStore = create<ConfirmState>()(() => ({ current: null }));

/** 確認ダイアログを開き、結果を Promise で返す */
export function confirmDialog(options: ConfirmOptions): Promise<ConfirmResult> {
  return new Promise((resolve) => {
    useConfirmStore.setState({ current: { ...options, resolve } });
  });
}

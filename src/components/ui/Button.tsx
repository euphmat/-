import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Spinner } from './Spinner';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** 送信中。スピナーを出してボタンを押せなくする */
  busy?: boolean;
  /** 送信中に表示する文言（例: 保存しています…） */
  busyLabel?: ReactNode;
};

/** 送信中の表示に対応したボタン */
export function Button({ busy = false, busyLabel, children, disabled, type = 'button', ...rest }: Props) {
  return (
    <button type={type} {...rest} disabled={disabled || busy} aria-busy={busy || undefined}>
      {busy ? (
        <>
          <Spinner />
          {busyLabel ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

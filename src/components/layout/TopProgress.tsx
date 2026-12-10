import { useNetworkStore } from '../../store/network';

/** 通信中に画面の最上部に出す細い進捗バー */
export function TopProgress() {
  const active = useNetworkStore((s) => s.pending > 0);
  return <div className="top-progress" data-active={active} aria-hidden="true" />;
}

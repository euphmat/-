import { create } from 'zustand';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  body?: string;
}

interface ToastState {
  items: ToastItem[];
}

export const useToastStore = create<ToastState>()(() => ({ items: [] }));

let seq = 0;

function push(kind: ToastKind, title: string, body?: string, duration = 4200) {
  const id = ++seq;
  useToastStore.setState((s) => ({ items: [...s.items.slice(-3), { id, kind, title, body }] }));
  setTimeout(() => dismissToast(id), duration);
}

export function dismissToast(id: number) {
  useToastStore.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }));
}

export const toast = {
  success: (title: string, body?: string) => push('success', title, body),
  error: (title: string, body?: string) => push('error', title, body, 6000),
  info: (title: string, body?: string) => push('info', title, body),
};

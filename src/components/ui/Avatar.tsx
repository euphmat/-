import type { User } from '../../domain/types';

const COLORS = ['#1a8a74', '#2f6fd0', '#7c4dcc', '#c2410c', '#0e7490', '#be185d', '#4d7c0f', '#b45309'];

/** 氏名のローマ字頭文字（メールアドレスの given.family から）。取れない場合は姓の1文字目 */
function initials(user: Pick<User, 'email' | 'name'>): string {
  const local = user.email.split('@')[0] ?? '';
  const parts = local.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2 && /^[a-z]/i.test(parts[0]) && /^[a-z]/i.test(parts[1])) {
    return (parts[1][0] + parts[0][0]).toUpperCase();
  }
  return user.name.trim().slice(0, 1);
}

function colorFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function Avatar({ user, size }: { user: Pick<User, 'id' | 'email' | 'name'>; size?: 'sm' | 'lg' }) {
  return (
    <span className={`avatar ${size ? `avatar-${size}` : ''}`} style={{ background: colorFor(user.id) }} aria-hidden="true">
      {initials(user)}
    </span>
  );
}

/** ロゴマーク（汎用・架空） */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="30" height="30" rx="8" fill="#fff" />
      <rect x="7" y="9" width="18" height="16" rx="3" fill="none" stroke="#0b4ea2" strokeWidth="2.2" />
      <path d="M7 14 H25" stroke="#0b4ea2" strokeWidth="2.2" />
      <path d="M12 6.5 V11 M20 6.5 V11" stroke="#0b4ea2" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12.2 19.2 L15 21.8 L20.2 16.8" fill="none" stroke="#1fa37a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

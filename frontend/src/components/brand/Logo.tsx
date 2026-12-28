/** Four units of stock, one of them yours. */
export function Logo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={`fill-zinc-900 dark:fill-white ${className}`}>
      <rect width="22" height="22" rx="6" />
      <rect x="26" width="22" height="22" rx="11" className="fill-blue-500" />
      <rect y="26" width="22" height="22" rx="6" />
      <rect x="26" y="26" width="22" height="22" rx="6" />
    </svg>
  )
}

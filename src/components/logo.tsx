/** Runbook logo: a book with a coloured spine and a check mark; same shape as the favicon. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <rect width="100" height="100" rx="22" className="fill-primary" />
      <path d="M22 0H24V100H22A22 22 0 0 1 0 78V22A22 22 0 0 1 22 0Z" className="fill-tone-violet" />
      <path
        d="M38 52L54 68L82 35"
        fill="none"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
    </svg>
  )
}

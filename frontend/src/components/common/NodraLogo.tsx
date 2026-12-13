/** Nodra brand mark: three connected nodes. Mirrors public/favicon.svg. */
export function NodraLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" role="img" aria-label="Nodra" className={className}>
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path d="M10 22V10l12 12V10" fill="none" stroke="var(--primary-foreground)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="10" r="2.6" fill="var(--primary-foreground)" />
      <circle cx="22" cy="22" r="2.6" fill="var(--primary-foreground)" />
    </svg>
  );
}

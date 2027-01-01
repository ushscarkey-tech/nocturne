/** Figures that roll over as they change; the ones that stay, stay still. */
export function Flap({ text, className = "", label }: { text: string; className?: string; label?: string }) {
  return (
    <span className={`figure inline-flex whitespace-nowrap leading-none ${className}`} role="text" aria-label={label ?? text}>
      {[...text].map((c, i) => (
        <span key={`${i}${c}`} className="inline-block overflow-hidden pb-[0.06em]" aria-hidden>
          <span className="inline-block animate-[roll_420ms_var(--ease-glide)_both]">{c === " " ? "\u00a0" : c}</span>
        </span>
      ))}
    </span>
  );
}

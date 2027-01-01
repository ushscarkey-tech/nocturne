import type { ReactNode } from "react";

/** A section's name over its hairline. */
export function Plate({ children, count, id }: { children: ReactNode; count?: number; id?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-rule pb-2.5">
      <h2 id={id} className="text-base text-lamp">
        {children}
      </h2>
      {count !== undefined && <span className="figure text-lg text-mist">{count}</span>}
    </div>
  );
}

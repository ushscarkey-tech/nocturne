"use client";

import { useRef, type ReactNode } from "react";
import { clock } from "@/core/time";
import type { RouteItem } from "@/lib/route-view";
import { Icon } from "@/components/ui/Icon";
import { useFlip } from "@/lib/hooks";
import { useI18n } from "@/i18n";

/** Changes whenever stations move, appear or leave. */
export function routeSignature(items: RouteItem[]): string {
  return items.map((i) => (i.kind === "station" ? `${i.session.id}@${i.session.plannedStart}` : i.key)).join("|");
}

/**
 * The vertical train line. Stations are rings, breaks are ticks,
 * a service pause breaks the line. Pure presentation.
 */
export function RouteLine({
  items,
  compact = false,
  renderActions,
  highlightId,
}: {
  items: RouteItem[];
  compact?: boolean;
  renderActions?: (item: Extract<RouteItem, { kind: "station" }>) => ReactNode;
  highlightId?: string | null;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLOListElement>(null);
  useFlip(ref, routeSignature(items));
  return (
    <ol ref={ref} className="relative" aria-label={t("route.routeTitle")}>
      {items.map((item, i) => (
        <RouteRow
          key={item.kind === "station" ? item.session.id : item.key}
          item={item}
          first={i === 0}
          last={i === items.length - 1}
          compact={compact}
          actions={item.kind === "station" ? renderActions?.(item) : null}
          highlight={item.kind === "station" && item.session.id === highlightId}
        />
      ))}
    </ol>
  );
}

export function RouteRow({
  item,
  first,
  last,
  compact,
  actions,
  highlight,
  rowProps,
}: {
  item: RouteItem;
  first: boolean;
  last: boolean;
  compact: boolean;
  actions: ReactNode;
  highlight: boolean;
  rowProps?: React.LiHTMLAttributes<HTMLLIElement> & { ref?: React.Ref<HTMLLIElement> };
}) {
  const { t, fmt } = useI18n();
  if (item.kind === "stop") {
    return (
      <li data-flip={item.key} className="grid grid-cols-[3.5rem_1.5rem_1fr]" aria-label={t("route.stationStop", { min: item.minutes })}>
        <span />
        <Rail first={first} last={last}>
          <span className="h-px w-2.5 bg-haze" />
        </Rail>
        <p className={`self-center text-[0.9375rem] text-mist ${compact ? "py-2" : "py-2.5"}`}>
          {t("route.stationStop", { min: item.minutes })}
        </p>
      </li>
    );
  }
  if (item.kind === "pause") {
    return (
      <li data-flip={item.key} className="grid grid-cols-[3.5rem_1.5rem_1fr]" aria-label={t("route.servicePaused", { at: clock(item.until) })}>
        <span />
        <div className="relative flex h-full min-h-12 justify-center" aria-hidden>
          <span className="absolute top-0 h-3 w-px bg-rule" />
          <span className="absolute top-1/2 h-px w-3 bg-haze" />
          <span className="absolute bottom-0 h-3 w-px bg-rule" />
        </div>
        <p className="self-center py-4 text-[0.9375rem] text-mist">{t("route.servicePaused", { at: clock(item.until) })}</p>
      </li>
    );
  }

  const { session: s, task } = item;
  const done = s.status === "done" || s.status === "partial";
  const active = s.status === "active";
  return (
    <li
      data-flip={s.id}
      {...rowProps}
      className={`group grid grid-cols-[3.5rem_1.5rem_1fr] transition-colors duration-150 ${highlight ? "animate-rise" : ""} ${rowProps?.className ?? ""}`}
    >
      <time
        dateTime={s.plannedStart}
        className={`figure pt-[0.85rem] text-[1.125rem] leading-tight ${done ? "text-haze" : active ? "text-lamp" : "text-paper"}`}
      >
        {clock(s.plannedStart)}
      </time>
      <Rail first={first} last={last}>
        <span
          className={`relative mt-[1.1rem] size-[9px] self-start rounded-full transition-colors duration-150 ${
            active
              ? "bg-lamp shadow-[0_0_12px_2px_rgb(255_206_136/0.6)]"
              : done
                ? "bg-haze"
                : "border border-paper bg-night-900"
          }`}
        >
          {active && <span className="absolute inset-0 animate-ping rounded-full bg-lamp/40" />}
        </span>
      </Rail>
      <div className={`flex min-w-0 items-start justify-between gap-3 ${compact ? "py-2.5" : "py-3.5"}`}>
        <div className="min-w-0">
          <p className={`truncate text-[1.125rem] leading-snug ${done ? "text-haze line-through decoration-1" : active ? "text-lamp" : ""}`}>
            {task?.title ?? t("route.removedTask")}
            {s.locked && (
              <span className="ml-2 inline-flex translate-y-0.5 text-mist" title={t("route.locked")}>
                <Icon name="lock" size={15} aria-label={t("route.locked")} />
              </span>
            )}
          </p>
          <p className="mt-0.5 truncate text-[0.9375rem] text-mist">
            {fmt.station(s.stationName)} · {fmt.duration(done ? s.completedMinutes : s.plannedMinutes)}
            {s.status === "partial" && ` · ${t("route.continuedLater")}`}
          </p>
        </div>
        {actions}
      </div>
    </li>
  );
}

export function Rail({ first, last, children }: { first: boolean; last: boolean; children: ReactNode }) {
  return (
    <div className="relative flex items-center justify-center" aria-hidden>
      <span className={`absolute w-px bg-rule ${first ? "top-[1.1rem]" : "top-0"} ${last ? "h-[1.1rem]" : "bottom-0"}`} />
      {children}
    </div>
  );
}

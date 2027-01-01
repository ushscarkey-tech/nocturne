"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { stationAt, STATIONS } from "./stations";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Every stop is a place of its own, photographed: the seat, the ticket
 * counter, the tiled platform wall, the album, the driver's desk. Moving
 * between them brings the next one in from the direction of travel, braking.
 */
export function MainFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const at = Math.max(0, stationAt(pathname));
  const place = STATIONS[at].place;
  const seat = pathname.startsWith("/tonight");

  const [trip, setTrip] = useState({ at, path: pathname, dir: 0 });
  if (trip.path !== pathname) setTrip({ at, path: pathname, dir: at === trip.at ? (pathname.length > trip.path.length ? 1 : -1) * 0.25 : Math.sign(at - trip.at) });

  // Each page starts at its own top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const enter = trip.dir === 0 ? "" : Math.abs(trip.dir) < 1 ? "animate-[deal_420ms_var(--ease-glide)_both]" : trip.dir > 0 ? "animate-[arrive-right_560ms_cubic-bezier(.12,.72,.2,1)_both]" : "animate-[arrive-left_560ms_cubic-bezier(.12,.72,.2,1)_both]";

  if (seat) {
    return (
      <main key={pathname} className={`fixed inset-0 h-dvh w-full overflow-hidden ${enter}`}>
        {children}
      </main>
    );
  }
  return (
    <>
      <Place name={place} dir={trip.dir} />
      <main
        key={pathname}
        className={`relative mx-auto min-h-dvh w-full max-w-2xl px-6 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[calc(var(--strip)+max(1.25rem,env(safe-area-inset-top)+0.75rem))] md:px-8 lg:max-w-[74rem] lg:px-10 lg:pb-20 lg:pt-[calc(7rem+var(--strip))] ${enter}`}
      >
        {children}
      </main>
    </>
  );
}

/** The photograph behind a stop. Places that stay the same don't reload or move. */
export function Place({ name, dir = 0 }: { name: string; dir?: number }) {
  const file = name === "window" ? "tasks" : name;
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-night-900" aria-hidden>
      <picture key={file} className="absolute -inset-x-[9%] -top-[6%] bottom-0 lg:inset-0">
        <source media="(max-aspect-ratio: 4/5)" srcSet={`${BASE}/scene/${file}_p.webp`} />
        <img
          src={`${BASE}/scene/${file}_d.webp`}
          alt=""
          className={`h-full w-full object-cover object-top ${Math.abs(dir) < 1 ? "" : dir > 0 ? "animate-[arrive-right_720ms_cubic-bezier(.12,.72,.2,1)_both]" : "animate-[arrive-left_720ms_cubic-bezier(.12,.72,.2,1)_both]"}`}
        />
      </picture>
      {/* lights down: the place is felt, the words are read */}
      <div className="absolute inset-0 bg-[linear-gradient(rgb(9_10_11/0.78),rgb(9_10_11/0.86)_45%,rgb(9_10_11/0.92))]" />
    </div>
  );
}

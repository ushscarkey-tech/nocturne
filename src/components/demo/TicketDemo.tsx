"use client";

import { useEffect, useState } from "react";
import { Ticket } from "@/components/ticket/Ticket";
import type { TicketFace } from "@/core/stats";

const FACE: TicketFace = {
  kind: "journey",
  serial: "1208",
  routeCode: "NL-1208-04",
  from: "BLUE HOUR",
  to: "MIDNIGHT",
  serialLong: "N1208·0417·83",
  dateLabel: "DEC 08",
  departure: "19:40",
  arrival: "23:05",
  stops: 4,
  focused: 165,
  carriage: "RAIN CAR",
  seat: "7A",
  car: "03",
  platform: "04",
  status: "ROUTE COMPLETE",
  completion: 100,
  stationMarks: ["done", "done", "done", "done"],
  hueShift: 0.4,
};
/** Two weeks of nights; the dark ones were days off. */
const NIGHTS = [1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1];

/** The ticket comes out of the slot, is stamped, and the night's window lights. */
export function TicketDemo({ playing, size = "lg", className = "" }: { playing: boolean; size?: "md" | "lg"; className?: string }) {
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    const ids = playing
      ? [setTimeout(() => setPhase(1), 250), setTimeout(() => setPhase(2), 3000)]
      : [setTimeout(() => setPhase(0), 600)];
    return () => ids.forEach(clearTimeout);
  }, [playing]);
  return (
    <div className={`mx-auto w-full ${size === "lg" ? "max-w-[20rem]" : "max-w-[16rem]"} ${className}`}>
      <div className="relative z-10 -mx-3 h-[7px] rounded-full border border-lamp/60 bg-black shadow-[0_6px_14px_rgb(0_0_0/0.8)]" aria-hidden />
      <div className="-mx-4 -mt-[3px] overflow-hidden px-4 pb-6">
        <div className="transition-transform ease-[cubic-bezier(.45,.05,.25,1)]" style={{ transform: phase ? "none" : "translateY(-104%)", transitionDuration: phase ? "2500ms" : "0ms" }}>
          <Ticket key={phase === 2 ? "stamped" : "plain"} face={FACE} style="moon" size={size} stamp={phase === 2} stampFresh />
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-2" aria-hidden>
        {NIGHTS.map((on, i) => {
          const last = i === NIGHTS.length - 1;
          return (
            <span key={i} className="relative h-9 overflow-hidden rounded-[4px] border border-rule-soft bg-black/50">
              <span
                className="absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_100%,#ffdf9f,#d99a4e_45%,transparent)] transition-opacity duration-[900ms]"
                style={{ opacity: on && (last ? phase === 2 : phase > 0) ? (last ? 1 : 0.55) : 0, transitionDelay: last ? "700ms" : `${i * 110}ms` }}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { TicketFace } from "@/core/stats";
import type { Locale } from "@/core/types";
import { PassingLine } from "@/components/rail/StationHeader";
import { Ticket } from "@/components/ticket/Ticket";
import { ButtonLink } from "@/components/ui/Button";
import { TrainWindow } from "@/components/window/TrainWindow";
import { LOCALES, rememberLocale, useLocale } from "@/i18n";
import { isReturning } from "@/lib/returning";
import { COPY } from "./copy";
import { Night } from "./Night";
import { Planner } from "./Planner";
import { Walk } from "./Walk";

const never = () => () => {};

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

/**
 * The front page: the walk to the train, then the parts of the app that can be
 * tried standing here. It is the real planner, the real re-planning and the
 * real window. Exported in Korean; other languages swap in.
 */
export function Landing() {
  const locale = useLocale("ko");
  const c = COPY[locale];
  const back = useSyncExternalStore(never, isReturning, () => false);
  const href = back ? "/tonight" : "/intro";

  return (
    <div className="overflow-x-clip bg-night-950">
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 bg-[linear-gradient(rgb(8_9_10/0.75),transparent)] pb-6 pt-[env(safe-area-inset-top)]">
        <div className="pointer-events-auto mx-auto flex h-16 max-w-[80rem] items-center justify-between gap-3 px-4 min-[380px]:px-6 sm:px-10">
          <span className="font-sign text-[0.875rem] font-light tracking-[0.2em] min-[380px]:text-[1rem] sm:tracking-[0.34em]">NOCTURNE</span>
          <div className="flex items-center gap-2 sm:gap-5">
            <select
              value={locale}
              onChange={(e) => rememberLocale(e.target.value as Locale)}
              aria-label={c.language}
              className="h-11 [field-sizing:content] bg-transparent text-right text-[0.9375rem] text-paper-dim hover:text-paper [&>option]:bg-night-800"
            >
              {LOCALES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <ButtonLink href={href} variant="secondary" size="sm" className="whitespace-nowrap">
              {back ? c.open : c.start}
            </ButtonLink>
          </div>
        </div>
      </header>

      <main>
        <Walk c={c} href={href} />

        <Band>
          <h2 className={H2}>{c.planTitle}</h2>
          <PassingLine className="mt-8" />
          <Planner key={locale} c={c} />
        </Band>

        <Band>
          <Night c={c} />
        </Band>

        <Window title={c.rideTitle} task={c.rideTask} />

        <Band>
          <div className="grid items-center gap-14 md:grid-cols-2">
            <h2 className={`${H2} md:order-2`}>{c.ticketTitle}</h2>
            <div className="mx-auto w-full max-w-[20rem]">
              <Ticket face={FACE} style="moon" size="lg" />
            </div>
          </div>
        </Band>

        <section className="px-6 pb-36 pt-16 text-center">
          <h2 className={H2}>{c.endTitle}</h2>
          <PassingLine className="mx-auto mt-8 max-w-md" />
          <ButtonLink href={href} variant="primary" size="lg" className="mt-10 min-w-44">
            {c.board}
          </ButtonLink>
        </section>
      </main>
    </div>
  );
}

const H2 = "whitespace-pre-line text-[clamp(2.25rem,5.4vw,4.25rem)] font-extralight leading-[1.14] tracking-[-0.02em] [word-break:keep-all]";

/** A stretch of the page that comes up as it is reached. */
function Band({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.getBoundingClientRect().top < window.innerHeight) return;
    const off = setTimeout(() => setSeen(false), 0);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (clearTimeout(off), setSeen(true), io.disconnect()), { rootMargin: "0px 0px -18% 0px" });
    io.observe(el);
    return () => {
      clearTimeout(off);
      io.disconnect();
    };
  }, []);
  return (
    <section ref={ref} className={`mx-auto max-w-[80rem] px-6 py-24 transition-[opacity,transform] duration-[1100ms] ease-[var(--ease-glide)] motion-reduce:!opacity-100 sm:px-10 sm:py-36 ${seen ? "" : "translate-y-10 opacity-0"}`}>
      {children}
    </section>
  );
}

const RAIN = { rain: 1, moon: 0, tunnel: 0 };

/** The app's own window, running. Mounted only while it is near, so nothing draws out of sight. */
function Window({ title, task }: { title: string; task: string }) {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [left, setLeft] = useState(25 * 60);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "20% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    void import("@/components/window/engine").then(({ pane }) => pane.run());
    const id = setInterval(() => setLeft((s) => (s > 1 ? s - 1 : 25 * 60)), 1000);
    return () => clearInterval(id);
  }, [near]);
  const big = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  return (
    <section ref={ref} className="relative h-dvh bg-night-950">
      {near && <TrainWindow className="absolute inset-0" words={{ big, small: task }} weather={RAIN} draw={false} label={task} />}
      <h2 className="pointer-events-none absolute inset-x-0 bottom-[max(2.5rem,env(safe-area-inset-bottom))] whitespace-pre-line px-6 text-center text-[clamp(1.75rem,3.6vw,2.75rem)] font-extralight leading-tight [text-shadow:0_2px_30px_rgb(0_0_0/0.9)]">{title}</h2>
    </section>
  );
}

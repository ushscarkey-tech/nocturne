"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Locale } from "@/core/types";
import { ConditionDemo } from "@/components/demo/ConditionDemo";
import { TicketDemo } from "@/components/demo/TicketDemo";
import { ButtonLink } from "@/components/ui/Button";
import { TrainWindow } from "@/components/window/TrainWindow";
import { LOCALES, rememberLocale, useLocale } from "@/i18n";
import { isReturning } from "@/lib/returning";
import { useScrollStep, useSeen } from "@/lib/scroll";
import { COPY, type LandingCopy } from "./copy";
import { Difference } from "./Difference";
import { Night } from "./Night";
import { Planner } from "./Planner";
import { frameSrc } from "./stage";
import { UPRIGHT, Walk } from "./Walk";
import { Why } from "./Why";

const never = () => () => {};
const H2 = "whitespace-pre-line text-[clamp(2.25rem,5.4vw,4.25rem)] font-extralight leading-[1.16] tracking-[-0.02em] [word-break:keep-all]";

/**
 * The front page, told in order: planners nobody opens, why, the train built
 * instead, how it differs, and then each part of it in the order it is used.
 * The parts are the app's own planner, engine, window and ticket. Exported in
 * Korean; other languages swap in.
 */
export function Landing() {
  const locale = useLocale("ko");
  const c = COPY[locale];
  const back = useSyncExternalStore(never, isReturning, () => false);
  const href = back ? "/tonight" : "/intro";

  return (
    <div className="overflow-x-clip bg-night-950">
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 bg-[linear-gradient(rgb(8_9_10/0.94)_55%,transparent)] pb-8 pt-[env(safe-area-inset-top)]">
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
        <Progress />
      </header>

      <main>
        <Hero c={c} href={href} />
        <div className="relative z-10">
          <Why c={c} />
          <Walk c={c} href={href} />
          <Difference c={c} />
          <div className="relative bg-night-950">
            <Stop title={c.planTitle} note={c.planNote}>
              {() => <Planner key={locale} c={c} />}
            </Stop>
            <Stop title={c.conditionTitle} note={c.conditionNote} beside>
              {(seen) => <ConditionDemo tasks={c.conditionTasks} playing={seen} />}
            </Stop>
          </div>
          <Ride c={c} />
          <div className="relative bg-night-950">
            <Stop title={c.nightTitle} note={c.nightNote}>
              {() => <Night c={c} />}
            </Stop>
            <Stop title={c.ticketTitle} note={c.ticketNote} beside>
              {(seen) => <TicketDemo playing={seen} />}
            </Stop>
          </div>
          <End c={c} href={href} />
        </div>
      </main>
    </div>
  );
}

/** How far along the page: a light on the line under the header. */
function Progress() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      ref.current?.style.setProperty("transform", `translateX(${(max > 0 ? window.scrollY / max : 0) * 100}%)`);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
    };
  }, []);
  return (
    <span className="relative mx-auto block h-px max-w-[80rem] px-4 min-[380px]:px-6 sm:px-10" aria-hidden>
      <span className="relative block h-px bg-rule-soft">
        <span ref={ref} className="absolute inset-0 block">
          <span className="absolute -left-5 -top-px h-[3px] w-10 rounded-full bg-[#ffe9c2] shadow-[0_0_14px_2px_rgb(255_206_136/0.6)]" />
        </span>
      </span>
    </span>
  );
}

/** The platform at night, and the question. It stays put while the story slides over it. */
function Hero({ c, href }: { c: LandingCopy; href: string }) {
  return (
    <section className="sticky top-0 h-dvh overflow-hidden">
      <picture>
        { }
        <source media={UPRIGHT} srcSet={frameSrc("p", 0)} />
        <img src={frameSrc("d", 0)} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full origin-[60%_40%] animate-[approach_26s_ease-out_both] object-cover object-[38%_50%]" />
      </picture>
      <div className="absolute inset-0 bg-[linear-gradient(rgb(8_9_10/0.5),rgb(8_9_10/0.1)_30%,rgb(8_9_10/0.45)_52%,rgb(8_9_10/0.94))]" />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[80rem] px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-10 lg:pb-14">
        <h1 className="animate-[lit_1800ms_var(--ease-glide)_200ms_both] whitespace-pre-line text-[clamp(2.125rem,6.6vw,5.5rem)] font-extralight leading-[1.18] tracking-[-0.025em] [word-break:keep-all]">{c.hero}</h1>
        <p className="mt-5 max-w-[34rem] animate-[lit_1400ms_var(--ease-glide)_900ms_both] text-[1.0625rem] leading-relaxed text-paper-dim [word-break:keep-all] sm:text-[1.25rem]">{c.heroNote}</p>
        <div className="mt-8 flex animate-[lit_1200ms_var(--ease-glide)_1300ms_both] items-center justify-between">
          <ButtonLink href={href} variant="primary" size="lg" className="min-w-40">
            {c.start}
          </ButtonLink>
          <span className="block h-14 w-px overflow-hidden bg-rule" aria-hidden>
            <span className="block h-full w-full animate-[fall_2200ms_cubic-bezier(.5,0,.3,1)_infinite] bg-[linear-gradient(transparent,#fff0d2)]" />
          </span>
        </div>
      </div>
    </section>
  );
}

/** One stop on the way through the app: what it is, then the thing itself. */
function Stop({ title, note, beside = false, children }: { title: string; note: string; beside?: boolean; children: (seen: boolean) => ReactNode }) {
  const [ref, seen] = useSeen<HTMLElement>();
  const rise = (delay: number) => ({
    className: "transition-[opacity,transform,filter] duration-[1100ms] ease-[var(--ease-glide)] motion-reduce:!transform-none motion-reduce:!opacity-100 motion-reduce:!filter-none",
    style: { opacity: seen ? 1 : 0, transform: seen ? "none" : "translateY(44px)", filter: seen ? "none" : "blur(5px)", transitionDelay: `${delay}ms` },
  });
  return (
    <section ref={ref} className="relative mx-auto max-w-[80rem] px-6 py-24 sm:px-10 sm:py-36">
      <span className="absolute left-6 top-0 h-16 w-px overflow-hidden bg-rule-soft sm:left-10 sm:h-24" aria-hidden>
        <span className="block h-full w-full origin-top bg-lamp transition-transform duration-[1400ms] ease-[var(--ease-glide)]" style={{ transform: `scaleY(${seen ? 1 : 0})` }} />
      </span>
      <div className={beside ? "grid items-center gap-14 md:grid-cols-2 md:gap-20" : ""}>
        <div>
          <div {...rise(0)}>
            <h2 className={H2}>{title}</h2>
          </div>
          <div {...rise(160)}>
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-paper-dim [word-break:keep-all] sm:text-[1.1875rem]">{note}</p>
          </div>
        </div>
        <div {...rise(300)} className={`${rise(0).className} ${beside ? "" : "mt-14"}`}>
          {children(seen)}
        </div>
      </div>
    </section>
  );
}

const VIEWS = [
  { rain: 1, moon: 0, tunnel: 0 },
  { rain: 0, moon: 0, tunnel: 1 },
  { rain: 0, moon: 1, tunnel: 0 },
];

/** The app's own window, running: scrolling takes it out of the rain, through a tunnel, under the moon. */
function Ride({ c }: { c: LandingCopy }) {
  const ref = useRef<HTMLElement>(null);
  const step = useScrollStep(ref, 3);
  const [near, setNear] = useState(false);
  const [left, setLeft] = useState(25 * 60);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "30% 0px" });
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
    <section ref={ref} className="relative h-[300vh] bg-night-950">
      <div className="sticky top-0 h-dvh overflow-hidden">
        {near && <TrainWindow className="absolute inset-0" words={{ big, small: c.rideTask }} weather={VIEWS[step]} draw="pan" smooth label={c.rideTask} />}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,rgb(8_9_10/0.9))] px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-24 text-center">
          <h2 className="whitespace-pre-line text-[clamp(1.875rem,3.8vw,3rem)] font-extralight leading-[1.2] tracking-[-0.02em]">{c.rideTitle}</h2>
          <p className="mt-6 flex justify-center gap-7 text-[1.0625rem]">
            {c.rideViews.map((v, i) => (
              <span key={v} className={`relative pb-2 transition-colors duration-700 ${step === i ? "text-paper" : "text-mist"}`}>
                {v}
                <span className={`absolute inset-x-0 bottom-0 h-px origin-left bg-[#ffe9c2] shadow-[0_0_12px_2px_rgb(255_206_136/0.6)] transition-transform duration-700 ${step === i ? "scale-x-100" : "scale-x-0"}`} aria-hidden />
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}

/** Back on the platform, door open. */
function End({ c, href }: { c: LandingCopy; href: string }) {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <section ref={ref} className="relative grid h-dvh place-items-center overflow-hidden bg-night-950 text-center">
      <picture>
        <source media={UPRIGHT} srcSet={frameSrc("p", 12)} />
          { }
        <img src={frameSrc("d", 12)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover object-[58%_50%] transition-[opacity,transform] duration-[3200ms] ease-[var(--ease-glide)] ${seen ? "opacity-70" : "scale-110 opacity-0"}`} />
      </picture>
      <div className="absolute inset-0 bg-[linear-gradient(#08090a,transparent_35%,transparent_60%,rgb(8_9_10/0.9))]" />
      <div className={`relative px-6 transition-[opacity,transform] delay-500 duration-[1400ms] ease-[var(--ease-glide)] ${seen ? "" : "translate-y-8 opacity-0"}`}>
        <h2 className={`${H2} [text-shadow:0_2px_40px_rgb(0_0_0/0.9)]`}>{c.endTitle}</h2>
        <ButtonLink href={href} variant="primary" size="lg" className="mt-10 min-w-44">
          {c.board}
        </ButtonLink>
      </div>
    </section>
  );
}

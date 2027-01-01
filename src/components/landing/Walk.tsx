"use client";

import { useEffect, useRef } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePrefersReducedMotion } from "@/lib/hooks";
import type { LandingCopy } from "./copy";
import { frameSrc, Stage } from "./stage";

/** Screens that get the upright photographs. */
export const UPRIGHT = "(max-aspect-ratio: 4/5)";

/** Where each line stands along the way: in, full, out. */
const LINES: [number, number, number, number][] = [
  [0.0, 0.07, 0.24, 0.33],
  [0.42, 0.5, 0.62, 0.7],
  [0.86, 0.94, 2, 3],
];

/**
 * The turn of the story: scrolling walks you along the wet platform, through
 * the door and to the seat.
 */
export function Walk({ c, href }: { c: LandingCopy; href: string }) {
  const root = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const lines = useRef<(HTMLElement | null)[]>([]);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = root.current;
    const box = host.current;
    if (!el || !box || reduced) return;
    const phone = window.matchMedia(UPRIGHT);
    let stage: Stage | null = null;
    let at = -1;
    let raf = 0;
    let last = 0;
    let size = "";

    const target = () => {
      const r = el.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
    };
    const say = () =>
      LINES.forEach(([i0, i1, o0, o1], n) => {
        const line = lines.current[n];
        if (!line) return;
        const o = Math.min(1, Math.max(0, (at - i0) / (i1 - i0))) * (1 - Math.min(1, Math.max(0, (at - o0) / (o1 - o0))));
        line.style.opacity = String(o);
        line.style.visibility = o < 0.01 ? "hidden" : "visible";
      });
    const step = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      // A wheel moves the page in jumps; the walk glides after it.
      const to = target();
      at = at < 0 || Math.abs(to - at) < 0.00015 ? to : at + (to - at) * (1 - Math.exp(-dt * 8));
      const more = stage?.draw(at);
      say();
      if (at === to && !more) raf = last = 0;
      else raf = requestAnimationFrame(step);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(step);
    };
    const fit = () => {
      // No finer than the photographs themselves.
      const k = Math.min(2, window.devicePixelRatio || 1, 2340 / Math.max(box.clientWidth, box.clientHeight));
      const w = Math.round(box.clientWidth * k);
      const h = Math.round(box.clientHeight * k);
      if (!stage || !w || !h || size === `${w} ${h}`) return;
      size = `${w} ${h}`;
      stage.resize(w, h);
      // At once: a phone's address bar resizes the page mid-scroll, and a blank canvas would flash.
      if (at >= 0) stage.draw(at);
      wake();
    };
    const open = () => {
      stage?.close();
      const canvas = document.createElement("canvas");
      canvas.className = "absolute inset-0 h-full w-full";
      box.replaceChildren(canvas);
      stage = Stage.open(canvas, phone.matches ? "p" : "d", wake);
      size = "";
      fit();
    };
    wake();
    // A megabyte of photographs: fetched once the reader is on the way here.
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      open();
      phone.addEventListener("change", open);
    }, { rootMargin: "300% 0px" });
    near.observe(el);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", fit);
    return () => {
      near.disconnect();
      cancelAnimationFrame(raf);
      stage?.close();
      box.replaceChildren();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", fit);
      phone.removeEventListener("change", open);
    };
  }, [reduced]);

  return (
    <section ref={root} className={reduced ? "relative h-dvh" : "relative h-[420vh]"}>
      <div className="sticky top-0 h-dvh overflow-hidden bg-night-950">
        <picture>
          <source media={UPRIGHT} srcSet={frameSrc("p", 0)} />
          <img src={frameSrc("d", 0)} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_0%] [@media(min-aspect-ratio:4/5)]:object-[50%_55%]" />
        </picture>
        <div ref={host} className="absolute inset-0" aria-hidden />
        <div className="absolute inset-0 bg-[linear-gradient(rgb(8_9_10/0.55),transparent_24%,transparent_52%,rgb(8_9_10/0.82))]" />

        {[0, 1, 2].map((n) => (
          <div
            key={n}
            ref={(el) => {
              lines.current[n] = el;
            }}
            style={{ opacity: 0, visibility: "hidden" }}
            className="absolute inset-x-0 bottom-0 mx-auto max-w-[80rem] px-6 pb-[max(3.5rem,env(safe-area-inset-bottom))] text-center sm:px-10 lg:pb-16"
          >
            <p className="whitespace-pre-line text-[clamp(2rem,5vw,3.75rem)] font-extralight leading-[1.25] tracking-[-0.02em] [text-shadow:0_2px_30px_rgb(0_0_0/0.8)] [word-break:keep-all]">{c.walk[n]}</p>
            {n === 2 && (
              <ButtonLink href={href} variant="primary" size="lg" className="mt-7 min-w-44">
                {c.board}
              </ButtonLink>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

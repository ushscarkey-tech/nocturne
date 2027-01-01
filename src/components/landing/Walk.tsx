"use client";

import { useEffect, useRef } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePrefersReducedMotion } from "@/lib/hooks";
import type { LandingCopy } from "./copy";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** Photographs along the way, from the platform to the window. */
const FRAMES = 36;
/** Screens that get the upright photographs. */
export const UPRIGHT = "(max-aspect-ratio: 4/5)";
export const frameSrc = (kind: "d" | "p", i: number) => `${BASE}/landing/walk/${kind}_${String(i).padStart(2, "0")}.webp`;

/** Where each line stands along the way: in, full, out. */
const LINES: [number, number, number, number][] = [
  [0.0, 0.07, 0.24, 0.33],
  [0.42, 0.5, 0.62, 0.7],
  [0.86, 0.94, 2, 3],
];

/**
 * The turn of the story: scrolling walks you along the wet platform, through
 * the door and to the seat. A run of path-traced frames, two at a time
 * blended by how far between them you are.
 */
export function Walk({ c, href }: { c: LandingCopy; href: string }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lines = useRef<(HTMLElement | null)[]>([]);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const g = cv?.getContext("2d");
    if (!el || !cv || !g || reduced) return;
    const phone = window.matchMedia(UPRIGHT);
    let kind: "d" | "p" = phone.matches ? "p" : "d";
    let frames: (HTMLImageElement | null)[] = [];
    let at = -1;
    let raf = 0;
    let live = true;

    const target = () => {
      const r = el.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
    };
    // The nearest frame that has arrived, looking back first.
    const have = (i: number) => {
      for (let d = 0; d < FRAMES; d++) {
        if (frames[i - d]) return i - d;
        if (frames[i + d]) return i + d;
      }
      return -1;
    };
    const paint = (img: HTMLImageElement, alpha: number) => {
      const k = Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight);
      const w = img.naturalWidth * k;
      const h = img.naturalHeight * k;
      g.globalAlpha = alpha;
      g.drawImage(img, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    };
    const draw = () => {
      const x = at * (FRAMES - 1);
      const a = have(Math.floor(x));
      if (a >= 0) {
        paint(frames[a]!, 1);
        const b = frames[Math.min(FRAMES - 1, a + 1)];
        if (b && a === Math.floor(x)) paint(b, x - a);
      }
      LINES.forEach(([i0, i1, o0, o1], n) => {
        const line = lines.current[n];
        if (!line) return;
        const o = Math.min(1, Math.max(0, (at - i0) / (i1 - i0))) * (1 - Math.min(1, Math.max(0, (at - o0) / (o1 - o0))));
        line.style.opacity = String(o);
        line.style.visibility = o < 0.01 ? "hidden" : "visible";
      });
    };
    const step = () => {
      // Comes to rest on a whole photograph, never between two.
      const to = Math.round(target() * (FRAMES - 1)) / (FRAMES - 1);
      at = at < 0 || Math.abs(to - at) < 0.0004 ? to : at + (to - at) * 0.16;
      draw();
      raf = at === to ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(step);
    };
    const fit = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.round(cv.clientWidth * dpr);
      const h = Math.round(cv.clientHeight * dpr);
      if (w === cv.width && h === cv.height) return;
      cv.width = w;
      cv.height = h;
      // At once: a phone's address bar resizes the page mid-scroll, and a blank canvas would flash.
      if (at >= 0) draw();
      wake();
    };
    // Every eighth frame first, then the ones between, so the whole way is there early.
    const load = async () => {
      const mine = kind;
      frames = new Array(FRAMES).fill(null);
      const order: number[] = [];
      for (const s of [8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += s) if (!order.includes(i)) order.push(i);
      order.splice(1, 0, FRAMES - 1);
      const into = frames;
      const next = async (): Promise<void> => {
        const i = order.shift();
        if (i === undefined || !live || mine !== kind) return;
        const img = new Image();
        img.src = frameSrc(mine, i);
        try {
          await img.decode();
          into[i] = img;
          wake();
        } catch {
          /* a missing frame: its neighbours stand in */
        }
        return next();
      };
      await Promise.all([next(), next(), next(), next()]);
    };
    const turn = () => {
      kind = phone.matches ? "p" : "d";
      void load();
    };
    fit();
    // A megabyte of photographs: fetched once the reader is on the way here.
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      void load();
    }, { rootMargin: "300% 0px" });
    near.observe(el);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", fit);
    phone.addEventListener("change", turn);
    return () => {
      live = false;
      near.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", fit);
      phone.removeEventListener("change", turn);
    };
  }, [reduced]);

  return (
    <section ref={root} className={reduced ? "relative h-dvh" : "relative h-[420vh]"}>
      <div className="sticky top-0 h-dvh overflow-hidden bg-night-950">
        <picture>
          <source media={UPRIGHT} srcSet={frameSrc("p", 0)} />
          <img src={frameSrc("d", 0)} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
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

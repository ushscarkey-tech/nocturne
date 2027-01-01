"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { sfx } from "@/audio/sfx";
import { frameSrc, FRAMES, Stage } from "@/components/landing/stage";
import { PORTRAIT_BELOW } from "@/components/window/plates";
import { useI18n } from "@/i18n";
import { usePrefersReducedMotion } from "@/lib/hooks";

/** Where you stand: back along the platform, and by the window. */
const BACK = 0;
const SEAT = FRAMES - 1;
/** As far as you have strolled by the time the ticket is torn, and how long that takes if nobody tears it. */
const STROLL = 3.4;
const STROLLING = 11000;
/** From the platform to the seat, in one go. */
const IN = 6400;
/** The last picture is the seat itself: only the glass and the curtains come alive under it. */
const OUT = 520;
const SKIP = 420;
/** Without the means to draw the way between them: three photographs, one into the next. */
const STILLS = [BACK, 11, SEAT];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
/** An even walk that gathers pace over the first part `a` and settles over the last part `b`. */
function glide(u: number, a = 0.3, b = 0.5) {
  const ramp = (x: number) => x ** 3 - x ** 4 / 2;
  const whole = 1 - a / 2 - b / 2;
  if (u <= a) return (a * ramp(u / a)) / whole;
  if (u < 1 - b) return (u - a / 2) / whole;
  return 1 - (b * ramp((1 - u) / b)) / whole;
}

const kindOf = (el: HTMLElement): "d" | "p" => (el.clientWidth / el.clientHeight < PORTRAIT_BELOW ? "p" : "d");

export interface PlatformHandle {
  /** Through the door and to the seat; `seated` once the view is the seat's own. */
  board(seated: () => void): void;
}

/**
 * The platform before the first departure of the night, with the train
 * standing at it. Once a ticket is on its way (`near`) you begin to stroll;
 * tearing it, the same walk gathers pace, through the door and to the seat,
 * and ends on the very picture that lies underneath. A tap cuts it short.
 */
export function Platform({ ref, near, children }: { ref: Ref<PlatformHandle>; near: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const reduced = usePrefersReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const [plain, setPlain] = useState(false);
  const [still, setStill] = useState(0);
  const [boarding, setBoarding] = useState(false);
  const walk = useRef<{ up: () => void; board: (seated: () => void) => void; skip: () => void } | null>(null);

  useImperativeHandle(ref, () => ({
    board(seated) {
      setBoarding(true);
      if (walk.current) walk.current.board(seated);
      else seated();
    },
  }));

  useEffect(() => {
    const el = root.current;
    const box = host.current;
    if (!el || !box) return;
    let stage: Stage | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let kind = kindOf(el);
    let raf = 0;
    let x = BACK;
    let shown = false;
    /** A walk under way: from, to, how long, how fast it began, how long it has been going. */
    let go: { from: number; to: number; len: number; v: number; t: number; a: number; b: number } | null = null;
    let speed = 0;
    let last = 0;
    let want = false;
    let seated: (() => void) | null = null;
    let inside = false;
    let fade = { len: OUT, t0: 0 };
    let shut = false;
    let limit: ReturnType<typeof setTimeout> | undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const ready = (to: number) => !!stage?.fetched(Math.floor(x), to);
    const finish = () => {
      clearTimeout(limit);
      cancelAnimationFrame(raf);
      raf = 0;
      el.style.opacity = "0";
      const f = seated;
      seated = null;
      f?.();
    };
    const step = (now: number) => {
      raf = 0;
      let moving = false;
      if (go) {
        // A stutter is walked off, not jumped over, and nobody walks into a picture that isn't there yet.
        const dt = last ? Math.min(110, now - last) : 0;
        last = now;
        const g = go;
        const way = (t: number) => {
          const u = clamp(t / g.len);
          return g.from + (g.to - g.from) * glide(u, g.a, g.b) + g.v * g.len * u * (1 - u) ** 3;
        };
        const at = way(g.t + dt);
        if (stage?.has(Math.ceil(at)) && stage.has(Math.floor(at))) {
          g.t += dt;
          if (dt) speed = (at - x) / dt;
          x = at;
        }
        const u = clamp(g.t / g.len);
        moving = u < 1;
        if (inside) {
          // The shade of the compartment comes over you on the way in.
          if (veil.current) veil.current.style.opacity = String(smooth((u - 0.35) / 0.5));
          if (!shut && u > 0.74) {
            shut = true;
            sfx.play("doorLock", { volume: 0.7 });
          }
          if (!fade.t0 && u >= 0.95) fade = { len: OUT, t0: now };
        }
        if (!moving) {
          go = null;
          speed = last = 0;
        }
      }
      const more = stage?.draw(x / SEAT) ?? false;
      if (canvas && !shown && stage?.has(Math.floor(x)) && stage.has(Math.ceil(x))) {
        shown = true;
        canvas.style.opacity = "1";
      }
      if (want && ready(Math.ceil(STROLL))) {
        want = false;
        go = { from: x, to: STROLL, len: STROLLING, v: 0, t: 0, a: 0.18, b: 0.7 };
        moving = true;
      }
      if (fade.t0) {
        const o = 1 - smooth((now - fade.t0) / fade.len);
        el.style.opacity = String(o);
        if (o <= 0) return finish();
        moving = true;
      }
      if (moving || more) raf = requestAnimationFrame(step);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(step);
    };
    const fit = () => {
      if (!stage) return;
      const k = Math.min(2, window.devicePixelRatio || 1, 2340 / Math.max(el.clientWidth, el.clientHeight));
      stage.resize(Math.round(el.clientWidth * k), Math.round(el.clientHeight * k));
      stage.draw(x / SEAT);
      wake();
    };
    const open = () => {
      kind = kindOf(el);
      canvas = document.createElement("canvas");
      canvas.className = "absolute inset-0 h-full w-full transition-opacity duration-500";
      canvas.style.opacity = "0";
      shown = false;
      box.replaceChildren(canvas);
      stage = Stage.open(canvas, kind, wake);
      if (!stage) setPlain(true);
      // The way only leads on: unpack what comes next before what is behind.
      else stage.lead = 2;
      fit();
    };
    const dissolve = (len: number) => {
      if (!fade.t0) fade = { len, t0: performance.now() };
      wake();
    };

    walk.current = {
      up() {
        if (reduced || x > BACK || go || seated || !stage) return;
        want = true;
        wake();
      },
      board(done) {
        seated = done;
        want = false;
        inside = true;
        // In a tab put away nothing moves, but the train doesn't wait for it.
        limit = setTimeout(finish, IN + 6000);
        if (reduced) return dissolve(500);
        sfx.play("doors", { volume: 0.7 });
        if (stage && shown && ready(SEAT)) {
          go = { from: x, to: SEAT, len: IN, v: speed, t: 0, a: 0.28, b: 0.46 };
          return wake();
        }
        if (stage) return dissolve(900);
        setStill(1);
        timers.push(setTimeout(() => setStill(2), 800), setTimeout(() => dissolve(900), 1900));
      },
      skip() {
        if (seated) dissolve(SKIP);
      },
    };

    const key = (e: KeyboardEvent) => {
      if (seated && ["Escape", "Enter", " "].includes(e.key)) walk.current?.skip();
    };
    // A turned phone needs the other photographs.
    const ro = new ResizeObserver(() => {
      if (!stage || kindOf(el) === kind) return fit();
      if (inside) return;
      stage.close();
      open();
    });
    if (!reduced) open();
    ro.observe(el);
    window.addEventListener("keydown", key);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(limit);
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", key);
      walk.current = null;
      stage?.close();
      if (stage) canvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      box.replaceChildren();
    };
  }, [reduced]);

  useEffect(() => {
    if (near) walk.current?.up();
  }, [near]);

  return (
    <div ref={root} className="absolute inset-0 z-10 overflow-hidden bg-night-950">
      {STILLS.map((n, i) =>
        n === BACK || plain ? (
          <picture key={n}>
            <source media="(max-aspect-ratio: 4/5)" srcSet={frameSrc("p", n)} />
            <img src={frameSrc("d", n)} alt="" className={`absolute inset-0 h-full w-full object-cover object-[50%_0%] [@media(min-aspect-ratio:4/5)]:object-[50%_55%] ${plain ? "transition-opacity duration-1000" : ""}`} style={plain ? { opacity: i <= still ? 1 : 0 } : undefined} />
          </picture>
        ) : null,
      )}
      <div ref={host} className="absolute inset-0" aria-hidden />
      {/* the same shade the seat has */}
      <div ref={veil} className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(6_6_7/0.62),transparent_17%,transparent_58%,rgb(6_6_7/0.8))] opacity-0" aria-hidden />
      <div className={`pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(6_6_7/0.5),transparent_30%,transparent_52%,rgb(6_6_7/0.78))] transition-opacity duration-[2400ms] ${boarding ? "opacity-0" : ""}`} aria-hidden />
      {/* the lamps of the canopy, turned down behind the lettering */}
      <div className={`pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(6_6_7/0.62)_26%,rgb(6_6_7/0.42)_38%,transparent_50%)] transition-opacity duration-[1600ms] lg:bg-[radial-gradient(44%_78%_at_8%_100%,rgb(6_6_7/0.86)_30%,transparent)] ${boarding ? "opacity-0" : ""}`} aria-hidden />
      {children}
      {boarding && <button type="button" aria-label={t("onboarding.skip")} onClick={() => walk.current?.skip()} className="absolute inset-0 z-30 cursor-default" />}
    </div>
  );
}

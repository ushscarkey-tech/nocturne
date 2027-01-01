"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { sfx } from "@/audio/sfx";
import { frameSrc, Stage } from "@/components/landing/stage";
import { PLATES, PORTRAIT_BELOW } from "@/components/window/plates";
import { useI18n } from "@/i18n";
import { usePrefersReducedMotion } from "@/lib/hooks";

/** Where you stand: back along the platform, in front of the open door, by the window. */
const BACK = 0;
const DOOR = 15;
const SEAT = 35;
/** Milliseconds: up to the door, from the door to the seat, and the dissolve into it. */
const UP = 2800;
const IN = 3100;
const OUT = 760;
const SKIP = 420;

/** Where the glass is in the last photograph, as parts of it: left, top, right, bottom. */
const LAST = {
  d: { w: 1281, h: 720, glass: [0.2685, 0.2958, 0.7315, 0.6986] },
  p: { w: 640, h: 1281, glass: [0.2703, 0.3607, 0.7313, 0.6401] },
} as const;
/** Without the means to draw the way between them: three photographs, one into the next. */
const STILLS = [BACK, DOOR, 30];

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

/** How the last photograph is stretched and moved for its glass to lie on the glass of the seat. */
function onto(kind: "d" | "p", W: number, H: number) {
  const { w, h, glass } = LAST[kind];
  const k = Math.max(W / w, H / h);
  const [x, y] = [(W - w * k) / 2 + glass[0] * w * k, (H - h * k) / 2 + glass[1] * h * k];
  const seat = PLATES[kind];
  const s = Math.max(W / seat.w, H / seat.h);
  const sx = ((seat.glass[2] - seat.glass[0]) * s) / ((glass[2] - glass[0]) * w * k);
  const sy = ((seat.glass[3] - seat.glass[1]) * s) / ((glass[3] - glass[1]) * h * k);
  return { sx, sy, x: (W - seat.w * s) / 2 + seat.glass[0] * s - x * sx, y: (H - seat.h * s) * seat.anchor + seat.glass[1] * s - y * sy };
}

export interface PlatformHandle {
  /** Through the door and to the seat; `seated` once the view is the seat's own. */
  board(seated: () => void): void;
}

/**
 * The platform before the first departure of the night, with the train
 * standing at it. With a ticket in hand (`near`) you walk up to the door;
 * boarding goes on through it, and dissolves into the seat underneath with
 * the glass in the same place. A tap cuts that short.
 */
export function Platform({ ref, near, children }: { ref: Ref<PlatformHandle>; near: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const reduced = usePrefersReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const [first] = useState(near ? DOOR : BACK);
  const [plain, setPlain] = useState(false);
  const [still, setStill] = useState(near ? 1 : 0);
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
    let x = first;
    let shown = false;
    /** A walk under way: from, to, how long, how fast it began, when. */
    let go: { from: number; to: number; len: number; v: number; t0: number } | null = null;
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
    const place = (z: number) => {
      if (!canvas || !veil.current) return;
      const m = onto(kind, el.clientWidth, el.clientHeight);
      // Growing evenly, about the one point that stays where it is.
      const [sx, sy] = [m.sx ** z, m.sy ** z];
      const part = (s: number, whole: number) => (Math.abs(whole - 1) < 1e-3 ? z : (s - 1) / (whole - 1));
      canvas.style.transform = z ? `matrix(${sx},0,0,${sy},${m.x * part(sx, m.sx)},${m.y * part(sy, m.sy)})` : "";
      veil.current.style.opacity = String(0.2 * z);
    };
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
        if (!go.t0) go.t0 = last = now;
        const u = clamp((now - go.t0) / go.len);
        const at = go.from + (go.to - go.from) * glide(u) + go.v * go.len * u * (1 - u) ** 3;
        if (now > last) speed = (at - x) / (now - last);
        last = now;
        x = at;
        moving = u < 1;
        if (inside) {
          place(smooth((u - 0.4) / 0.6));
          if (!shut && u > 0.72) {
            shut = true;
            sfx.play("doorLock", { volume: 0.7 });
          }
          if (!fade.t0 && u >= 1 - OUT / go.len) fade = { len: OUT, t0: now };
        }
        if (!moving) {
          go = null;
          speed = 0;
        }
      }
      const more = stage?.draw(x / SEAT) ?? false;
      if (canvas && !shown && stage?.has(Math.floor(x)) && stage.has(Math.ceil(x))) {
        shown = true;
        canvas.style.opacity = "1";
      }
      if (want && ready(DOOR)) {
        want = false;
        go = { from: x, to: DOOR, len: UP, v: 0, t0: 0 };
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
      const k = Math.min(1.5, window.devicePixelRatio || 1, 1680 / Math.max(el.clientWidth, el.clientHeight));
      stage.resize(Math.round(el.clientWidth * k), Math.round(el.clientHeight * k));
      stage.draw(x / SEAT);
      wake();
    };
    const open = () => {
      kind = kindOf(el);
      canvas = document.createElement("canvas");
      canvas.className = "absolute inset-0 h-full w-full origin-top-left transition-opacity duration-500";
      canvas.style.opacity = "0";
      shown = false;
      box.replaceChildren(canvas);
      stage = Stage.open(canvas, kind, wake);
      if (!stage) setPlain(true);
      // The way only leads on: unpack what comes next before what is behind.
      else stage.lead = 4;
      fit();
    };
    const dissolve = (len: number) => {
      if (!fade.t0) fade = { len, t0: performance.now() };
      wake();
    };

    walk.current = {
      up() {
        if (reduced || x >= DOOR || seated) return;
        if (!stage) return setStill(1);
        want = true;
        wake();
      },
      board(done) {
        seated = done;
        want = false;
        inside = true;
        // In a tab put away nothing moves, but the train doesn't wait for it.
        limit = setTimeout(finish, IN + UP + 2500);
        if (reduced) return dissolve(500);
        sfx.play("doors", { volume: 0.7 });
        if (stage && shown && ready(SEAT)) {
          go = { from: x, to: SEAT, len: IN + (UP * Math.max(0, DOOR - x)) / DOOR, v: speed, t0: 0 };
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
  }, [first, reduced]);

  useEffect(() => {
    if (near) walk.current?.up();
  }, [near]);

  return (
    <div ref={root} className="absolute inset-0 z-10 overflow-hidden bg-night-950">
      {STILLS.map((n, i) =>
        n === first || plain ? (
          <picture key={n}>
            <source media="(max-aspect-ratio: 4/5)" srcSet={frameSrc("p", n)} />
            <img src={frameSrc("d", n)} alt="" className={`absolute inset-0 h-full w-full object-cover ${plain ? "transition-opacity duration-1000" : ""}`} style={plain ? { opacity: i <= still ? 1 : 0 } : undefined} />
          </picture>
        ) : null,
      )}
      <div ref={host} className="absolute inset-0" aria-hidden />
      <div ref={veil} className="pointer-events-none absolute inset-0 bg-black opacity-0" aria-hidden />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(6_6_7/0.55),transparent_30%,transparent_52%,rgb(6_6_7/0.82))]" aria-hidden />
      {/* the lamps of the canopy, turned down behind the lettering on upright screens */}
      <div className={`pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(6_6_7/0.86)_24%,rgb(6_6_7/0.6)_36%,transparent_50%)] transition-opacity duration-1000 lg:hidden ${boarding ? "opacity-0" : ""}`} aria-hidden />
      {children}
      {boarding && <button type="button" aria-label={t("onboarding.skip")} onClick={() => walk.current?.skip()} className="absolute inset-0 z-30 cursor-default" />}
    </div>
  );
}

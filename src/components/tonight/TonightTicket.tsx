"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Line, StudySession, Task } from "@/core/types";
import { sfx } from "@/audio/sfx";
import { haptic } from "@/lib/haptics";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { lineColor } from "@/lib/lines";
import { tearLine } from "./edge";

/** Paper either side of the tear line, for the torn fibres to run into. */
const B = 4;
/** How far a finger has to pull to tear it through. */
const PULL = 92;
/** How long the tear takes by itself, after a tap. */
const RIP = 460;

type Hold = { x: number; y: number; moved: boolean; lx: number; ly: number; lt: number; vx: number; vy: number };

/**
 * Tonight's ticket, lying on the table under the window. The body opens the
 * route; the stub is the way on board. Pull it and it tears along the holes
 * from the top down; a tap tears it too.
 */
export function TonightTicket({
  from,
  to,
  departs,
  arrives,
  stations,
  tasks,
  lines,
  action,
  onOpen,
  onDepart,
  train,
  seat,
  deal = true,
}: {
  from: string;
  to: string;
  departs: string;
  arrives: string;
  stations: StudySession[];
  tasks: Task[];
  lines: Line[];
  action: string;
  onOpen: () => void;
  onDepart: () => void;
  /** The train's number and the seat, where there is room to say them. */
  train?: string;
  seat?: string;
  /** Dealt on to the table as it appears. */
  deal?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const body = useRef<HTMLButtonElement>(null);
  const stub = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState({ w: 0, s: 0, h: 0 });
  const [gone, setGone] = useState(false);
  const tear = useRef({ p: 0, off: false, raf: 0, notch: 0, dragged: false });
  const hold = useRef<Hold | null>(null);

  useLayoutEffect(() => {
    const a = body.current;
    const b = stub.current;
    if (!a || !b) return;
    const fit = () => setSize({ w: a.offsetWidth, s: b.offsetWidth, h: a.offsetHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(a);
    const t = tear.current;
    return () => {
      ro.disconnect();
      cancelAnimationFrame(t.raf);
    };
  }, []);

  /** The stub with the tear `p` of the way down: open above it, still held below. */
  function open(p: number) {
    const el = stub.current;
    const t = tear.current;
    t.p = p;
    if (!el) return;
    el.style.transformOrigin = `${B}px ${p * 100}%`;
    el.style.transform = p ? `perspective(700px) rotate(${11 * p ** 1.15}deg) rotateY(${-16 * p}deg)` : "";
    el.style.setProperty("--torn", String(Math.min(1, p * 5)));
    body.current?.style.setProperty("--torn", String(Math.min(1, p * 5)));
    const notch = Math.floor(p * 7);
    if (notch > t.notch) {
      haptic("tick");
      if (notch === 1 || notch === 4) sfx.play("paper", { volume: 0.9 });
    }
    t.notch = notch;
  }

  /** Torn through: it leaves the hand, and the ticket gives a little. */
  function letGo(x: number, y: number, vx: number, vy: number) {
    const el = stub.current;
    const t = tear.current;
    setGone(true);
    onDepart();
    let last = 0;
    let turn = 0;
    const spin = 50 + vx * 0.06;
    const fall = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      vy += 1900 * dt;
      x += vx * dt;
      y += vy * dt;
      turn += dt;
      if (!el || turn > 1.1) {
        if (el) el.style.visibility = "hidden";
        return;
      }
      el.style.transform = `translate3d(${x}px,${y}px,0) perspective(700px) rotate(${11 + spin * turn}deg) rotateY(${-16 - 95 * turn}deg) rotateX(${60 * turn}deg)`;
      t.raf = requestAnimationFrame(fall);
    };
    t.raf = requestAnimationFrame(fall);
  }

  function through() {
    const t = tear.current;
    if (t.off) return;
    t.off = true;
    haptic("door");
    body.current?.animate([{ transform: "none" }, { transform: "translate3d(-4px,1px,0) rotate(-0.5deg)", offset: 0.25 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
  }

  /** The rest of the way by itself, or back to where it was. */
  function run(to: 0 | 1) {
    const t = tear.current;
    cancelAnimationFrame(t.raf);
    const from = t.p;
    const len = to ? Math.max(140, RIP * (1 - from)) : 260;
    let t0 = 0;
    const step = (now: number) => {
      t0 ||= now;
      const u = Math.min(1, (now - t0) / len);
      // Paper gives in starts: slow to begin, then it goes.
      const e = to ? u * u * (2.2 - 1.2 * u) : 1 - (1 - u) ** 3;
      open(from + (to - from) * e);
      if (u < 1) t.raf = requestAnimationFrame(step);
      else if (to) {
        through();
        letGo(0, 0, 70, -130);
      }
    };
    t.raf = requestAnimationFrame(step);
  }

  function press() {
    const t = tear.current;
    if (t.dragged) {
      t.dragged = false;
      return;
    }
    if (t.off || gone) return;
    if (reduced) {
      t.off = true;
      setGone(true);
      haptic("door");
      sfx.play("paper", { volume: 0.9 });
      onDepart();
      return;
    }
    if (t.p < 1) run(1);
  }

  function down(e: React.PointerEvent<HTMLButtonElement>) {
    const t = tear.current;
    t.dragged = false;
    if (t.off || reduced || e.button !== 0) return;
    cancelAnimationFrame(t.raf);
    e.currentTarget.setPointerCapture(e.pointerId);
    hold.current = { x: e.clientX - t.p * PULL, y: e.clientY, moved: false, lx: e.clientX, ly: e.clientY, lt: e.timeStamp, vx: 0, vy: 0 };
  }

  function move(e: React.PointerEvent<HTMLButtonElement>) {
    const h = hold.current;
    const el = stub.current;
    if (!h || !el) return;
    const dx = e.clientX - h.x;
    const dy = e.clientY - h.y;
    if (!h.moved && Math.hypot(dx, dy) < 6) return;
    h.moved = true;
    const dt = Math.max(1, e.timeStamp - h.lt) / 1000;
    h.vx += ((e.clientX - h.lx) / dt - h.vx) * 0.35;
    h.vy += ((e.clientY - h.ly) / dt - h.vy) * 0.35;
    h.lx = e.clientX;
    h.ly = e.clientY;
    h.lt = e.timeStamp;
    const t = tear.current;
    if (!t.off) {
      // Away from the ticket, or straight down or up along it.
      const pull = Math.max(0, dx) + Math.abs(dy) * 0.6;
      open(Math.min(1, pull / PULL));
      if (t.p < 1) return;
      through();
      h.x = e.clientX;
      h.y = e.clientY;
      return;
    }
    el.style.transform = `translate3d(${dx}px,${dy}px,0) perspective(700px) rotate(11deg) rotateY(-16deg)`;
  }

  function up(e: React.PointerEvent<HTMLButtonElement>) {
    const h = hold.current;
    const t = tear.current;
    hold.current = null;
    if (!h) return;
    // A tap is left to the click that follows it, as from a keyboard.
    if (!h.moved) {
      if (e.type === "pointercancel" && t.p) run(0);
      return;
    }
    t.dragged = e.type !== "pointercancel";
    const cap = (v: number, m: number) => Math.min(m, Math.max(-m, v));
    if (t.off) letGo(e.clientX - h.x, e.clientY - h.y, cap(h.vx, 700), cap(h.vy, 900));
    else run(t.p > 0.45 && e.type !== "pointercancel" ? 1 : 0);
  }

  const total = stations.reduce((a, s) => a + Math.max(1, s.plannedMinutes), 0);
  const lineOf = (s: StudySession) => lineColor(lines, tasks.find((x) => x.id === s.taskId)?.lineId ?? null) ?? "#6d6254";

  return (
    <div className={`relative flex text-ink drop-shadow-[0_22px_22px_rgba(0,0,0,0.7)] ${deal ? "animate-[deal_700ms_var(--ease-glide)_260ms_both]" : ""}`}>
      <button
        ref={body}
        type="button"
        onClick={onOpen}
        className="stock relative z-10 min-w-0 flex-1 rounded-l-[3px] py-4 pl-5 pr-6 text-left max-[359px]:pl-3.5 max-[359px]:pr-[1.125rem]"
        style={{ marginRight: -2 * B, clipPath: size.h ? `path("M0,0L${tearLine(size.w - B, size.h, 0)}L0,${size.h}Z")` : undefined }}
        aria-label={`${from} ${departs} → ${to} ${arrives}`}
      >
        {train && (
          <span className="figure mb-3 flex justify-between gap-3 border-b border-ink/25 pb-2.5 text-[0.9375rem] leading-none text-ink/75 max-[359px]:text-[0.875rem]">
            <span className="whitespace-nowrap">{train}</span>
            <span className="whitespace-nowrap">{seat}</span>
          </span>
        )}
        <span className="flex items-baseline justify-between gap-3">
          <span className="figure text-[clamp(1.75rem,8vw,2.25rem)] leading-none tracking-[-0.02em]">{departs}</span>
          <span className="figure text-[clamp(1.75rem,8vw,2.25rem)] leading-none tracking-[-0.02em]">{arrives}</span>
        </span>
        {/* the legs, each in its goal's colour, as long as it takes */}
        <span className="mt-3.5 flex h-[3px] origin-left animate-[rule-in_1100ms_var(--ease-glide)_650ms_both] gap-[3px]" aria-hidden>
          {stations.map((s) => (
            <span key={s.id} style={{ width: `${(Math.max(1, s.plannedMinutes) / total) * 100}%`, background: `color-mix(in oklab, ${lineOf(s)} 78%, #1d1a16)`, opacity: s.status === "done" || s.status === "partial" ? 0.3 : 1 }} />
          ))}
        </span>
        <span className="mt-3 flex justify-between gap-3 text-[0.9375rem] leading-none text-ink/75 max-[359px]:gap-2 max-[359px]:text-[0.875rem]">
          <span className="truncate">{from}</span>
          <span className="truncate text-right">{to}</span>
        </span>
        <Fibre x={size.w - B} h={size.h} bite={0} />
      </button>
      <button
        ref={stub}
        type="button"
        data-depart
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={press}
        className={`stock group relative grid w-[6.5rem] shrink-0 cursor-grab max-[359px]:w-[5rem] touch-none select-none place-items-center rounded-r-[3px] text-[1.1875rem] font-medium max-[359px]:text-[1.0625rem] will-change-transform active:cursor-grabbing ${gone ? "pointer-events-none" : ""} ${gone && reduced ? "opacity-0 transition-opacity duration-300" : ""}`}
        style={{ paddingLeft: B, clipPath: size.h ? `path("M${tearLine(B, size.h, 1)}L${size.s},${size.h}L${size.s},0Z")` : undefined }}
      >
        {/* the lifted side falls into shade */}
        <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,rgb(40_26_10/0.34),transparent_58%)]" style={{ opacity: "var(--torn,0)" }} aria-hidden />
        <Fibre x={B} h={size.h} bite={1} />
        <span className="transition-transform duration-300 group-hover:translate-x-0.5">{action}</span>
      </button>
    </div>
  );
}

/** The pale inside of the paper, bare along the tear. */
function Fibre({ x, h, bite }: { x: number; h: number; bite: 0 | 1 }) {
  if (!h) return null;
  return (
    <svg className="pointer-events-none absolute left-0 top-0 h-full w-full overflow-visible" style={{ opacity: "var(--torn,0)" }} aria-hidden>
      <path d={`M${tearLine(x, h, bite)}`} fill="none" stroke="#fffdf6" strokeWidth={2.6} strokeLinejoin="round" />
    </svg>
  );
}

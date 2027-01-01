"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { pane, type Weather } from "./engine";
import { setWidth, type Writing } from "./glass";
import { PLATES, PORTRAIT_BELOW } from "./plates";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const WET: Weather = { rain: 1, moon: 0, tunnel: 0 };

/**
 * The seat by the window. A path-traced photograph of the compartment with
 * the glass cut out of it, and the live pane behind the hole. Children are
 * laid over it; `--gx --gy --gw --gh` give them the glass in pixels.
 */
export function TrainWindow({
  words,
  weather = WET,
  draw = true,
  framed = false,
  dim = 0,
  className = "",
  children,
  label,
}: {
  words?: Writing;
  weather?: Weather;
  /** Whether a finger can draw on the mist. */
  draw?: boolean;
  /** In a box rather than filling the screen: always the photograph lying down. */
  framed?: boolean;
  /** Cabin lights down, 0 to 1. */
  dim?: number;
  className?: string;
  children?: ReactNode;
  /** What the glass says, for screen readers. */
  label?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const el = root.current;
    const h = host.current;
    if (!el || !h) return;
    const detach = pane.attach(h, reduced);
    const fit = () => {
      const { width: W, height: H } = el.getBoundingClientRect();
      if (!W || !H) return;
      const p = !framed && W / H < PORTRAIT_BELOW ? PLATES.p : PLATES.d;
      const k = Math.max(W / p.w, H / p.h);
      const ox = (W - p.w * k) / 2;
      const oy = (H - p.h * k) * p.anchor;
      const r = { x: ox + p.glass[0] * k, y: oy + p.glass[1] * k, w: (p.glass[2] - p.glass[0]) * k, h: (p.glass[3] - p.glass[1]) * k };
      el.style.setProperty("--gx", `${r.x}px`);
      el.style.setProperty("--gy", `${r.y}px`);
      el.style.setProperty("--gw", `${r.w}px`);
      el.style.setProperty("--gh", `${r.h}px`);
      pane.resize(r.w, r.h);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const id = requestAnimationFrame(() => setFailed(pane.failed));
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
      detach();
    };
  }, [reduced, framed]);

  // The pane is clear until you touch it: then your breath mists it, and a
  // finger can draw. It dries by itself.
  const dry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [misted, setMisted] = useState(false);
  useEffect(() => {
    pane.setBreath(1);
    pane.setFog(0);
    return () => {
      if (dry.current) clearTimeout(dry.current);
    };
  }, []);
  const breathe = () => {
    setMisted(true);
    pane.setFog(0.8);
    if (dry.current) clearTimeout(dry.current);
    dry.current = setTimeout(() => {
      pane.setFog(0);
      setMisted(false);
    }, 9000);
  };
  useEffect(() => pane.setWeather(weather), [weather]);

  const at = useRef<{ x: number; y: number } | null>(null);
  const spot = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  return (
    <div ref={root} className={`isolate overflow-hidden bg-[#0b0705] ${className}`}>
      <div
        ref={host}
        className={`absolute left-[var(--gx)] top-[var(--gy)] -z-20 h-[var(--gh)] w-[var(--gw)] ${failed ? "bg-[linear-gradient(#111a2e,#2b2320)]" : ""}`}
      />
      <picture>
        {!framed && <source media="(max-aspect-ratio: 4/5)" srcSet={`${BASE}/scene/seat_p.webp`} />}
        <img
          src={`${BASE}/scene/seat_d.webp`}
          alt=""
          fetchPriority="high"
          className={`pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover transition-[filter] duration-[2500ms] ${framed ? "object-[50%_55%]" : "object-[50%_0%] [@media(min-aspect-ratio:4/5)]:object-[50%_55%]"}`}
          style={{ filter: `brightness(${0.8 * (1 - dim)}) saturate(0.82)` }}
        />
      </picture>
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgb(6_6_7/0.62),transparent_17%,transparent_58%,rgb(6_6_7/0.8))]" />
      {/* The glass itself: what is written on it, and room for a fingertip. */}
      <div
        className="absolute left-[var(--gx)] top-[var(--gy)] h-[var(--gh)] w-[var(--gw)] rounded-[calc(var(--gw)*0.13)]"
        style={{ touchAction: draw ? "none" : undefined } as CSSProperties}
        role={label ? "img" : undefined}
        aria-label={label}
        onPointerDown={(e) => {
          if (!draw) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          breathe();
          at.current = spot(e);
          pane.touch(at.current.x, at.current.y, at.current.x, at.current.y);
        }}
        onPointerMove={(e) => {
          if (!at.current) return;
          const p = spot(e);
          pane.touch(at.current.x, at.current.y, p.x, p.y);
          at.current = p;
        }}
        onPointerUp={() => (at.current = null)}
        onPointerCancel={() => (at.current = null)}
      >
        {words?.big && (
          <div key={words.small} className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-[6%] pb-[4%] bg-[radial-gradient(60%_34%_at_50%_48%,rgb(6_8_10/0.5),transparent)] text-center text-[#fbf3e2] transition-opacity duration-1000 [text-shadow:0_0_calc(var(--gw)*0.05)_rgb(0_0_0/0.75)] ${misted ? "opacity-35" : ""}`} aria-hidden>
            <p
              className="animate-[lit_1400ms_var(--ease-glide)_200ms_both] whitespace-nowrap font-sign font-extralight leading-none tabular-nums"
              style={{ fontSize: `min(calc(var(--gw) * ${(0.86 / Math.max(1, setWidth(words.big))).toFixed(3)}), calc(var(--gh) * 0.3), calc(var(--gw) * 0.4))` }}
            >
              {words.big}
            </p>
            {words.small && (
              <p className="mt-[calc(var(--gh)*0.035)] line-clamp-2 max-w-full animate-[fade_1400ms_ease-out_700ms_both] text-[clamp(1rem,calc(var(--gh)*0.034),1.375rem)] font-light leading-snug text-[#fbf3e2]/85">{words.small}</p>
            )}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

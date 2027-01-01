"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocale } from "@/i18n";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { clothWidth, curtains } from "./curtains";
import { pane, type Weather } from "./engine";
import { setWidth, type Writing } from "./glass";
import { PLATES, PORTRAIT_BELOW } from "./plates";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** How thick the breath on the glass is. */
const MIST = 0.86;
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
  smooth = false,
  dim = 0,
  className = "",
  children,
  label,
}: {
  words?: Writing;
  weather?: Weather;
  /** Whether a finger can draw on the mist. "pan": yes, but an up-and-down stroke still scrolls the page. */
  draw?: boolean | "pan";
  /** In a box rather than filling the screen: always the photograph lying down. */
  framed?: boolean;
  /** Drawn at the full rate throughout: for a page to look at, not to study by. */
  smooth?: boolean;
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
  const rail = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  // Without the means to draw them, the photograph with the curtains in it.
  const [cloth, setCloth] = useState(true);

  useLayoutEffect(() => {
    const el = root.current;
    const h = host.current;
    if (!el || !h) return;
    pane.smooth = smooth;
    const detach = pane.attach(h, reduced);
    const unhang = rail.current ? curtains.attach(rail.current) : null;
    pane.onStep = (dt, speed, accel) => curtains.step(dt, speed, accel);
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
      const size = p === PLATES.p ? "p" : "d";
      curtains.fit(W, H, size, ox, oy, k);
      el.style.setProperty("--cl", `${Math.max(0, ox + clothWidth(size, k))}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const id = requestAnimationFrame(() => {
      setFailed(pane.failed);
      setCloth(!!unhang);
    });
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
      unhang?.();
      detach();
    };
  }, [reduced, framed, smooth]);

  // The words are wiped into mist, and a finger can draw in it too. With
  // nothing written the pane is clear until you touch it: then your breath
  // mists it for a while.
  const locale = useLocale();
  const misted = !!words;
  const big = words?.big ?? "";
  const small = words?.small ?? "";
  const dry = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    pane.setBreath(1);
    pane.setFog(misted ? MIST : 0);
    return () => {
      if (dry.current) clearTimeout(dry.current);
    };
  }, [misted]);
  useEffect(() => {
    pane.write({ big, small }, locale);
  }, [big, small, locale]);
  const breathe = () => {
    if (misted) return;
    pane.setFog(MIST);
    if (dry.current) clearTimeout(dry.current);
    dry.current = setTimeout(() => pane.setFog(0), 9000);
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
        {!framed && <source media="(max-aspect-ratio: 4/5)" srcSet={`${BASE}/scene/night/${cloth ? "bare" : "seat"}_p.webp`} />}
        <img
          src={`${BASE}/scene/night/${cloth ? "bare" : "seat"}_d.webp`}
          alt=""
          decoding="sync"
          fetchPriority="high"
          className={`pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover transition-[filter] duration-[2500ms] ${framed ? "object-[50%_55%]" : "object-[50%_0%] [@media(min-aspect-ratio:4/5)]:object-[50%_55%]"}`}
          style={{ filter: `brightness(${0.8 * (1 - dim)}) saturate(0.82)` }}
        />
      </picture>
      <div ref={rail} className="pointer-events-none absolute inset-0 -z-10 transition-[filter] duration-[2500ms]" style={{ filter: `brightness(${0.8 * (1 - dim)}) saturate(0.82)` }} />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgb(6_6_7/0.62),transparent_17%,transparent_58%,rgb(6_6_7/0.8))]" />
      <Cloth side={0} />
      <Cloth side={1} />
      {/* The glass itself: what is written on it, and room for a fingertip. */}
      <div
        className="absolute left-[var(--gx)] top-[var(--gy)] h-[var(--gh)] w-[var(--gw)] rounded-[calc(var(--gw)*0.13)]"
        style={{ touchAction: draw === "pan" ? "pan-y" : draw ? "none" : undefined } as CSSProperties}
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
        {failed && words?.big && (
          <div key={words.small} className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-[6%] pb-[4%] bg-[radial-gradient(60%_34%_at_50%_48%,rgb(6_8_10/0.5),transparent)] text-center text-[#fbf3e2] transition-opacity duration-1000 [text-shadow:0_0_calc(var(--gw)*0.05)_rgb(0_0_0/0.75)] `} aria-hidden>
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

/** Where a hand can reach a curtain: take hold and pull, or brush past it. Up and down still scrolls. */
function Cloth({ side }: { side: 0 | 1 }) {
  const from = useRef<number | null>(null);
  const y = (e: React.PointerEvent) => e.clientY - e.currentTarget.parentElement!.getBoundingClientRect().top;
  const letGo = () => {
    from.current = null;
    curtains.release();
  };
  return (
    <div
      aria-hidden
      className={`absolute top-0 h-[60%] w-[calc(var(--cl)+10px)] cursor-grab touch-pan-y active:cursor-grabbing ${side ? "right-0" : "left-0"}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = e.clientX;
        pane.lively();
        curtains.hold(side, y(e), 0);
      }}
      onPointerMove={(e) => {
        pane.lively();
        if (from.current !== null) curtains.hold(side, y(e), e.clientX - from.current);
        else curtains.brush(side, y(e), e.movementX);
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    />
  );
}

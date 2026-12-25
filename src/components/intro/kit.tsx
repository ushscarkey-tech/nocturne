"use client";

/**
 * Shared pieces for the intro deck (src/app/intro). Each slide is its own file
 * under ./slides, exports a default component taking `SlideProps`, keeps its
 * copy for all four languages in the file (`useCopy`), and draws one picture
 * the way a metro map is drawn: a thick coloured line, round white stations,
 * a square terminal. Pictures are plain SVG moved by transforms, with a still,
 * finished frame for reduced motion.
 */

import { Fragment, useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Locale } from "@/core/types";
import { useLocale } from "@/i18n";

export interface SlideProps {
  /** On screen now: start (or restart) the animation. Off screen: rest. */
  active: boolean;
}

/** The app's tokens (globals.css), for SVG fills, and a line colour per subject (lib/lines). */
export const C = {
  ground: "var(--color-night-900)",
  deep: "var(--color-night-950)",
  field: "var(--color-night-800)",
  track: "var(--color-night-700)",
  paper: "var(--color-paper)",
  dim: "var(--color-paper-dim)",
  mist: "var(--color-mist)",
  signal: "var(--color-signal)",
  math: "#f58a4b",
  english: "#4fb3e8",
  korean: "#7ccf6a",
  science: "#b79bf2",
} as const;

/** This slide's words in the reader's language. */
export function useCopy<T>(copy: Record<Locale, T>): T {
  return copy[useLocale()] ?? copy.en;
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (fn) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", fn);
      return () => m.removeEventListener("change", fn);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** True when the reader asked for less motion: show the finished frame, still. */
export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");

const FADE = 400;

/**
 * A scripted demonstration: `holds` is how long each step stays, in ms. It
 * starts over whenever the slide comes on and repeats while it is there; with
 * reduced motion it sits on the last step. `run` changes on every start, so
 * the picture can be remounted at step 0 instead of rewinding.
 */
function useSteps(active: boolean, holds: number[]) {
  const reduce = useReducedMotion();
  const [s, set] = useState({ step: 0, run: 0, leaving: false });
  const key = holds.join();
  useEffect(() => {
    if (!active || reduce) return;
    let timer: ReturnType<typeof setTimeout>;
    const start = () => {
      set((p) => ({ step: 0, run: p.run + 1, leaving: false }));
      timer = setTimeout(() => next(1), holds[0]);
    };
    const next = (step: number) => {
      if (step < holds.length) {
        set((p) => ({ ...p, step }));
        timer = setTimeout(() => next(step + 1), holds[step]);
      } else {
        set((p) => ({ ...p, leaving: true }));
        timer = setTimeout(start, FADE);
      }
    };
    timer = setTimeout(start, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reduce, key]);
  return reduce ? { step: holds.length - 1, run: 0, leaving: false } : s;
}

/** Fades and lifts its content in when the slide is active, after `delay` ms. */
export function Reveal({ active, delay = 0, className = "", children }: { active: boolean; delay?: number; className?: string; children: ReactNode }) {
  // The slide the deck opens on is active from its first render: wait a frame so it still plays in.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const on = active && mounted;
  return (
    <div
      className={className}
      style={{
        opacity: on ? 1 : 0,
        transform: on ? "none" : "translate3d(0,12px,0)",
        transition: `opacity 600ms var(--ease-glide) ${on ? delay : 0}ms, transform 700ms var(--ease-glide) ${on ? delay : 0}ms`,
      }}
    >
      {children}
    </div>
  );
}

export interface Scene {
  step: number;
  /** Lying down (a desktop, a projector) or standing up (a phone). */
  wide: boolean;
  /** The picture's height in its own units. Standing up, it grows with the screen. */
  h: number;
}

/** Picture widths in SVG units: about one unit per pixel at 1440 px and at 390 px. */
const WIDE = 1120;
const TALL = 360;

/**
 * The frame every slide shares: the title and one sentence, then the picture
 * filling what is left of the screen. On a phone held sideways they sit side
 * by side.
 */
export function SlideFrame({
  active,
  title,
  body,
  holds,
  wideH = 470,
  tallH = [380, 540],
  action,
  children,
}: {
  active: boolean;
  /** `\n` is where the line turns on a phone; elsewhere it runs on. */
  title: string;
  body: string;
  /** How long each step of the picture stays, in ms. */
  holds: number[];
  wideH?: number;
  /** The least and the most height it can use standing up. */
  tallH?: readonly [number, number];
  /** What to press, on the last slide. */
  action?: ReactNode;
  children: (scene: Scene) => ReactNode;
}) {
  const wide = useMedia("(min-width: 768px) and (min-height: 560px) and (min-aspect-ratio: 1/1)");
  const { step, run, leaving } = useSteps(active, holds);
  const [ratio, setRatio] = useState(1);
  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e.contentRect.width > 0 && setRatio(e.contentRect.height / e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const w = wide ? WIDE : TALL;
  const h = wide ? wideH : Math.round(Math.min(tallH[1], Math.max(tallH[0], TALL * ratio)));
  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col px-5 pb-2 pt-3 md:px-8 md:pt-[min(4vh,2.5rem)] [@media(max-height:559px)_and_(min-width:560px)]:flex-row [@media(max-height:559px)_and_(min-width:560px)]:items-center [@media(max-height:559px)_and_(min-width:560px)]:gap-8">
      <div className="min-w-0 shrink-0 [@media(max-height:559px)_and_(min-width:560px)]:flex-1">
        <Reveal active={active} delay={60}>
          <h1 className="font-display text-[1.75rem] leading-[1.25] text-paper !text-balance min-[380px]:text-[2rem] md:text-[2.5rem] lg:text-[2.75rem] [@media(max-height:559px)]:text-2xl">
            {title.split("\n").map((part, i) => (
              <Fragment key={part}>
                {i > 0 && <br className="md:hidden" />}
                {part}
              </Fragment>
            ))}
          </h1>
        </Reveal>
        <Reveal active={active} delay={160}>
          <p className="mt-3 [@media(max-height:600px)_and_(max-width:559px)]:hidden text-base leading-relaxed text-paper-dim md:text-xl [@media(max-height:559px)]:!text-base">{body}</p>
        </Reveal>
        {action && (
          <Reveal active={active} delay={260} className="hidden md:block">
            {action}
          </Reveal>
        )}
      </div>
      <Reveal active={active} delay={220} className="mt-6 min-h-0 flex-1 md:mt-9 [@media(max-height:559px)_and_(min-width:560px)]:mt-0 [@media(max-height:559px)_and_(min-width:560px)]:h-full">
        <div ref={measure} className="relative h-full" style={{ opacity: leaving ? 0 : 1, transition: `opacity ${FADE}ms ease` }}>
          <svg
            key={`${run}-${wide}`}
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio={wide ? "xMinYMid meet" : "xMidYMid meet"}
            className="absolute inset-0 block h-full w-full animate-fade select-none overflow-visible [@media(max-height:559px)_and_(min-width:560px)]:overflow-hidden motion-reduce:[&_*]:!transition-none"
            aria-hidden
          >
            {children({ step, wide, h })}
          </svg>
        </div>
      </Reveal>
      {action && (
        <Reveal active={active} delay={300} className="shrink-0 md:hidden">
          {action}
        </Reveal>
      )}
    </div>
  );
}

const GLIDE = "var(--ease-glide)";

/** Put a group at a point, gliding there when the point changes. */
export function at(x: number, y: number, ms = 900, { delay = 0, ease = GLIDE, extra = "" }: { delay?: number; ease?: string; extra?: string } = {}): CSSProperties {
  return { transform: `translate(${x}px, ${y}px) ${extra}`, transition: `transform ${ms}ms ${ease} ${delay}ms` };
}

/** Shown or not, with a short fade. */
export function shown(on: boolean, delay = 0, ms = 450): CSSProperties {
  return { opacity: on ? 1 : 0, transition: `opacity ${ms}ms ease ${on ? delay : 0}ms` };
}

/** How big things are drawn, lying down and standing up. */
export const size = (wide: boolean) =>
  wide ? { line: 36, station: 24, ring: 8, terminal: 54, name: 34, note: 25, above: 48, below: 68 } : { line: 24, station: 15, ring: 5, terminal: 32, name: 23, note: 18, above: 0, below: 0 };

/** A round white station, cut out of the line it sits on. */
export function Station({ wide, x = 0, y = 0, scale = 1 }: { wide: boolean; x?: number; y?: number; scale?: number }) {
  const s = size(wide);
  return <circle cx={x} cy={y} r={s.station * scale} fill={C.paper} stroke={C.ground} strokeWidth={s.ring * scale} />;
}

/** The square at the end of a line. */
export function Terminal({ wide, x, y }: { wide: boolean; x: number; y: number }) {
  const t = size(wide).terminal;
  return <rect x={x - t / 2} y={y - t / 2} width={t} height={t} rx={t / 5} fill={C.paper} stroke={C.ground} strokeWidth={size(wide).ring} />;
}

/** The bare line an evening runs along, from its start to `length`. */
export function Track({ wide, x, y, length }: { wide: boolean; x: number; y: number; length: number }) {
  const h = size(wide).line * 0.5;
  return wide ? <rect x={x} y={y - h / 2} width={length} height={h} fill={C.track} /> : <rect x={x - h / 2} y={y} width={h} height={length} fill={C.track} />;
}

/** A stretch of line in one subject's colour, `length` long from the origin. */
export function Bar({ wide, length, color, style }: { wide: boolean; length: number; color: string; style?: CSSProperties }) {
  const h = size(wide).line;
  return wide ? <rect x={0} y={-h / 2} width={length} height={h} fill={color} style={style} /> : <rect x={-h / 2} y={0} width={h} height={length} fill={color} style={style} />;
}

/** Two lines of words beside a station: above and below the line, or to its right on a phone. */
export function Words({ wide, name, note, noteColor = C.mist, style }: { wide: boolean; name: string; note?: string; noteColor?: string; style?: CSSProperties }) {
  const s = size(wide);
  const x = wide ? -s.station : s.station + 14;
  return (
    <g style={style}>
      <text x={x} y={wide ? -s.above : 8} fontSize={s.name} fontWeight={700} fill={C.paper}>
        {name}
      </text>
      {note && (
        <text x={x} y={wide ? s.below : 32} fontSize={s.note} fontWeight={500} fill={noteColor} className="tabular" style={{ transition: "fill 400ms ease" }}>
          {note}
        </text>
      )}
    </g>
  );
}

/** One subject on tonight's line: its stretch, its station and its words. */
export function Stretch({ wide, length, color, name, note, noteColor }: { wide: boolean; length: number; color: string; name: string; note?: string; noteColor?: string }) {
  return (
    <>
      <Bar wide={wide} length={length} color={color} />
      <Station wide={wide} />
      <Words wide={wide} name={name} note={note} noteColor={noteColor} />
    </>
  );
}

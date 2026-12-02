"use client";

/**
 * Shared pieces for the public landing page (src/app/page.tsx). Each section
 * keeps its own words for all four languages (`useCopy`), like the intro deck.
 * No libraries and no 3D here: CSS transitions, IntersectionObserver, and
 * video files under public/landing.
 */

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ElementType, type ReactNode, type RefObject } from "react";
import type { Locale } from "@/core/types";
import { useLocale } from "@/i18n";
import s from "./landing.module.css";

export { s as styles };

/** Files under public/ need the base path written in (GitHub Pages serves the site under /nocturne). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (file: string) => `${BASE_PATH}/landing/${file}`;

/** This section's words in the reader's language. */
export function useCopy<T>(copy: Record<Locale, T>): T {
  return copy[useLocale()] ?? copy.en;
}

const reduceQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (fn: () => void) => {
  const m = window.matchMedia(reduceQuery);
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};
/** True when the reader asked for less motion. */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(reduceQuery).matches,
    () => false,
  );
}

/** Whether the element is on screen (or within `margin` of it). With `once`, stays true after the first time. */
export function useInView<T extends Element>(ref: RefObject<T | null>, { once = false, margin = "0px", threshold = 0 } = {}) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) io.disconnect();
      },
      { rootMargin: margin, threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, once, margin, threshold]);
  return inView;
}

/**
 * Rises into place, out of a soft blur, the first time it scrolls into view.
 * Without JavaScript (or before it runs) the content simply shows.
 */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  className = "",
  style,
  children,
}: {
  as?: ElementType;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  return (
    <Tag ref={ref} className={`${s.reveal} ${seen ? s.revealIn : ""} ${className}`} style={{ ...style, transitionDelay: seen ? `${delay}ms` : undefined }}>
      {children}
    </Tag>
  );
}

/** Small tracked capitals above a title. */
export function Eyebrow({ children, tone = "mist", className = "" }: { children: ReactNode; tone?: "mist" | "lamp" | "signal"; className?: string }) {
  const color = tone === "lamp" ? "text-lamp" : tone === "signal" ? "text-signal" : "text-mist";
  return <p className={`${s.eyebrow} font-mono text-[0.6875rem] uppercase ${color} ${className}`}>{children}</p>;
}

/**
 * A section's opening: a mono label, a title that is a whole sentence, and a
 * line that explains it. Left-aligned unless `center`.
 */
export function SectionHead({
  id,
  eyebrow,
  title,
  lead,
  center = false,
  tone,
  className = "",
}: {
  id?: string;
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  center?: boolean;
  tone?: "mist" | "lamp" | "signal";
  className?: string;
}) {
  return (
    <div className={`${center ? "mx-auto text-center" : ""} max-w-[46rem] ${className}`}>
      <Reveal>
        <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
      </Reveal>
      <Reveal delay={70}>
        <h2 id={id} className={`${s.display} ${s.h2} mt-4 text-paper`}>
          {title}
        </h2>
      </Reveal>
      {lead && (
        <Reveal delay={140}>
          <p className={`${s.lead} mt-5 text-paper-dim ${center ? "mx-auto" : ""}`}>{lead}</p>
        </Reveal>
      )}
    </div>
  );
}

/** The one lamp-amber thing on a screen: start the ride. */
export function PrimaryCta({ href, children, className = "", lp }: { href: string; children: ReactNode; className?: string; lp?: string }) {
  return (
    <Link href={href} className={`${s.ctaPrimary} ${className}`}>
      <span data-lp={lp} suppressHydrationWarning>
        {children}
      </span>
      <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" className={s.ctaArrow}>
        <path d="M2 7h9M7.5 3.5 11 7l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </Link>
  );
}

/** A quiet outlined link beside the primary one. */
export function SecondaryCta({ href, children, className = "", lp, title }: { href: string; children: ReactNode; className?: string; lp?: string; title?: string }) {
  return (
    <Link href={href} className={`${s.ctaSecondary} ${className}`} title={title}>
      <span data-lp={lp} suppressHydrationWarning>
        {children}
      </span>
    </Link>
  );
}

/** The Nocturne mark: a moon over a rail, as on the app icon. */
export function Mark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <mask id="lp-mark-cut">
          <rect width="32" height="32" fill="#fff" />
          <circle cx="19" cy="11.5" r="6" fill="#000" />
        </mask>
      </defs>
      <circle cx="16" cy="14" r="7" fill="#e8c88f" mask="url(#lp-mark-cut)" />
      <rect x="5" y="25" width="22" height="1.4" rx="0.7" fill="#dcae6a" opacity="0.85" />
    </svg>
  );
}

/**
 * A muted, looping product clip. Nothing is fetched until it comes near the
 * screen; it plays only while in view, and with reduced motion it waits for
 * a press. The frame keeps its aspect ratio from the start, so nothing shifts.
 *
 * `eager`: for the hero; its source is attached once the page has loaded,
 * so the headline, not the video, is the first big paint.
 */
export function Clip({
  name,
  ratio,
  label,
  playLabel,
  pauseLabel,
  eager = false,
  poster = true,
  className = "",
  fit = "cover",
}: {
  /** public/landing/{name}.mp4, .webm and {name}-poster.jpg */
  name: string;
  /** width / height, e.g. 16 / 9 */
  ratio: number;
  /** What the clip shows, for screen readers. */
  label: string;
  playLabel: string;
  pauseLabel: string;
  eager?: boolean;
  poster?: boolean;
  className?: string;
  fit?: "cover" | "contain";
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const near = useInView(wrap, { once: true, margin: "300px 0px" });
  const visible = useInView(wrap, { threshold: 0.15 });
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  // null: follow the screen (play in view). true/false: the reader chose.
  const [choice, setChoice] = useState<boolean | null>(null);

  // The hero waits for the page to finish loading, then a quiet moment.
  useEffect(() => {
    if (!eager) return;
    let idle = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) idle = ric(() => setLoaded(true), { timeout: 1500 });
      else timer = setTimeout(() => setLoaded(true), 300);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      window.removeEventListener("load", go);
      if (timer) clearTimeout(timer);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idle && cic) cic(idle);
    };
  }, [eager]);

  const attach = eager ? loaded : near;
  const playing = choice ?? (!reduce && visible);

  useEffect(() => {
    const v = video.current;
    if (!v || !attach) return;
    if (playing) void v.play().catch(() => {});
    else v.pause();
  }, [playing, attach]);

  return (
    <div ref={wrap} className={`relative overflow-hidden ${className}`} style={{ aspectRatio: String(ratio) }}>
      {attach && (
        <video
          ref={video}
          className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${fit === "cover" ? "object-cover" : "object-contain"} ${ready || !eager ? "opacity-100" : "opacity-0"}`}
          muted
          loop
          playsInline
          preload="metadata"
          poster={poster ? asset(`${name}-poster.jpg`) : undefined}
          aria-label={label}
          onLoadedData={() => setReady(true)}
        >
          <source src={asset(`${name}.webm`)} type="video/webm" />
          <source src={asset(`${name}.mp4`)} type="video/mp4" />
        </video>
      )}
      {attach && (
        <button type="button" onClick={() => setChoice(!playing)} className={s.clipToggle} aria-label={playing ? pauseLabel : playLabel} aria-pressed={!playing}>
          {playing ? (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <rect x="1.5" y="1" width="2.2" height="8" fill="currentColor" />
              <rect x="6.3" y="1" width="2.2" height="8" fill="currentColor" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path d="M2 1v8l7-4z" fill="currentColor" />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}

/** A still from the app, framed like the clips. Sized up front so it never shifts the page. */
export function Still({ name, width, height, alt, className = "" }: { name: string; width: number; height: number; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={asset(name)} width={width} height={height} alt={alt} loading="lazy" decoding="async" className={`block h-auto w-full ${className}`} />
  );
}

/** Pause/play labels for clips, in every language. */
export const CLIP_LABELS: Record<Locale, { play: string; pause: string }> = {
  ko: { play: "영상 재생", pause: "영상 일시정지" },
  en: { play: "Play video", pause: "Pause video" },
  ja: { play: "動画を再生", pause: "動画を一時停止" },
  zh: { play: "播放视频", pause: "暂停视频" },
};

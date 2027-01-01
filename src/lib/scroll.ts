"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Which of `n` beats a tall section with a sticky stage is on, and `--p`
 * (0 to 1) on the section for anything that should move with the scroll itself.
 */
export function useScrollStep(ref: RefObject<HTMLElement | null>, n: number): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > window.innerHeight + 200) return;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      el.style.setProperty("--p", p.toFixed(4));
      setStep(Math.min(n - 1, Math.floor(p * n)));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [ref, n]);
  return step;
}

/** True from the first time the element is well inside the screen. */
export function useSeen<T extends HTMLElement>(margin = "0px 0px -28% 0px"): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setSeen(true);
      io.disconnect();
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, seen];
}

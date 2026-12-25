"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/core/types";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { LOCALES, rememberLocale, useLocale } from "@/i18n";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { isReturning } from "@/lib/returning";
import { COPY } from "./copy";
import { Night } from "./Night";
import { Planner } from "./Planner";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Someone who already uses the app goes straight in, before anything is painted; `?about` shows the page. */
const GO_IN = `try{var a=localStorage,d=JSON.parse(a.getItem("nocturne:v1:demo")||"null");if((a.getItem("nocturne:mode")==="cloud"||(d&&d.profile&&d.profile.onboardedAt))&&!/[?&]about/.test(location.search)){document.documentElement.style.visibility="hidden";location.replace("${BASE}/tonight/")}}catch(e){}`;

/**
 * The front page. It does not describe the planner, it is the planner: paste
 * a scope and get the real plan, press what went wrong and watch the real
 * engine lay the night again. Exported in Korean; other languages swap in.
 */
export function Landing() {
  const router = useRouter();
  const locale = useLocale("ko");
  const c = COPY[locale];

  useEffect(() => {
    if (isReturning() && !new URLSearchParams(window.location.search).has("about")) router.replace("/tonight");
    return () => {
      document.documentElement.style.visibility = "";
    };
  }, [router]);

  return (
    <div className="overflow-x-clip">
      <script dangerouslySetInnerHTML={{ __html: GO_IN }} />
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <span className="text-xl font-extrabold tracking-tight">Nocturne</span>
        <div className="flex items-center gap-2">
          <select
            value={locale}
            onChange={(e) => rememberLocale(e.target.value as Locale)}
            aria-label={c.language}
            className="h-11 rounded-lg bg-transparent px-2 text-[0.9375rem] text-paper-dim hover:text-paper [&>option]:bg-night-800"
          >
            {LOCALES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <ButtonLink href="/intro" variant="secondary" size="sm">
            {c.open}
          </ButtonLink>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-14">
          <h1 className="whitespace-pre-line text-[2.125rem] font-extrabold leading-[1.2] tracking-[-0.035em] sm:text-6xl sm:leading-[1.15]">{c.title}</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-paper-dim sm:mt-6 sm:text-xl">{c.lead}</p>
          <div className="mt-8 sm:mt-12">
            <Planner key={locale} c={c} />
          </div>
        </section>

        <section className="bg-night-950 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <Night c={c} />
            <p className="mt-16 max-w-2xl text-lg leading-relaxed text-paper-dim">{c.survey}</p>
          </div>
        </section>

        <Ride c={c} />

        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 sm:px-8 sm:py-28 md:grid-cols-2 md:gap-16">
          <div className="md:order-2">
            <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-[2.75rem]">{c.ticketTitle}</h2>
            <p className="mt-4 text-lg leading-relaxed text-paper-dim">{c.ticketLead}</p>
          </div>
          <Image src={`${BASE}/landing/ticket.webp`} width={720} height={946} alt={c.ticketAlt} className="mx-auto w-full max-w-[21rem] -rotate-2 drop-shadow-[0_30px_40px_rgba(0,0,0,0.45)]" />
        </section>

        <section className="bg-night-850 py-20 sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 md:grid-cols-2 md:gap-16">
            <div>
              <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-[2.75rem]">{c.priceTitle}</h2>
              <p className="mt-4 text-lg leading-relaxed text-paper-dim">{c.priceLead}</p>
              <ButtonLink href="/intro" variant="primary" size="lg" className="mt-8">
                {c.start}
              </ButtonLink>
            </div>
            <div>
              <p className="leading-relaxed text-paper-dim">{c.priceSoon}</p>
              <dl className="mt-5 divide-y divide-rule-soft">
                {c.prices.map(([name, price]) => (
                  <div key={name} className="flex items-baseline justify-between py-3">
                    <dt>{name}</dt>
                    <dd className="text-xl font-bold tabular">{price}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-mist">{c.priceNote}</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="text-3xl font-extrabold tracking-[-0.03em]">{c.factsTitle}</h2>
          <div className="mt-6 divide-y divide-rule-soft">
            {c.facts.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <Icon name="chevron" size={18} className="shrink-0 text-mist transition-transform group-open:rotate-90" />
                </summary>
                <p className="pb-6 pr-8 leading-relaxed text-paper-dim">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24 text-center sm:px-8">
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] sm:text-5xl">{c.endTitle}</h2>
          <ButtonLink href="/intro" variant="primary" size="lg" className="mt-8 px-12">
            {c.start}
          </ButtonLink>
        </section>
      </main>

      <footer className="border-t border-rule-soft">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[0.9375rem] text-mist sm:px-8">
          <p>{c.made}</p>
          <Link href="/intro" className="inline-flex min-h-11 items-center hover:text-paper">
            {c.intro}
          </Link>
        </div>
      </footer>
    </div>
  );
}

/** The window, edge to edge. It plays only while it is on screen. */
function Ride({ c }: { c: (typeof COPY)["ko"] }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    const load = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px" });
    const play = new IntersectionObserver(([e]) => (e.isIntersecting ? void el.play().catch(() => {}) : el.pause()), { threshold: 0.2 });
    load.observe(el);
    play.observe(el);
    return () => {
      load.disconnect();
      play.disconnect();
    };
  }, [reduced]);

  return (
    <section>
      <video
        ref={ref}
        className="aspect-[4/5] w-full bg-night-950 object-cover sm:aspect-[16/9] lg:max-h-[86vh]"
        poster={`${BASE}/landing/ride-poster.jpg`}
        muted
        loop
        playsInline
        preload="none"
        aria-label={c.rideAlt}
      >
        {near && (
          <>
            <source src={`${BASE}/landing/ride.webm`} type="video/webm" />
            <source src={`${BASE}/landing/ride.mp4`} type="video/mp4" />
          </>
        )}
      </video>
      <div className="mx-auto grid max-w-6xl gap-4 px-5 pt-10 sm:px-8 sm:pt-14 md:grid-cols-2 md:gap-16">
        <h2 className="whitespace-pre-line text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-[2.75rem]">{c.rideTitle}</h2>
        <p className="text-lg leading-relaxed text-paper-dim md:pt-2">{c.rideLead}</p>
      </div>
    </section>
  );
}

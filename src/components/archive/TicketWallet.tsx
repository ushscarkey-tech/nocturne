"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { TicketFace } from "@/core/stats";
import type { CarriageId } from "@/core/types";
import { Ticket } from "@/components/ticket/Ticket";
import { Icon } from "@/components/ui/Icon";
import { ticketHref } from "@/lib/paths";
import { useI18n } from "@/i18n";

export interface WalletTicket {
  journeyId: string;
  date: string;
  face: TicketFace;
  style: CarriageId;
}

export interface WalletMonth {
  /** "2026-09" */
  key: string;
  label: string;
  tickets: WalletTicket[];
}

/** Vertical step between cards peeking out behind the top one. */
const PEEK = 13;
const PEEK_DEPTH = 3;
/** How much of each card shows when the deck is spread out. */
const STRIP = 58;
const ARROW = "grid size-11 place-items-center rounded-full text-mist transition-colors hover:text-paper disabled:opacity-25";
const MOTION = "transform 650ms var(--ease-glide), opacity 550ms var(--ease-glide)";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The Archive's ticket wallet: one page per month, swiped sideways, each
 * holding that month's tickets as a small deck.
 */
export function TicketWallet({ months, onMonth }: { months: WalletMonth[]; onMonth?: (i: number) => void }) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [spread, setSpread] = useState(false);
  const frame = useRef(0);

  const onScroll = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = scroller.current;
      if (!el || !el.clientWidth) return;
      const i = Math.max(0, Math.min(months.length - 1, Math.round(el.scrollLeft / el.clientWidth)));
      if (i !== active) {
        setActive(i);
        onMonth?.(i);
        setSpread(false);
      }
    });
  }, [active, months.length, onMonth]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const go = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const next = Math.max(0, Math.min(months.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(active + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(active - 1);
    }
  };

  const current = months[active] ?? months[0];
  const count = current.tickets.length;

  return (
    <section aria-roledescription="carousel" aria-label={t("archive.walletLabel")} className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label={t("archive.newerMonth")} className={ARROW}>
          <Icon name="back" size={20} />
        </button>
        <p className="min-w-0 truncate text-center text-[1.25rem] font-light" aria-live="polite">
          {current.label}
        </p>
        <button type="button" onClick={() => go(active + 1)} disabled={active === months.length - 1} aria-label={t("archive.olderMonth")} className={ARROW}>
          <Icon name="chevron" size={20} />
        </button>
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        tabIndex={0}
        className="-mx-5 mt-4 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:-mx-10 [&::-webkit-scrollbar]:hidden"
      >
        {months.map((m, i) => (
          <div
            key={m.key}
            role="group"
            aria-roledescription="slide"
            aria-label={m.label}
            aria-hidden={i !== active}
            inert={i !== active}
            className="flex w-full shrink-0 snap-center snap-always justify-center px-5 pb-8 pt-1 md:px-10"
          >
            {Math.abs(i - active) <= 1 ? (
              <Deck key={`${m.key}:${m.tickets.length}`} tickets={m.tickets} live={i === active} spread={spread && i === active} />
            ) : (
              <div className="h-px w-[16rem]" />
            )}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="-mt-3 flex justify-center">
          <button
            type="button"
            onClick={() => setSpread((s) => !s)}
            aria-expanded={spread}
            className="min-h-11 px-4 text-[0.9375rem] text-mist transition-colors hover:text-paper"
          >
            {spread ? t("archive.stackTickets") : t("archive.spreadTickets")}
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * A month's tickets as a deck. Stacked: the newest sits on top and a few
 * peek out behind it; tapping the peeking edges brings the next one forward.
 * Spread: the deck opens downward like a wallet so every ticket can be picked.
 */
function Deck({ tickets, live, spread }: { tickets: WalletTicket[]; live: boolean; spread: boolean }) {
  const { t } = useI18n();
  const [order, setOrder] = useState(() => tickets.map((_, i) => i));
  const n = tickets.length;
  // Neighbouring months only need their visible top cards.
  const rendered = live ? order : order.slice(0, PEEK_DEPTH + 1);
  const depthOf = new Map(order.map((idx, d) => [idx, d]));

  const cycle = () => setOrder((o) => [...o.slice(1), o[0]]);

  const place = (d: number): CSSProperties => {
    if (spread) {
      // Oldest at the top, the current top card at the bottom, fully visible.
      const row = n - 1 - d;
      return {
        transform: `translateY(${row * STRIP - PEEK * PEEK_DEPTH}px)`,
        opacity: 1,
      };
    }
    const depth = Math.min(d, PEEK_DEPTH);
    return {
      transform: `translateY(${-depth * PEEK}px) scale(${1 - depth * 0.035})`,
      opacity: d > PEEK_DEPTH ? 0 : 1 - depth * 0.06,
    };
  };

  const extra = spread ? Math.max(0, (n - 1) * STRIP - PEEK * PEEK_DEPTH) : 0;

  return (
    <div
      className="relative w-[16rem] max-w-full"
      style={{
        paddingTop: PEEK * PEEK_DEPTH,
        paddingBottom: extra,
        transition: "padding 650ms var(--ease-glide)",
      }}
    >
      <div className="grid">
        {rendered.map((idx) => {
          const ticket = tickets[idx];
          const d = depthOf.get(idx) ?? 0;
          const interactive = live && (spread || d === 0);
          return (
            <Link
              key={ticket.journeyId}
              href={ticketHref(ticket.journeyId)}
              aria-label={t("archive.openTicket", { date: ticket.date })}
              aria-hidden={!interactive}
              tabIndex={interactive ? 0 : -1}
              className={`col-start-1 row-start-1 block origin-top rounded-[4px] ${interactive ? "" : "pointer-events-none"}`}
              style={{ ...place(d), zIndex: n - d, transition: MOTION }}
            >
              <Ticket face={ticket.face} style={ticket.style} size="sm" />
            </Link>
          );
        })}
      </div>

      {live && !spread && n > 1 && (
        <button
          type="button"
          onClick={cycle}
          aria-label={t("archive.nextTicket")}
          className="absolute inset-x-3 top-0 z-[999] rounded-t-[4px]"
          style={{ height: PEEK * PEEK_DEPTH + 6 }}
        />
      )}
    </div>
  );
}

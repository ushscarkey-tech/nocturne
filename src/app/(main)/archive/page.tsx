"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { archiveStats, focusByDay, ticketFace } from "@/core/stats";
import { parseDateKey, serviceDate } from "@/core/time";
import type { Locale } from "@/core/types";
import { ArchiveStatistics } from "@/components/archive/ArchiveStatistics";
import { TicketWallet, type WalletMonth, type WalletTicket } from "@/components/archive/TicketWallet";
import { StationHeader } from "@/components/rail/StationHeader";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { ticketHref } from "@/lib/paths";
import { useData } from "@/state/store";
import { useI18n } from "@/i18n";

const INTL: Record<Locale, string> = {
  en: "en-US",
  ko: "ko-KR",
  ja: "ja-JP",
  zh: "zh-CN",
};

export default function ArchivePage() {
  const data = useData();
  const { t, fmt, locale } = useI18n();
  const today = serviceDate(new Date());
  const [statsOpen, setStatsOpen] = useState(false);

  const months = useMemo<WalletMonth[]>(() => {
    const monthName = new Intl.DateTimeFormat(INTL[locale], {
      year: "numeric",
      month: "long",
    });
    const byMonth = new Map<string, WalletMonth>();
    const journeys = data.journeys
      .filter((j) => data.tickets.some((tk) => tk.journeyId === j.id))
      .sort((a, b) => b.date.localeCompare(a.date));
    for (const j of journeys) {
      const key = j.date.slice(0, 7);
      let month = byMonth.get(key);
      if (!month) {
        month = {
          key,
          label: monthName.format(parseDateKey(j.date)),
          tickets: [],
        };
        byMonth.set(key, month);
      }
      const ticket = data.tickets.find((tk) => tk.journeyId === j.id)!;
      month.tickets.push({
        journeyId: j.id,
        date: j.date,
        face: ticketFace(data, j),
        style: ticket.ticketStyle,
      });
    }
    return [...byMonth.values()];
  }, [data, locale]);

  const stats = useMemo(() => archiveStats(data, today), [data, today]);
  const week = useMemo(
    () => focusByDay(data.sessions, today, 7),
    [data.sessions, today],
  );

  const [month, setMonth] = useState(0);
  const shown = months[Math.min(month, months.length - 1)];
  const total = shown ? shown.tickets.reduce((a, x) => a + x.face.focused, 0) : 0;

  return (
    <div>
      <StationHeader at={3}>
        {months.length > 0 && (
          <Button variant="ghost" size="sm" className="!px-0" onClick={() => setStatsOpen(true)}>
            {t("archive.statistics")}
          </Button>
        )}
      </StationHeader>

      {months.length === 0 ? (
        <p className="pt-[22vh] text-center text-mist">{t("archive.noTickets")}</p>
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-x-20">
          <TicketWallet months={months} onMonth={setMonth} />
          <div className="mx-auto mt-10 max-w-md lg:mt-16">
            <MonthOfNights month={shown.key} tickets={shown.tickets} today={today} />
            <p className="mt-6 flex items-baseline justify-between border-t border-rule-soft pt-4 text-mist">
              <span>{t("rail.distance")}</span>
              <span className="text-[1.25rem] font-light text-paper">{fmt.duration(total)}</span>
            </p>
          </div>
        </div>
      )}

      <Sheet open={statsOpen} onClose={() => setStatsOpen(false)} title={t("archive.statistics")} wide>
        <ArchiveStatistics stats={stats} week={week} today={today} />
      </Sheet>
    </div>
  );
}

/** The month as the side of a train: a window for every night, lit by how long it ran. */
function MonthOfNights({ month, tickets, today }: { month: string; tickets: WalletTicket[]; today: string }) {
  const { t, fmt } = useI18n();
  const first = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const lead = (parseDateKey(first).getDay() + 6) % 7;
  const by = new Map(tickets.map((x) => [x.date, x]));
  const most = Math.max(60, ...tickets.map((x) => x.face.focused));
  return (
    <div className="grid grid-cols-7 gap-x-2 gap-y-1.5">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => (
        <span key={d} className="pb-1 text-center text-[0.875rem] text-mist">
          {fmt.weekdayOf(d).slice(0, 1)}
        </span>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <span key={`x${i}`} />
      ))}
      {Array.from({ length: days }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, "0")}`;
        const ticket = by.get(date);
        if (!ticket)
          return (
            <span key={date} className={`figure grid h-11 place-items-center rounded-[6px] text-[0.9375rem] ${date === today ? "text-lamp" : date > today ? "text-haze/60" : "text-haze"}`}>
              {i + 1}
            </span>
          );
        return (
          <Link
            key={date}
            href={ticketHref(ticket.journeyId)}
            aria-label={t("archive.openTicket", { date: fmt.longDate(date) })}
            className="figure relative grid h-11 place-items-center overflow-hidden rounded-[6px] text-[0.9375rem] text-paper shadow-[inset_0_0_0_1px_rgb(226_214_190/0.18)] transition-shadow hover:shadow-[inset_0_0_0_1px_#ffe2b0]"
          >
            <span
              className="absolute inset-0 animate-[fade_900ms_ease-out_both] bg-[radial-gradient(95%_80%_at_50%_105%,#ffdf9f,#d99a4e_46%,rgb(120_70_30/0.5)_78%,transparent)]"
              style={{ opacity: 0.18 + (ticket.face.focused / most) * 0.55, animationDelay: `${i * 24}ms` }}
            />
            <span className="relative [text-shadow:0_0_6px_rgb(0_0_0/0.9)]">{i + 1}</span>
          </Link>
        );
      })}
    </div>
  );
}

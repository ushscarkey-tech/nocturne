"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { Locale } from "@/core/types";
import { Reveal, SectionHead, styles as s, useCopy } from "./kit";

/*
 * Pricing. Payment isn't built yet, so this says so: everything is free now,
 * the paid plans are marked "coming soon", and every card's only button
 * starts the free ride (/intro). Prices are in KRW in every language.
 */

interface Plan {
  name: string;
  price: string;
  per: string;
  note?: string;
  features: string[];
}
interface Copy {
  eyebrow: string;
  title: string;
  lead: string;
  currencyNote?: string;
  available: string;
  soon: string;
  monthly: string;
  yearly: string;
  billing: string;
  free: Plan;
  plus: Plan & { yearPrice: string; yearPer: string; yearNote: string };
  pass: Plan;
  lifetime: Plan;
  cta: string;
  promise: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    eyebrow: "요금제",
    title: "지금은 모두 무료예요. 유료 요금제는 곧 열립니다.",
    lead: "결제는 아직 열리지 않았어요. 지금 Nocturne에 있는 기능은 모두 무료로 쓸 수 있고, 아래 유료 요금제는 출시를 준비 중인 가격이에요.",
    available: "지금 이용 가능",
    soon: "곧 출시",
    monthly: "월간",
    yearly: "연간",
    billing: "결제 주기",
    free: {
      name: "무료",
      price: "₩0",
      per: "평생",
      features: ["노선 자동 편성", "실시간 재조정", "집중 흐림", "과부하 예보와 구조 계획", "기본 객차 2종", "티켓 기록", "오프라인 · 기기에 저장", "광고 없음"],
    },
    plus: {
      name: "Plus 정기권",
      price: "₩2,900",
      per: "/ 월",
      yearPrice: "₩24,000",
      yearPer: "/ 년",
      yearNote: "월 2,000원꼴",
      note: "연 ₩24,000이면 월 2,000원꼴",
      features: ["무료의 모든 기능", "기기 간 동기화와 백업", "모든 객차·노선·사운드", "계절 노선", "회고 통계와 전체 기록"],
    },
    pass: { name: "시험기간 패스", price: "₩6,900", per: "/ 90일", note: "자동결제 없음", features: ["Plus 전부를 90일 동안", "끝나면 무료로 돌아가요"] },
    lifetime: { name: "평생 이용권", price: "₩39,000", per: "한 번 결제", note: "출시 첫 달 ₩29,000", features: ["Plus 전부를 평생", "AI 기능은 제외"] },
    cta: "무료로 시작하기",
    promise: "지금 무료인 기능은 앞으로도 무료입니다. 집중하는 동안에는 아무것도 팔지 않습니다.",
  },
  en: {
    eyebrow: "Pricing",
    title: "Free while we get ready. Paid plans are coming soon.",
    lead: "Payments aren't open yet. Everything in Nocturne today is free to use; the paid plans below are the prices we're preparing for launch.",
    currencyNote: "Prices in KRW; local pricing at launch.",
    available: "Available now",
    soon: "Coming soon",
    monthly: "Monthly",
    yearly: "Yearly",
    billing: "Billing period",
    free: {
      name: "Free",
      price: "₩0",
      per: "forever",
      features: [
        "Auto-planned line",
        "Live re-routing",
        "Focus check",
        "Overload forecast & rescue plan",
        "2 starter carriages",
        "Ticket archive",
        "Offline, stored on your device",
        "No ads",
      ],
    },
    plus: {
      name: "Plus pass",
      price: "₩2,900",
      per: "/ month",
      yearPrice: "₩24,000",
      yearPer: "/ year",
      yearNote: "about ₩2,000 a month",
      note: "or ₩24,000 a year, about ₩2,000 a month",
      features: ["Everything in Free", "Sync & backup across devices", "All carriages, lines and sounds", "Seasonal lines", "Look-back stats & full history"],
    },
    pass: { name: "Exam season pass", price: "₩6,900", per: "/ 90 days", note: "No auto-renewal", features: ["All of Plus for 90 days", "Then back to Free"] },
    lifetime: { name: "Lifetime", price: "₩39,000", per: "one payment", note: "₩29,000 in the launch month", features: ["All of Plus, for life", "AI features not included"] },
    cta: "Start free",
    promise: "What's free today stays free. And nothing is sold to you while you're focusing.",
  },
  ja: {
    eyebrow: "料金",
    title: "いまはすべて無料。有料プランはまもなく。",
    lead: "決済はまだ始まっていません。いまNocturneにある機能はすべて無料で使え、下の有料プランは公開に向けて準備中の価格です。",
    currencyNote: "Prices in KRW; local pricing at launch. 価格は韓国ウォン表示、各地域の価格は公開時に。",
    available: "いま使えます",
    soon: "まもなく公開",
    monthly: "月額",
    yearly: "年額",
    billing: "支払い周期",
    free: {
      name: "無料",
      price: "₩0",
      per: "ずっと",
      features: [
        "路線の自動編成",
        "リアルタイム再計画",
        "集中が落ちたときの調整",
        "過負荷の予報と立て直しプラン",
        "基本の客車2種",
        "乗車券の記録",
        "オフライン · 端末に保存",
        "広告なし",
      ],
    },
    plus: {
      name: "Plus 定期券",
      price: "₩2,900",
      per: "/ 月",
      yearPrice: "₩24,000",
      yearPer: "/ 年",
      yearNote: "月あたり約₩2,000",
      note: "年₩24,000なら月あたり約₩2,000",
      features: ["無料プランのすべて", "端末間の同期とバックアップ", "すべての客車・路線・サウンド", "季節の路線", "振り返りの統計と全記録"],
    },
    pass: { name: "試験期間パス", price: "₩6,900", per: "/ 90日", note: "自動更新なし", features: ["Plusのすべてを90日間", "終われば無料プランに戻ります"] },
    lifetime: { name: "生涯利用券", price: "₩39,000", per: "1回払い", note: "公開初月は₩29,000", features: ["Plusのすべてをずっと", "AI機能は含みません"] },
    cta: "無料ではじめる",
    promise: "いま無料の機能は、これからも無料です。集中しているあいだは、何も売りません。",
  },
  zh: {
    eyebrow: "价格",
    title: "现在全部免费，付费方案即将推出。",
    lead: "支付功能尚未开放。Nocturne 现有的功能都可以免费使用；下面的付费方案是我们为正式上线准备的价格。",
    currencyNote: "Prices in KRW; local pricing at launch. 价格以韩元标示，各地区定价将在上线时公布。",
    available: "现已可用",
    soon: "即将推出",
    monthly: "按月",
    yearly: "按年",
    billing: "付费周期",
    free: {
      name: "免费",
      price: "₩0",
      per: "永久",
      features: ["自动排线路", "实时重排", "专注低迷调整", "过载预报与救援计划", "2 款基础车厢", "车票记录", "离线使用 · 保存在本机", "无广告"],
    },
    plus: {
      name: "Plus 月票",
      price: "₩2,900",
      per: "/ 月",
      yearPrice: "₩24,000",
      yearPer: "/ 年",
      yearNote: "约合每月 ₩2,000",
      note: "按年 ₩24,000，约合每月 ₩2,000",
      features: ["免费方案的全部功能", "多设备同步与备份", "全部车厢、线路与音效", "季节限定线路", "回顾统计与完整记录"],
    },
    pass: { name: "考试季通行证", price: "₩6,900", per: "/ 90 天", note: "不自动续费", features: ["90 天内享有 Plus 全部功能", "到期后回到免费方案"] },
    lifetime: { name: "终身版", price: "₩39,000", per: "一次付清", note: "上线首月 ₩29,000", features: ["终身享有 Plus 全部功能", "不含 AI 功能"] },
    cta: "免费开始",
    promise: "现在免费的功能，以后也免费。你专注的时候，我们什么都不卖。",
  },
};

function Check({ lit }: { lit: boolean }) {
  return (
    <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" className={`mt-[5px] shrink-0 ${lit ? "text-lamp" : "text-mist"}`}>
      <path d="M2 6.2 4.8 9 10 3" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function Card({
  plan,
  status,
  live,
  featured = false,
  cta,
  priceSlot,
  delay,
}: {
  plan: Plan;
  status: string;
  live: boolean;
  featured?: boolean;
  cta: string;
  priceSlot?: ReactNode;
  delay: number;
}) {
  return (
    <Reveal
      as="li"
      delay={delay}
      className={`relative flex flex-col rounded-[4px] border p-6 sm:p-7 ${featured ? "border-lamp/45 bg-[linear-gradient(180deg,rgba(220,174,106,0.06),rgba(220,174,106,0)_40%)]" : "border-[rgba(239,230,211,0.09)] bg-[#070b12]"}`}
    >
      {featured && <span aria-hidden className="absolute inset-x-[-1px] top-[-1px] h-[2px] rounded-t-[4px] bg-lamp" />}
      <div className="flex min-h-8 items-center justify-between gap-3">
        <p className={`flex items-center gap-2 whitespace-nowrap font-mono text-[0.6875rem] tracking-[0.12em] ${live ? "text-[#8fae9c]" : featured ? "text-lamp" : "text-haze"}`}>
          <span aria-hidden className={`inline-block h-[6px] w-[6px] rounded-full ${live ? "bg-[#7fa28d]" : "border border-current"}`} />
          {status}
        </p>
      </div>
      <h3 className="mt-4 text-[1.0625rem] font-medium text-paper">{plan.name}</h3>
      {priceSlot ?? (
        <div className="mt-4 min-h-[8.5rem]">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className={`${s.price} text-paper`}>{plan.price}</span>
            <span className="whitespace-nowrap text-[0.875rem] text-mist">{plan.per}</span>
          </p>
          <p className="mt-2 min-h-[2.6em] font-mono text-[0.6875rem] leading-[1.3] tracking-[0.04em] text-haze">{plan.note ?? ""}</p>
        </div>
      )}
      <ul className={`mt-6 flex-1 space-y-2.5 border-t pt-6 ${s.rule}`}>
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2.5 text-[0.9375rem] leading-snug text-paper-dim">
            <Check lit={featured} />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <Link href="/intro" className={`${s.ctaSecondary} ${live ? s.ctaPaper : ""} mt-8 w-full`}>
        {cta}
      </Link>
    </Reveal>
  );
}

export function Pricing() {
  const c = useCopy(COPY);
  const [yearly, setYearly] = useState(false);

  const billing = (
    <div
      role="group"
      aria-label={c.billing}
      className="inline-flex shrink-0 rounded-[3px] border border-[rgba(239,230,211,0.12)] p-[2px] font-mono text-[0.6875rem] tracking-[0.04em]"
    >
      {[false, true].map((y) => (
        <button
          key={String(y)}
          type="button"
          aria-pressed={yearly === y}
          onClick={() => setYearly(y)}
          className={`h-7 rounded-[2px] px-2.5 transition-colors duration-150 ${yearly === y ? "bg-[rgba(239,230,211,0.1)] text-paper" : "text-mist hover:text-paper"}`}
        >
          {y ? c.yearly : c.monthly}
        </button>
      ))}
    </div>
  );
  const plusPrice = (
    <div className="mt-4 min-h-[8.5rem]">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={`${s.price} text-paper`}>{yearly ? c.plus.yearPrice : c.plus.price}</span>
        <span className="whitespace-nowrap text-[0.875rem] text-mist">{yearly ? c.plus.yearPer : c.plus.per}</span>
      </p>
      <p className="mt-2 min-h-[2.6em] font-mono text-[0.6875rem] leading-[1.3] tracking-[0.04em] text-lamp/80" aria-live="polite">
        {yearly ? c.plus.yearNote : c.plus.note}
      </p>
      <div className="mt-3">{billing}</div>
    </div>
  );

  return (
    <section id="pricing" aria-labelledby="lp-pricing" className={`${s.section} border-t ${s.rule}`}>
      <div className={s.wrap}>
        <SectionHead id="lp-pricing" eyebrow={c.eyebrow} title={c.title} lead={c.lead} />
        {c.currencyNote && (
          <Reveal delay={180}>
            <p className="mt-4 font-mono text-[0.6875rem] tracking-[0.04em] text-haze">{c.currencyNote}</p>
          </Reveal>
        )}

        <ul className="mt-14 grid gap-4 md:grid-cols-2 lg:mt-20 xl:grid-cols-4">
          <Card plan={c.free} status={c.available} live cta={c.cta} delay={0} />
          <Card plan={c.plus} status={c.soon} live={false} featured cta={c.cta} priceSlot={plusPrice} delay={70} />
          <Card plan={c.pass} status={c.soon} live={false} cta={c.cta} delay={140} />
          <Card plan={c.lifetime} status={c.soon} live={false} cta={c.cta} delay={210} />
        </ul>

        <Reveal>
          <p className={`mt-10 border-t pt-8 text-center text-[0.9375rem] leading-relaxed text-paper-dim ${s.rule}`}>{c.promise}</p>
        </Reveal>
      </div>
    </section>
  );
}

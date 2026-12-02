"use client";

import type { ReactNode } from "react";
import type { Locale } from "@/core/types";
import { CLIP_LABELS, Clip, Eyebrow, Reveal, SectionHead, Still, asset, styles as s, useCopy } from "./kit";

/*
 * Feature sections, each with real footage from the app (public/landing):
 * three rows with a phone-sized clip or still, then two smaller cards.
 */

interface Row {
  label: string;
  title: string;
  body: string;
  points: string[];
  alt: string;
}
interface Copy {
  eyebrow: string;
  title: string;
  lead: string;
  focus: Row;
  ride: Row;
  ticket: Row;
  route: Row;
  forecast: Row;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    eyebrow: "기능",
    title: "효율보다, 끝까지 가는 과정을 위해.",
    lead: "Nocturne은 할 일 목록이 아니라 오늘 밤의 여정을 돌봐요. 상태를 살피고, 다시 계획하고, 작은 성취를 하나씩 쌓아 줍니다.",
    focus: {
      label: "집중 흐림",
      title: "흐려지면, 흐리다고 말하면 됩니다.",
      body: "버티라고 하지 않아요. ‘집중 흐림’을 누르면 지금까지 한 만큼을 남기고 조금 긴 정차를 둔 뒤, 남은 노선을 가벼운 것부터 다시 짜요.",
      points: ["한 만큼은 그대로 기록에 남아요", "더 긴 정차, 더 가벼운 다음 정거장", "손을 놓으면 터널로 들어가 화면이 조용해져요"],
      alt: "집중 흐림을 누른 뒤 정거장에 정차한 화면. 신호 변경 안내판에 ‘가벼운 것부터’라는 바뀐 계획이 떠 있다.",
    },
    ride: {
      label: "객차의 시간",
      title: "공부하는 동안, 창밖엔 밤 기차가 달립니다.",
      body: "집중 타이머가 3D 객차의 창이 돼요. 빗방울과 터널, 실제 시각을 따라 바뀌는 하늘, 잔잔한 객차 소리. 시계 대신 풍경을 보며 한 정거장씩 갑니다.",
      points: ["빗소리 · 조용한 · 터널 · 달빛 객차", "지금 시각을 따라가는 하늘", "도착하면 브레이크 소리와 안내음"],
      alt: "휴대폰 화면 속 객차 창. 비 내리는 창밖으로 불 켜진 집들이 지나가고 집중 타이머가 흐른다.",
    },
    ticket: {
      label: "승차권 · 기록",
      title: "하루의 끝엔, 도착 도장이 찍힌 승차권.",
      body: "다 못 했어도 괜찮아요. 오늘 달린 만큼이 승차권에 찍혀 기록 보관함에 쌓여요. 쌓인 승차권이 곧 내가 지나온 밤들이에요.",
      points: ["출발 · 도착 시각, 정거장 수, 객차와 좌석", "도착하면 찍히는 도장", "월별 보관함과 주간 통계"],
      alt: "접혀 있던 승차권이 펼쳐지고 도착 도장이 찍히는 장면",
    },
    route: {
      label: "노선과 정거장",
      title: "할 일은 노선으로, 집중은 정거장으로.",
      body: "마감과 중요도, 예상 시간으로 오늘 밤 노선이 자동으로 짜여요. 정거장 사이엔 짧은 정차가 들어갑니다.",
      points: [],
      alt: "오늘 밤 노선 화면. 17:00 수학 문제집, 17:55 생명 암기 같은 정거장이 시간순으로 이어져 있다.",
    },
    forecast: {
      label: "과부하 예보",
      title: "버거운 주는, 미리 알려 드려요.",
      body: "이번 주 할 일이 남은 날들에 다 담기지 않으면 먼저 경고하고, 한 번에 적용할 수 있는 구조 계획을 제안해요.",
      points: [],
      alt: "과부하 예보 화면. 담기지 않는 할 일과 구조 계획 단계가 보인다.",
    },
  },
  en: {
    eyebrow: "Features",
    title: "Built for getting there, not just getting more done.",
    lead: "Nocturne looks after tonight's journey rather than a to-do list. It checks how you're doing, re-plans, and lets small wins pile up.",
    focus: {
      label: "Focus check",
      title: "When your focus blurs, just say so.",
      body: "It won't tell you to push through. Press “Low focus” and it keeps what you've done, adds a longer stop, then re-plans the rest of the line with lighter work first.",
      points: ["What you did is kept on the record", "A longer stop, a lighter next station", "Let go and it slips into a tunnel, screen quiet"],
      alt: "A station stop after pressing Low focus; the signal-change board shows the lighter re-planned route.",
    },
    ride: {
      label: "The ride",
      title: "While you study, a night train runs past the window.",
      body: "The focus timer becomes a 3D carriage window: rain on the glass, tunnels, a sky that follows the real hour, and the quiet sound of the car. You watch the view, not the clock, one station at a time.",
      points: ["Rain, quiet, tunnel and moonlight cars", "A sky that keeps the actual hour", "Brakes and a chime when you arrive"],
      alt: "A carriage window on a phone: lit houses pass in the rain while the focus timer runs.",
    },
    ticket: {
      label: "Ticket & archive",
      title: "Every night ends with a ticket, stamped on arrival.",
      body: "Didn't finish everything? That's fine. However far you rode tonight is printed on a ticket and kept in your archive. The stack of tickets is the nights you got through.",
      points: ["Departure and arrival, stops, car and seat", "A stamp when you arrive", "A monthly archive and weekly stats"],
      alt: "A folded ticket opens and an arrival stamp comes down.",
    },
    route: {
      label: "Line & stations",
      title: "Tasks become a line; focus blocks become stations.",
      body: "Deadlines, importance and estimated time plan tonight's line for you, with short stops between stations.",
      points: [],
      alt: "Tonight's line: stations such as 17:00 math problems and 17:55 biology in order of time.",
    },
    forecast: {
      label: "Overload forecast",
      title: "A week that's too full? You'll hear about it early.",
      body: "When this week holds more than the days left can take, it warns you first and offers a rescue plan you can apply in one go.",
      points: [],
      alt: "The overload forecast: tasks that won't fit and the steps of a rescue plan.",
    },
  },
  ja: {
    eyebrow: "機能",
    title: "効率より、最後までたどり着くために。",
    lead: "Nocturneが見守るのは、タスクの一覧ではなく今夜の旅。状態を確かめ、計画を組み直し、小さな達成を積み重ねます。",
    focus: {
      label: "集中が落ちた",
      title: "集中がぼやけたら、そう伝えればいい。",
      body: "がんばれとは言いません。「集中が落ちた」を押すと、ここまでの分を残して少し長めに停車し、残りの路線を軽いものから組み直します。",
      points: ["やった分はそのまま記録に", "長めの停車と、軽めの次の駅", "手を離すとトンネルに入り、画面が静かに"],
      alt: "「集中が落ちた」を押したあと駅に停車した画面。信号変更の案内板に軽めに組み直した計画が出ている。",
    },
    ride: {
      label: "客車の時間",
      title: "勉強のあいだ、窓の外を夜汽車が走る。",
      body: "集中タイマーが3Dの客車の窓になります。ガラスの雨粒、トンネル、実際の時刻をたどる空、静かな車内の音。時計ではなく景色を見ながら、一駅ずつ進みます。",
      points: ["雨音・静か・トンネル・月明かりの客車", "いまの時刻をたどる空", "到着するとブレーキ音と案内音"],
      alt: "スマートフォンの中の客車の窓。雨の向こうを明かりの灯った家々が流れ、集中タイマーが進む。",
    },
    ticket: {
      label: "乗車券 · 記録",
      title: "一日の終わりに、到着印の押された乗車券。",
      body: "全部できなくても大丈夫。今夜走った分が乗車券に刻まれ、記録に積み重なります。重なった乗車券が、越えてきた夜そのものです。",
      points: ["出発・到着時刻、駅の数、客車と座席", "到着で押される印", "月ごとの保管庫と週間の統計"],
      alt: "折りたたまれた乗車券が開き、到着印が押される。",
    },
    route: {
      label: "路線と駅",
      title: "タスクは路線に、集中は駅に。",
      body: "締切・重要度・見込み時間から今夜の路線が自動で組まれ、駅のあいだには短い停車が入ります。",
      points: [],
      alt: "今夜の路線画面。17:00 数学、17:55 生物などの駅が時刻順に並ぶ。",
    },
    forecast: {
      label: "過負荷の予報",
      title: "きつい一週間は、前もって知らせます。",
      body: "今週のタスクが残りの日に収まらないとき、先に警告し、まとめて適用できる立て直しプランを提案します。",
      points: [],
      alt: "過負荷の予報画面。収まらないタスクと立て直しプランの手順。",
    },
  },
  zh: {
    eyebrow: "功能",
    title: "不只是更高效，而是坚持到终点。",
    lead: "Nocturne 照看的不是一张待办清单，而是你今晚的旅程。它关注你的状态、重新规划，并帮你一点点积累小小的成就。",
    focus: {
      label: "专注低迷",
      title: "专注变模糊时，说一声就好。",
      body: "它不会叫你硬撑。按下“专注低迷”，它会保留你已完成的部分，安排一次稍长的停靠，再把剩下的线路从轻松的开始重新排。",
      points: ["做过的都会留在记录里", "更长的停靠，更轻的下一站", "放下手机，就会驶入隧道，画面安静下来"],
      alt: "按下专注低迷后在站台停靠的画面，信号变更看板显示改为先做轻松任务的计划。",
    },
    ride: {
      label: "车厢时光",
      title: "学习的时候，窗外有夜行列车驶过。",
      body: "专注计时器化作 3D 车厢的窗：玻璃上的雨滴、隧道、随真实时间变化的天空，还有安静的车厢声。看着风景而不是时钟，一站一站往前走。",
      points: ["雨声 · 安静 · 隧道 · 月光车厢", "跟随当前时间的天空", "到站时的刹车声与提示音"],
      alt: "手机上的车厢窗：雨中亮着灯的房子掠过，专注计时器在走。",
    },
    ticket: {
      label: "车票 · 记录",
      title: "一天的终点，是一张盖了到站章的车票。",
      body: "没做完也没关系。今晚走了多远，都会印在车票上，收进记录。攒下的车票，就是你走过的那些夜晚。",
      points: ["出发与到达时间、站数、车厢与座位", "到站时盖上的印章", "按月归档与每周统计"],
      alt: "折起的车票展开，盖下到站印章。",
    },
    route: {
      label: "线路与站点",
      title: "待办成为线路，专注成为站点。",
      body: "根据截止时间、重要程度和预计用时，自动排好今晚的线路，站与站之间留出短暂停靠。",
      points: [],
      alt: "今晚线路画面：17:00 数学习题、17:55 生物背诵等站点按时间排列。",
    },
    forecast: {
      label: "过载预报",
      title: "太满的一周，会提前告诉你。",
      body: "当这周的任务装不进剩下的日子，它会先提醒你，并给出一键即可应用的救援计划。",
      points: [],
      alt: "过载预报画面：放不下的任务和救援计划的步骤。",
    },
  },
};

/** A phone-sized screen standing in a dark panel, with a faint line running behind it. */
function Stage({ children, caption, backdrop }: { children: ReactNode; caption: string; backdrop: string }) {
  return (
    <div className={`${s.panel} flex aspect-[4/5] items-center justify-center sm:aspect-[6/5]`}>
      {/* The same screen, far out of focus, as the light the phone gives off. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset(backdrop)} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-25 blur-3xl" />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_70%_at_50%_50%,transparent,rgba(5,8,14,0.7))]" />
      <div aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-[rgba(239,230,211,0.06)]" />
      <div aria-hidden className="absolute inset-x-0 top-[calc(50%+6px)] h-px bg-[rgba(239,230,211,0.04)]" />
      <p aria-hidden className="absolute left-4 top-4 font-mono text-[0.625rem] uppercase tracking-[0.22em] text-haze">
        {caption}
      </p>
      <div className={`${s.phone} relative h-[88%] aspect-[390/844]`}>{children}</div>
    </div>
  );
}

function FeatureRow({ row, media, flip, index }: { row: Row; media: ReactNode; flip: boolean; index: number }) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
      <Reveal className={`lg:col-span-7 ${flip ? "lg:order-2" : ""}`}>{media}</Reveal>
      <div className={`lg:col-span-5 ${flip ? "lg:order-1" : ""}`}>
        <Reveal>
          <Eyebrow tone="lamp">
            {String(index).padStart(2, "0")} · {row.label}
          </Eyebrow>
        </Reveal>
        <Reveal delay={70}>
          <h3 className={`${s.display} ${s.h3} mt-4 text-paper`}>{row.title}</h3>
        </Reveal>
        <Reveal delay={140}>
          <p className="mt-5 text-[1rem] leading-[1.75] text-paper-dim">{row.body}</p>
        </Reveal>
        {row.points.length > 0 && (
          <Reveal delay={210}>
            <ul className={`mt-7 border-t ${s.rule}`}>
              {row.points.map((p) => (
                <li key={p} className={`flex items-baseline gap-3 border-b py-3 text-[0.9375rem] text-mist ${s.rule}`}>
                  <span aria-hidden className="relative top-[-2px] inline-block h-[5px] w-[5px] shrink-0 rounded-full border border-lamp/70" />
                  {p}
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </div>
    </div>
  );
}

export function Features() {
  const c = useCopy(COPY);
  const clip = useCopy(CLIP_LABELS);
  return (
    <section id="features" aria-labelledby="lp-features" className={`${s.section} border-t ${s.rule}`}>
      <div className={s.wrap}>
        <SectionHead id="lp-features" eyebrow={c.eyebrow} title={c.title} lead={c.lead} />

        <div className="mt-20 space-y-28 lg:mt-28 lg:space-y-40">
          <FeatureRow
            index={1}
            row={c.focus}
            flip={false}
            media={
              <Stage caption="LOW FOCUS · STATION STOP" backdrop="focus.jpg">
                <Still name="focus.jpg" width={780} height={1688} alt={c.focus.alt} className="h-full object-cover" />
              </Stage>
            }
          />
          <FeatureRow
            index={2}
            row={c.ride}
            flip
            media={
              <Stage caption="CAR 08 · 18A · RAIN" backdrop="ride-poster.jpg">
                <Clip name="ride" ratio={390 / 844} label={c.ride.alt} playLabel={clip.play} pauseLabel={clip.pause} className="h-full" />
              </Stage>
            }
          />
          <FeatureRow
            index={3}
            row={c.ticket}
            flip={false}
            media={
              <Stage caption="NL-1201 · ARRIVED" backdrop="ticket-poster.jpg">
                <Clip name="ticket" ratio={390 / 844} label={c.ticket.alt} playLabel={clip.play} pauseLabel={clip.pause} className="h-full" />
              </Stage>
            }
          />
        </div>

        <div className="mt-28 grid gap-6 md:grid-cols-2 lg:mt-40">
          {(
            [
              [c.route, "route.jpg", 4],
              [c.forecast, "forecast.jpg", 5],
            ] as const
          ).map(([row, file, n], i) => (
            <Reveal key={file} delay={i * 90} className={`${s.panel} flex flex-col`}>
              <div className="px-6 pt-7 sm:px-8 sm:pt-9">
                <Eyebrow tone="lamp">
                  {String(n).padStart(2, "0")} · {row.label}
                </Eyebrow>
                <h3 className={`${s.display} ${s.h3} mt-4 text-paper`}>{row.title}</h3>
                <p className="mt-4 max-w-[30rem] text-[0.9375rem] leading-[1.7] text-mist">{row.body}</p>
              </div>
              <div className="relative mt-8 flex flex-1 items-end justify-center overflow-hidden px-6 sm:px-8">
                <div className={`${s.phone} w-full max-w-[300px] rounded-b-none border-b-0`}>
                  <Still name={file} width={780} height={1100} alt={row.alt} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

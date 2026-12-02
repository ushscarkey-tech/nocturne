"use client";

import type { Locale } from "@/core/types";
import { Reveal, SectionHead, styles as s, useCopy } from "./kit";

interface Copy {
  eyebrow: string;
  title: string;
  items: { label: string; title: string; body: string }[];
}

const COPY: Record<Locale, Copy> = {
  ko: {
    eyebrow: "믿고 쓸 수 있게",
    title: "가볍게 시작하고, 오래 함께하도록.",
    items: [
      { label: "OFFLINE", title: "인터넷이 끊겨도", body: "홈 화면에 설치해 앱처럼 써요. 터널 속처럼 연결이 끊겨도 노선은 그대로예요." },
      { label: "ON DEVICE", title: "내 기기에 저장", body: "데이터는 기본적으로 이 기기에만 남아요. 원할 때만 계정으로 동기화해요." },
      { label: "KO · EN · JA · ZH", title: "네 가지 언어", body: "한국어, English, 日本語, 中文. 정거장 이름도 언어마다 다르게 붙어요." },
      { label: "FREE", title: "가입 없이 무료", body: "브라우저에서 바로 시작해요. 광고도 없어요." },
    ],
  },
  en: {
    eyebrow: "Safe to rely on",
    title: "Easy to start. Built to stay with you.",
    items: [
      {
        label: "OFFLINE",
        title: "Works without a signal",
        body: "Install it to your home screen and it runs like an app. Lose the connection, as in a tunnel, and the line carries on.",
      },
      { label: "ON DEVICE", title: "Stays on your device", body: "Your data lives on this device by default. Sync to an account only if you want to." },
      { label: "KO · EN · JA · ZH", title: "Four languages", body: "Korean, English, Japanese and Chinese, down to station names in each." },
      { label: "FREE", title: "Free, no sign-up", body: "Start right in your browser. No ads." },
    ],
  },
  ja: {
    eyebrow: "安心して使えるように",
    title: "気軽に始めて、長く付き合えるように。",
    items: [
      { label: "OFFLINE", title: "電波がなくても", body: "ホーム画面に追加すればアプリのように使えます。トンネルの中のように接続が切れても、路線はそのまま。" },
      { label: "ON DEVICE", title: "端末の中に保存", body: "データは基本的にこの端末にだけ残ります。同期は使いたいときだけ。" },
      { label: "KO · EN · JA · ZH", title: "4つの言語", body: "韓国語・英語・日本語・中国語。駅の名前も言語ごとに。" },
      { label: "FREE", title: "登録不要・無料", body: "ブラウザですぐに始められます。広告もありません。" },
    ],
  },
  zh: {
    eyebrow: "放心使用",
    title: "轻松开始，长久陪伴。",
    items: [
      { label: "OFFLINE", title: "断网也能用", body: "添加到主屏幕，就像应用一样使用。即使像在隧道里一样断网，线路也照常运行。" },
      { label: "ON DEVICE", title: "保存在你的设备上", body: "数据默认只留在这台设备上，想同步时再登录账号。" },
      { label: "KO · EN · JA · ZH", title: "四种语言", body: "韩语、英语、日语、中文，连站名都按语言命名。" },
      { label: "FREE", title: "免注册，免费", body: "在浏览器里直接开始，没有广告。" },
    ],
  },
};

export function Facts() {
  const c = useCopy(COPY);
  return (
    <section id="facts" aria-labelledby="lp-facts" className={`${s.section} border-t ${s.rule}`}>
      <div className={s.wrap}>
        <SectionHead id="lp-facts" eyebrow={c.eyebrow} title={c.title} />
        <ul className={`mt-14 grid border-t sm:grid-cols-2 lg:mt-20 lg:grid-cols-4 ${s.rule}`}>
          {c.items.map((it, i) => (
            <Reveal
              as="li"
              key={it.label}
              delay={i * 70}
              className={`border-b py-8 sm:px-7 lg:border-b-0 lg:py-10 ${i % 2 === 1 ? `sm:border-l ${s.rule}` : "sm:pl-0"} ${i === 2 ? "lg:border-l lg:pl-7" : ""} ${s.rule}`}
            >
              <p className="font-mono text-[0.625rem] tracking-[0.2em] text-haze">{it.label}</p>
              <h3 className="mt-4 text-[1.125rem] font-medium text-paper">{it.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-mist">{it.body}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

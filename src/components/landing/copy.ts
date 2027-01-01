import type { Locale } from "@/core/types";

export interface LandingCopy {
  /** The button in the corner: new here, and been here. */
  start: string;
  open: string;
  language: string;
  /** Three lines, passed on the way from the platform to the seat. */
  walk: [string, string, string];
  board: string;
  planTitle: string;
  sampleGoal: string;
  sampleScope: string;
  scope: string;
  days: string;
  daysValue: string;
  hours: string;
  arrives: string;
  early: string;
  sameDay: string;
  short: string;
  more: string;
  exam: string;
  keep: string;
  nightTitle: string;
  nightTasks: [string, string, string, string];
  nightUrgent: string;
  eventMore: string;
  eventLow: string;
  eventUrgent: string;
  nightMoved: string;
  rideTitle: string;
  rideTask: string;
  ticketTitle: string;
  endTitle: string;
  description: string;
}

export const COPY: Record<Locale, LandingCopy> = {
  ko: {
    start: "시작",
    open: "이어서 타기",
    language: "언어",
    walk: ["오늘 밤, 어디까지", "종착역은 시험 날", "창가 자리"],
    board: "타기",
    planTitle: "언제 끝날까",
    sampleGoal: "생명과학 중간고사",
    sampleScope: "1~5단원 1시간\n기출문제 2시간\n오답 정리 90분",
    scope: "시험 범위",
    days: "시험까지",
    daysValue: "{n}일",
    hours: "하루",
    arrives: "{date} 도착",
    early: "시험 {n}일 전",
    sameDay: "시험 전날까지 빠듯함",
    short: "{min} 모자람",
    more: "{n}일 더",
    exam: "시험",
    keep: "이 노선으로 출발",
    nightTitle: "밤은 계획대로\n가지 않는다",
    nightTasks: ["수학 문제집", "영어 지문", "화학 보고서", "한국사 암기"],
    nightUrgent: "내일 낼 수행평가",
    eventMore: "20분 더",
    eventLow: "집중이 안 됨",
    eventUrgent: "급한 숙제",
    nightMoved: "다른 날로",
    rideTitle: "달리는 동안엔\n시간만",
    rideTask: "수학 문제집",
    ticketTitle: "하룻밤에\n한 장",
    endTitle: "곧 출발",
    description: "시험 범위와 날짜를 넣으면 밤마다 할 공부가 정해지는 야간열차 플래너.",
  },
  en: {
    start: "Start",
    open: "Back on board",
    language: "Language",
    walk: ["How far tonight", "Exam day is the last stop", "A window seat"],
    board: "Board",
    planTitle: "When will it be done",
    sampleGoal: "Biology midterm",
    sampleScope: "Chapters 1-5 1h\nPast papers 2h\nReview mistakes 90m",
    scope: "What the exam covers",
    days: "Until the exam",
    daysValue: "{n} days",
    hours: "Each day",
    arrives: "Arrives {date}",
    early: "{n} days before the exam",
    sameDay: "Just in time",
    short: "{min} short",
    more: "{n} more days",
    exam: "Exam",
    keep: "Depart on this line",
    nightTitle: "Nights don’t run\nto plan",
    nightTasks: ["Math workbook", "English reading", "Chemistry report", "History notes"],
    nightUrgent: "Due tomorrow",
    eventMore: "20 more minutes",
    eventLow: "Can’t focus",
    eventUrgent: "Urgent homework",
    nightMoved: "Another day",
    rideTitle: "While it runs,\nonly the time",
    rideTask: "Math workbook",
    ticketTitle: "One night,\none ticket",
    endTitle: "Departing soon",
    description: "A night-train study planner. Put in what the exam covers and when it is, and each night’s work is set.",
  },
  ja: {
    start: "はじめる",
    open: "続きから乗る",
    language: "言語",
    walk: ["今夜、どこまで", "終着駅は試験の日", "窓側の席"],
    board: "乗る",
    planTitle: "いつ終わるか",
    sampleGoal: "生物の中間試験",
    sampleScope: "1~5章 1時間\n過去問 2時間\n間違い直し 90分",
    scope: "試験範囲",
    days: "試験まで",
    daysValue: "{n}日",
    hours: "1日",
    arrives: "{date} 到着",
    early: "試験の{n}日前",
    sameDay: "試験の直前",
    short: "{min} 不足",
    more: "あと{n}日",
    exam: "試験",
    keep: "この路線で出発",
    nightTitle: "夜は計画どおりに\n進まない",
    nightTasks: ["数学の問題集", "英語の長文", "化学のレポート", "日本史の暗記"],
    nightUrgent: "明日提出の課題",
    eventMore: "あと20分",
    eventLow: "集中できない",
    eventUrgent: "急ぎの宿題",
    nightMoved: "別の日へ",
    rideTitle: "走るあいだは\n時間だけ",
    rideTask: "数学の問題集",
    ticketTitle: "ひと晩に\n一枚",
    endTitle: "まもなく発車",
    description: "試験範囲と日付を入れると、毎晩の勉強が決まる夜行列車のプランナー。",
  },
  zh: {
    start: "开始",
    open: "继续乘车",
    language: "语言",
    walk: ["今晚，到哪里", "终点站是考试那天", "靠窗的座位"],
    board: "上车",
    planTitle: "什么时候学完",
    sampleGoal: "生物期中考试",
    sampleScope: "1~5章 1小时\n历年真题 2小时\n整理错题 90分钟",
    scope: "考试范围",
    days: "距离考试",
    daysValue: "{n}天",
    hours: "每天",
    arrives: "{date} 到达",
    early: "考前{n}天",
    sameDay: "刚好赶上",
    short: "差 {min}",
    more: "还有{n}天",
    exam: "考试",
    keep: "按这条线出发",
    nightTitle: "夜晚不会\n照计划走",
    nightTasks: ["数学习题册", "英语阅读", "化学报告", "历史背诵"],
    nightUrgent: "明天要交的作业",
    eventMore: "再要20分钟",
    eventLow: "无法专注",
    eventUrgent: "紧急作业",
    nightMoved: "改到别的日子",
    rideTitle: "行驶途中\n只看时间",
    rideTask: "数学习题册",
    ticketTitle: "一晚\n一张",
    endTitle: "即将发车",
    description: "填入考试范围和日期，每晚学什么就定了。夜行列车学习计划。",
  },
};

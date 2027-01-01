import type { Locale } from "@/core/types";

/**
 * The front page's words. It is told as a story: the planner nobody opens,
 * why, the train built instead, how it differs, how it is used.
 */
export interface LandingCopy {
  start: string;
  open: string;
  language: string;
  hero: string;
  heroNote: string;
  /** Five beats, one per picture. */
  why: [string, string, string, string, string];
  apps: [string, string, string];
  unopened: string;
  form: string[];
  formSave: string;
  subjects: [string, string, string, string];
  over: string;
  nightEnd: string;
  walk: [string, string, string];
  board: string;
  diffTitle: string;
  diffNote: string;
  diffOther: string;
  diffSteps: [string, string, string];
  diffOtherEnd: string;
  diffOursEnd: string;
  weekdays: [string, string, string, string, string];
  planTitle: string;
  planNote: string;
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
  conditionTitle: string;
  conditionNote: string;
  conditionTasks: [string, string, string, string];
  rideTitle: string;
  rideViews: [string, string, string];
  rideTask: string;
  nightTitle: string;
  nightNote: string;
  nightTasks: [string, string, string, string];
  nightUrgent: string;
  eventMore: string;
  eventLow: string;
  eventUrgent: string;
  nightMoved: string;
  ticketTitle: string;
  ticketNote: string;
  endTitle: string;
}

export const COPY: Record<Locale, LandingCopy> = {
  ko: {
    start: "시작",
    open: "이어 타기",
    language: "언어",
    hero: "플래너만 깔아 놓고\n한 번도 안 연 적 있나요?",
    heroNote: "시험 범위만 적으면 밤마다 할 공부를 정해 주는 야간열차 플래너",
    why: [
      "3월에 깐 플래너 세 개.\n마지막으로 연 것도 3월.",
      "열면 빈칸부터 채우라고 한다.\n꼭 회사 서류 같다.",
      "겨우 세운 계획은\n첫날 밤에 틀어지고",
      "빨간 글씨만 쌓여서\n또 닫아 버린다.",
      "공부하는 밤이\n조금은 좋아질 수 없을까.",
    ],
    apps: ["플래너", "할 일", "스터디"],
    unopened: "{n}일 전",
    form: ["제목 *", "분류 *", "우선순위", "시작일 *", "종료일 *", "반복", "알림", "메모"],
    formSave: "저장",
    subjects: ["수학", "영어", "국어", "과학"],
    over: "1시간 더",
    nightEnd: "잘 시간",
    walk: ["그래서 책상 대신\n야간열차를 만들었다.", "할 일은 정해져 있으니\n타기만 하면 된다.", "창가 자리,\n비어 있어요."],
    board: "타기",
    diffTitle: "하룻밤 쉬어도\n빨간 글씨는 없다",
    diffNote: "못 한 공부는 남은 밤에 알아서 나눠 담아요.",
    diffOther: "보통 플래너",
    diffSteps: ["일주일 계획을 세웠다", "화요일엔 그냥 잤다", "다음 날 아침"],
    diffOtherEnd: "밀린 일 2개",
    diffOursEnd: "그대로 목요일에 끝",
    weekdays: ["월", "화", "수", "목", "금"],
    planTitle: "시험 범위를 적고",
    planNote: "하루치씩 나눠서, 언제 끝나는지까지 보여 줘요.",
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
    keep: "이 계획으로 시작",
    conditionTitle: "오늘 컨디션을 고르면",
    conditionNote: "피곤한 날은 가벼운 것부터, 쌩쌩한 날은 어려운 것부터.",
    conditionTasks: ["수학 문제집", "영어 단어", "화학 보고서", "국어 지문"],
    rideTitle: "열차가 떠나고\n나는 공부만 한다",
    rideViews: ["비 오는 밤", "터널", "달빛"],
    rideTask: "수학 문제집",
    nightTitle: "계획이 틀어지면\n바로 다시 짠다",
    nightNote: "눌러 보세요.",
    nightTasks: ["수학 문제집", "영어 지문", "화학 보고서", "한국사 암기"],
    nightUrgent: "내일 낼 수행평가",
    eventMore: "20분 더 걸린다",
    eventLow: "집중이 안 된다",
    eventUrgent: "급한 숙제가 생겼다",
    nightMoved: "다른 날로",
    ticketTitle: "도착하면\n승차권 한 장",
    ticketNote: "공부한 밤마다 창에 불이 켜져요.",
    endTitle: "오늘 밤 열차,\n자리 있어요",
  },
  en: {
    start: "Start",
    open: "Continue",
    language: "Language",
    hero: "Ever downloaded a planner\nand never opened it?",
    heroNote: "Write down what’s on the exam. This night train plans each evening for you.",
    why: [
      "Three planners since March.\nLast opened: March.",
      "Open one, and it hands you\na form.",
      "The plan you finally make\nbreaks on the first night",
      "and the red piles up\nuntil you close it again.",
      "Couldn’t the nights we study\nbe a little nicer?",
    ],
    apps: ["Planner", "To-do", "Study"],
    unopened: "{n} days ago",
    form: ["Title *", "Category *", "Priority", "Start date *", "End date *", "Repeat", "Reminder", "Notes"],
    formSave: "Save",
    subjects: ["Math", "English", "History", "Science"],
    over: "1 hour more",
    nightEnd: "Bedtime",
    walk: ["So instead of a desk,\nwe built a night train.", "Tonight is already planned.\nJust get on.", "There’s a window seat\nfree."],
    board: "Board",
    diffTitle: "Skip a night.\nNothing turns red.",
    diffNote: "What you missed is shared out over the nights you have left.",
    diffOther: "Most planners",
    diffSteps: ["A plan for the week", "Tuesday, you just slept", "The next morning"],
    diffOtherEnd: "2 overdue",
    diffOursEnd: "Still done by Thursday",
    weekdays: ["M", "T", "W", "Th", "F"],
    planTitle: "Write what’s on the exam",
    planNote: "It’s split into evenings, and you see the day you’ll finish.",
    sampleGoal: "Biology midterm",
    sampleScope: "Chapters 1-5 1h\nPast papers 2h\nReview mistakes 90m",
    scope: "On the exam",
    days: "Until the exam",
    daysValue: "{n} days",
    hours: "Each day",
    arrives: "Done {date}",
    early: "{n} days before the exam",
    sameDay: "Just in time",
    short: "{min} short",
    more: "{n} more days",
    exam: "Exam",
    keep: "Start with this plan",
    conditionTitle: "Say how you feel tonight",
    conditionNote: "Tired, and light work comes first. Sharp, and the hard things do.",
    conditionTasks: ["Math workbook", "English words", "Chemistry report", "Reading"],
    rideTitle: "The train leaves.\nYou just study.",
    rideViews: ["Rain", "Tunnel", "Moonlight"],
    rideTask: "Math workbook",
    nightTitle: "When the plan slips,\nit’s redrawn on the spot",
    nightNote: "Try one.",
    nightTasks: ["Math workbook", "English reading", "Chemistry report", "History notes"],
    nightUrgent: "Due tomorrow",
    eventMore: "It takes 20 minutes more",
    eventLow: "I can’t focus",
    eventUrgent: "Urgent homework came up",
    nightMoved: "Another day",
    ticketTitle: "Arrive,\nand take your ticket",
    ticketNote: "Every night you studied lights a window.",
    endTitle: "Tonight’s train\nhas a seat for you",
  },
  ja: {
    start: "はじめる",
    open: "続きへ",
    language: "言語",
    hero: "手帳アプリ、入れたきり\n開いていますか？",
    heroNote: "試験範囲を書くだけで、毎晩の勉強が決まる。夜行列車の手帳です。",
    why: [
      "手帳アプリが3つ。\n最後に開いたのは3月。",
      "開けばまず空欄だらけ。\nまるで会社の書類。",
      "やっと立てた計画は\n初日の夜にくずれて",
      "赤い文字だけがたまり、\nまた閉じてしまう。",
      "勉強する夜が\n少しは好きになれないだろうか。",
    ],
    apps: ["手帳", "やること", "勉強"],
    unopened: "{n}日前",
    form: ["タイトル *", "分類 *", "優先度", "開始日 *", "終了日 *", "繰り返し", "通知", "メモ"],
    formSave: "保存",
    subjects: ["数学", "英語", "国語", "理科"],
    over: "あと1時間",
    nightEnd: "寝る時間",
    walk: ["だから机のかわりに\n夜行列車を作った。", "やることは決まっている。\nあとは乗るだけ。", "窓側の席、\n空いています。"],
    board: "乗る",
    diffTitle: "ひと晩休んでも\n赤い文字は出ない",
    diffNote: "できなかった分は、残りの夜に分けて入れ直します。",
    diffOther: "ふつうの手帳",
    diffSteps: ["1週間の計画を立てた", "火曜はそのまま寝た", "次の日の朝"],
    diffOtherEnd: "期限切れ 2件",
    diffOursEnd: "木曜に終わる",
    weekdays: ["月", "火", "水", "木", "金"],
    planTitle: "試験範囲を書いて",
    planNote: "1日分ずつに分けて、いつ終わるかまで見せます。",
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
    keep: "この計画ではじめる",
    conditionTitle: "今日の調子を選ぶと",
    conditionNote: "疲れた日は軽いものから、冴えた日は難しいものから。",
    conditionTasks: ["数学の問題集", "英単語", "化学のレポート", "国語の読解"],
    rideTitle: "列車が出たら\n勉強だけ",
    rideViews: ["雨の夜", "トンネル", "月明かり"],
    rideTask: "数学の問題集",
    nightTitle: "計画がくずれたら\nその場で組み直す",
    nightNote: "押してみてください。",
    nightTasks: ["数学の問題集", "英語の長文", "化学のレポート", "日本史の暗記"],
    nightUrgent: "明日提出の課題",
    eventMore: "あと20分かかる",
    eventLow: "集中できない",
    eventUrgent: "急ぎの宿題が出た",
    nightMoved: "別の日へ",
    ticketTitle: "着いたら\n切符が一枚",
    ticketNote: "勉強した夜ごとに、窓に明かりがつきます。",
    endTitle: "今夜の列車、\n席があります",
  },
  zh: {
    start: "开始",
    open: "继续",
    language: "语言",
    hero: "有没有下载了计划本，\n却一次都没打开过？",
    heroNote: "写下考试范围，每晚学什么就定好了。一列夜行列车的学习计划。",
    why: [
      "三月装了三个计划软件，\n最后一次打开也是三月。",
      "一打开就让你填空，\n像在填公司表格。",
      "好不容易定的计划，\n第一晚就乱了，",
      "红字越堆越多，\n于是又关掉了。",
      "学习的夜晚，\n能不能好过一点？",
    ],
    apps: ["计划本", "待办", "学习"],
    unopened: "{n}天前",
    form: ["标题 *", "分类 *", "优先级", "开始日期 *", "结束日期 *", "重复", "提醒", "备注"],
    formSave: "保存",
    subjects: ["数学", "英语", "语文", "科学"],
    over: "多1小时",
    nightEnd: "该睡了",
    walk: ["所以没有做书桌，\n做了一列夜行列车。", "要学的已经排好，\n上车就行。", "靠窗的座位，\n还空着。"],
    board: "上车",
    diffTitle: "歇一晚，\n也不会变红",
    diffNote: "没学完的，会自动分到剩下的夜晚。",
    diffOther: "一般的计划软件",
    diffSteps: ["排好了一周的计划", "周二直接睡了", "第二天早上"],
    diffOtherEnd: "逾期 2 项",
    diffOursEnd: "仍在周四学完",
    weekdays: ["一", "二", "三", "四", "五"],
    planTitle: "写下考试范围",
    planNote: "分成每天的份量，哪天学完也看得到。",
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
    keep: "就用这个计划",
    conditionTitle: "今晚状态如何？",
    conditionNote: "累的时候先做轻松的，清醒的时候先做难的。",
    conditionTasks: ["数学习题册", "英语单词", "化学报告", "语文阅读"],
    rideTitle: "列车开了，\n只管学习",
    rideViews: ["雨夜", "隧道", "月光"],
    rideTask: "数学习题册",
    nightTitle: "计划乱了，\n马上重排",
    nightNote: "点一下试试。",
    nightTasks: ["数学习题册", "英语阅读", "化学报告", "历史背诵"],
    nightUrgent: "明天要交的作业",
    eventMore: "还要20分钟",
    eventLow: "无法专注",
    eventUrgent: "来了紧急作业",
    nightMoved: "改到别的日子",
    ticketTitle: "到站，\n领一张车票",
    ticketNote: "每个学习的夜晚，都会亮起一扇窗。",
    endTitle: "今晚的列车，\n还有座位",
  },
};

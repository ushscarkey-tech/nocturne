import type { Locale } from "@/core/types";

export interface LandingCopy {
  open: string;
  language: string;
  title: string;
  lead: string;
  tryLabel: string;
  sampleGoal: string;
  sampleScope: string;
  scope: string;
  days: string;
  daysValue: string;
  hours: string;
  resultOk: string;
  resultOkNote: string;
  resultShort: string;
  resultShortNote: string;
  resultEmpty: string;
  moreDays: string;
  examDay: string;
  keepPlan: string;
  free: string;
  nightTitle: string;
  nightLead: string;
  nightAsk: string;
  nightTasks: [string, string, string, string];
  nightUrgent: string;
  eventMore: string;
  eventLow: string;
  eventUrgent: string;
  nightReset: string;
  nightNow: string;
  nightTomorrow: string;
  survey: string;
  rideTitle: string;
  rideLead: string;
  rideAlt: string;
  ticketTitle: string;
  ticketLead: string;
  ticketAlt: string;
  priceTitle: string;
  priceLead: string;
  priceSoon: string;
  prices: [string, string][];
  priceNote: string;
  factsTitle: string;
  facts: [string, string][];
  endTitle: string;
  start: string;
  intro: string;
  made: string;
}

export const COPY: Record<Locale, LandingCopy> = {
  ko: {
    open: "시작하기",
    language: "언어",
    title: "시험 범위를 붙여 넣으면\n언제 끝나는지 나와요",
    lead: "남은 날에 공부를 나눠 담고, 밤마다 할 일을 순서대로 알려 줘요. 계획이 틀어지면 남은 계획을 다시 짜고요.",
    tryLabel: "지금 해 보세요",
    sampleGoal: "생명과학 중간고사",
    sampleScope: "1~5단원 1시간\n기출문제 2시간\n오답 정리 90분",
    scope: "끝내야 할 것",
    days: "시험까지",
    daysValue: "{n}일",
    hours: "하루 공부 시간",
    resultOk: "{date}에 끝나요",
    resultOkNote: "시험보다 {n}일 먼저예요.",
    resultShort: "{min}이 모자라요",
    resultShortNote: "하루 공부 시간을 늘리거나 범위를 줄여 보세요.",
    resultEmpty: "끝내야 할 것을 한 줄에 하나씩 적어 보세요.",
    moreDays: "이렇게 {n}일 더",
    examDay: "시험 날",
    keepPlan: "이 계획으로 시작하기",
    free: "가입 없이 바로 써요. 무료예요.",
    nightTitle: "밤은 계획대로 안 가요",
    nightLead: "늦어지거나 집중이 흐려지면 버튼 하나만 누르세요. 남은 정거장이 공부 시간 안에서 다시 놓이고, 못 들어간 일은 다른 날로 옮겨져요.",
    nightAsk: "저녁 7시 40분, 수학을 풀던 중이에요. 무슨 일이 생겼나요?",
    nightTasks: ["수학 문제집", "영어 지문 분석", "화학 보고서", "한국사 암기"],
    nightUrgent: "내일 낼 수행평가",
    eventMore: "20분 더 걸려요",
    eventLow: "집중이 안 돼요",
    eventUrgent: "급한 숙제가 생겼어요",
    nightReset: "처음 계획으로",
    nightNow: "지금",
    nightTomorrow: "다른 날로 옮김",
    survey: "학생 29명에게 물었더니 열에 아홉이 세운 계획이 틀어진 적 있다고 했어요. 그래서 Nocturne은 계획을 세우는 것보다 다시 세우는 일에 공을 들였어요.",
    rideTitle: "공부하는 동안은\n밤 기차를 타요",
    rideLead: "타이머가 객차 창이 돼요. 창밖 하늘은 지금 시각을 따라 바뀌고, 빗소리나 레일 소리를 골라 들을 수 있어요. 카메라를 켜지 않아도 혼자 앉아 있는 기분이 덜해요.",
    rideAlt: "비 내리는 밤 기차 창에 과목 이름과 남은 시간이 떠 있는 집중 화면",
    ticketTitle: "하루가 끝나면 승차권이 남아요",
    ticketLead: "다 못 했어도 달린 만큼 찍혀요. 쌓인 승차권은 월별로 모이고, 어떤 과목이 늘 예상보다 오래 걸리는지도 알려 줘요.",
    ticketAlt: "출발과 도착 시각, 정거장 수가 찍히고 도착 도장이 찍힌 승차권",
    priceTitle: "지금 있는 기능은 모두 무료예요",
    priceLead: "앞으로도 유료로 바꾸지 않아요. 광고도 없어요.",
    priceSoon: "나중에 나올 새 객차와 노선, 소리는 묶어서 팔 계획이에요. 아직 결제는 받지 않아요.",
    prices: [
      ["한 달", "2,900원"],
      ["1년", "24,000원"],
      ["시험 기간 90일", "6,900원"],
      ["평생", "39,000원"],
    ],
    priceNote: "준비 중인 가격이에요. 자동 결제가 싫으면 90일권이나 평생권만 사도 되게 할 거예요.",
    factsTitle: "쓰기 전에 궁금한 것",
    facts: [
      ["가입해야 하나요?", "아니요. 브라우저에서 바로 쓰고, 기록은 이 기기에만 저장돼요. 다른 기기에서도 이어 쓰고 싶을 때만 로그인하면 돼요."],
      ["인터넷이 끊겨도 되나요?", "네. 한 번 열어 두면 오프라인에서도 계획과 타이머가 그대로 돌아가요. 홈 화면에 설치할 수도 있어요."],
      ["폰 화면이 꺼지면요?", "공부하는 동안에는 화면이 꺼지지 않게 잡아 둬요. 다른 앱을 보는 사이 시간이 다 되면 알림으로 알려 줘요. 알림을 허용하고 앱을 닫지 않았을 때만요."],
      ["기록을 옮길 수 있나요?", "설정에서 전부 파일로 내려받고, 다른 기기에서 되살릴 수 있어요."],
    ],
    endTitle: "오늘 밤 할 것부터 정해요",
    start: "시작하기",
    intro: "1분 소개 보기",
    made: "울곽병아리가 만들었어요",
  },
  en: {
    open: "Get started",
    language: "Language",
    title: "Paste what's on the exam.\nSee the day you'll finish.",
    lead: "Your study is spread over the days you have, and every evening it tells you what comes next. When a night goes wrong, the rest is planned again.",
    tryLabel: "Try it here",
    sampleGoal: "Biology midterm",
    sampleScope: "Chapters 1-5, 1 hour\nPast papers 2 hours\nReview mistakes 90 min",
    scope: "What has to be done",
    days: "Days until the exam",
    daysValue: "{n} days",
    hours: "Study time a day",
    resultOk: "Done by {date}",
    resultOkNote: "{n} days before the exam.",
    resultShort: "{min} short",
    resultShortNote: "Add study time or cut something from the list.",
    resultEmpty: "Write what has to be done, one thing per line.",
    moreDays: "{n} more days like this",
    examDay: "Exam day",
    keepPlan: "Start with this plan",
    free: "Free, and no account needed.",
    nightTitle: "Evenings don't go to plan",
    nightLead: "Running late or losing focus? Press one button. The stations left are placed again inside your study time, and what no longer fits moves to another day.",
    nightAsk: "It's 7:40 pm and you're in the middle of maths. What happened?",
    nightTasks: ["Maths problem set", "English reading", "Chemistry report", "History dates"],
    nightUrgent: "Worksheet due tomorrow",
    eventMore: "It needs 20 more minutes",
    eventLow: "I can't focus",
    eventUrgent: "Urgent homework came up",
    nightReset: "Back to the first plan",
    nightNow: "now",
    nightTomorrow: "Moved to another day",
    survey: "We asked 29 students, and nine in ten had seen a plan fall apart. So Nocturne puts its effort into planning again, more than planning once.",
    rideTitle: "While you study,\nyou're on a night train",
    rideLead: "The timer is a carriage window. The sky outside follows the hour, and you choose what you hear: rain, rails or almost nothing. It feels less like sitting alone, and no camera is involved.",
    rideAlt: "The focus screen: a rainy night-train window with the subject and time left on the glass",
    ticketTitle: "Every night leaves a ticket",
    ticketLead: "Even an unfinished night is stamped with how far you got. Tickets collect by month, and they show which subjects always take longer than you think.",
    ticketAlt: "A ticket with departure and arrival times, station count and an arrival stamp",
    priceTitle: "Everything here today is free",
    priceLead: "It will stay free, and there are no ads.",
    priceSoon: "New carriages, routes and sounds will be sold as a pack later on. Nothing can be bought yet.",
    prices: [
      ["Month", "₩2,900"],
      ["Year", "₩24,000"],
      ["90-day exam pass", "₩6,900"],
      ["Lifetime", "₩39,000"],
    ],
    priceNote: "Planned prices in Korean won. The 90-day pass and the lifetime pass never renew by themselves.",
    factsTitle: "Before you start",
    facts: [
      ["Do I need an account?", "No. It runs in the browser and your records stay on this device. Sign in only if you want to carry on from another one."],
      ["Does it work offline?", "Yes. Once opened, the plan and the timer keep working without a connection. You can also install it on your home screen."],
      ["What if my phone goes to sleep?", "The screen is kept awake while you study. If time runs out while you're in another app, a notification tells you, as long as you allowed them and left Nocturne open."],
      ["Can I move my records?", "Yes. Settings lets you download everything as a file and restore it elsewhere."],
    ],
    endTitle: "Decide what tonight is for",
    start: "Get started",
    intro: "See the one-minute intro",
    made: "Made by 울곽병아리",
  },
  ja: {
    open: "はじめる",
    language: "言語",
    title: "試験範囲を貼り付けると\nいつ終わるかわかります",
    lead: "残りの日に勉強を割り振り、毎晩やることを順番に知らせます。予定が崩れたら、残りを組み直します。",
    tryLabel: "ここで試せます",
    sampleGoal: "生物の中間テスト",
    sampleScope: "1~5章 1時間\n過去問 2時間\n間違い直し 90分",
    scope: "終わらせること",
    days: "試験まで",
    daysValue: "{n}日",
    hours: "1日の勉強時間",
    resultOk: "{date}に終わります",
    resultOkNote: "試験の{n}日前です。",
    resultShort: "{min}足りません",
    resultShortNote: "1日の勉強時間を増やすか、範囲を減らしてみてください。",
    resultEmpty: "終わらせることを1行に1つずつ書いてください。",
    moreDays: "このペースであと{n}日",
    examDay: "試験日",
    keepPlan: "この計画ではじめる",
    free: "登録なしですぐ使えます。無料です。",
    nightTitle: "夜は予定どおりに進みません",
    nightLead: "遅れたときも、集中が切れたときも、ボタンをひとつ押すだけです。残りの駅を勉強時間の中に置き直し、入らない分は別の日に移します。",
    nightAsk: "午後7時40分、数学を解いている途中です。何が起きましたか？",
    nightTasks: ["数学の問題集", "英語の読解", "化学のレポート", "日本史の暗記"],
    nightUrgent: "明日提出のプリント",
    eventMore: "あと20分かかる",
    eventLow: "集中できない",
    eventUrgent: "急ぎの宿題が増えた",
    nightReset: "最初の予定に戻す",
    nightNow: "今",
    nightTomorrow: "別の日に移動",
    survey: "学生29人に聞いたところ、10人中9人が立てた計画が崩れたことがあると答えました。だからNocturneは、計画を立てることより立て直すことに力を入れています。",
    rideTitle: "勉強しているあいだは\n夜行列車の中です",
    rideLead: "タイマーが客車の窓になります。外の空は今の時刻に合わせて変わり、雨音やレールの音を選べます。カメラなしでも、ひとりで座っている感じがやわらぎます。",
    rideAlt: "雨の夜行列車の窓に科目名と残り時間が浮かぶ集中画面",
    ticketTitle: "一日の終わりに切符が残ります",
    ticketLead: "全部終わらなくても、進んだ分が刻まれます。切符は月ごとにたまり、いつも予想より長くかかる科目もわかります。",
    ticketAlt: "出発と到着の時刻、駅の数、到着印が入った切符",
    priceTitle: "今ある機能はすべて無料です",
    priceLead: "これからも有料にはしません。広告もありません。",
    priceSoon: "今後追加する客車・路線・音は、まとめて販売する予定です。まだ購入はできません。",
    prices: [
      ["1か月", "₩2,900"],
      ["1年", "₩24,000"],
      ["試験期間 90日", "₩6,900"],
      ["買い切り", "₩39,000"],
    ],
    priceNote: "準備中の価格（韓国ウォン）です。90日券と買い切りは自動更新されません。",
    factsTitle: "使う前に",
    facts: [
      ["登録は必要ですか？", "いいえ。ブラウザですぐ使え、記録はこの端末だけに保存されます。別の端末でも続けたいときだけログインしてください。"],
      ["オフラインでも使えますか？", "はい。一度開けば、計画もタイマーも接続なしで動きます。ホーム画面にも追加できます。"],
      ["スマホの画面が消えたら？", "勉強中は画面が消えないようにします。別のアプリを見ているあいだに時間になったら通知します。通知を許可し、アプリを閉じていない場合に限ります。"],
      ["記録を移せますか？", "設定からすべてファイルに保存し、別の端末で復元できます。"],
    ],
    endTitle: "今夜やることから決めましょう",
    start: "はじめる",
    intro: "1分の紹介を見る",
    made: "울곽병아리が作りました",
  },
  zh: {
    open: "开始使用",
    language: "语言",
    title: "粘贴考试范围\n就知道哪天能学完",
    lead: "把要学的内容分到剩下的日子里，每晚按顺序告诉你该做什么。计划被打乱时，剩下的会重新安排。",
    tryLabel: "现在就试试",
    sampleGoal: "生物期中考试",
    sampleScope: "1~5章 1小时\n历年真题 2小时\n整理错题 90分钟",
    scope: "要完成的内容",
    days: "距离考试",
    daysValue: "{n}天",
    hours: "每天学习时间",
    resultOk: "{date}学完",
    resultOkNote: "比考试早{n}天。",
    resultShort: "还差{min}",
    resultShortNote: "试试增加每天的学习时间，或减少一些内容。",
    resultEmpty: "把要完成的内容每行写一项。",
    moreDays: "这样再学{n}天",
    examDay: "考试日",
    keepPlan: "用这个计划开始",
    free: "无需注册，免费使用。",
    nightTitle: "晚上总不会按计划进行",
    nightLead: "进度慢了或注意力散了，按一个按钮就好。剩下的站点会在学习时间内重新安排，放不下的移到别的日子。",
    nightAsk: "晚上7点40分，正在做数学。发生了什么？",
    nightTasks: ["数学习题", "英语阅读", "化学报告", "历史背诵"],
    nightUrgent: "明天要交的作业",
    eventMore: "还需要20分钟",
    eventLow: "集中不了",
    eventUrgent: "多了一份急作业",
    nightReset: "回到最初的计划",
    nightNow: "现在",
    nightTomorrow: "移到别的日子",
    survey: "我们问了29名学生，十个里有九个说自己的计划乱过。所以Nocturne更用心的不是定计划，而是重新定计划。",
    rideTitle: "学习的时候\n你就在夜车上",
    rideLead: "计时器就是车窗。窗外的天空跟着当前时间变化，雨声或铁轨声可以自己选。不用开摄像头，也少一点独自坐着的感觉。",
    rideAlt: "专注画面：雨夜的车窗上显示科目和剩余时间",
    ticketTitle: "每晚结束都会留下一张车票",
    ticketLead: "没全部完成也没关系，走了多远就印多远。车票按月收集，还会告诉你哪些科目总比预想的久。",
    ticketAlt: "印有出发和到达时间、站数和到达章的车票",
    priceTitle: "现在的功能全部免费",
    priceLead: "以后也不会改成收费，也没有广告。",
    priceSoon: "将来新增的车厢、线路和声音会打包出售，目前还不能购买。",
    prices: [
      ["每月", "₩2,900"],
      ["每年", "₩24,000"],
      ["考试季90天", "₩6,900"],
      ["终身", "₩39,000"],
    ],
    priceNote: "以上为筹备中的价格（韩元）。90天票和终身票不会自动续费。",
    factsTitle: "使用之前",
    facts: [
      ["需要注册吗？", "不需要。在浏览器里直接使用，记录只保存在这台设备上。想在其他设备上继续时再登录即可。"],
      ["没有网络能用吗？", "可以。打开过一次后，计划和计时器离线也能用，还可以添加到主屏幕。"],
      ["手机息屏了怎么办？", "学习时会保持屏幕常亮。你在看别的应用时如果时间到了，会用通知提醒你，前提是允许了通知且没有关闭应用。"],
      ["记录可以转移吗？", "可以在设置里全部下载成文件，再到其他设备上恢复。"],
    ],
    endTitle: "先定下今晚要做什么",
    start: "开始使用",
    intro: "看一分钟介绍",
    made: "由 울곽병아리 制作",
  },
};

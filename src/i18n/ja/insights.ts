import type source from "../en/insights";

const insights: Partial<Record<keyof typeof source, string>> = {
  "insights.after": "{at}以降",
  "insights.bestHard": "難しいことがはかどる時間",
  "insights.fades": "集中が落ちてくる時間",
  "insights.learning": "あと数日勉強すると、集中しやすい時間がわかります。",
  "insights.longer": "+{pct}%",
  "insights.off": "記録からの学習はオフです。",
  "insights.progress": "{n}/{total}駅",
  "insights.title": "集中しやすい時間",
  "insights.turnOn": "設定",
  "insights.underestimated": "予想より時間がかかるもの",
};

export default insights;

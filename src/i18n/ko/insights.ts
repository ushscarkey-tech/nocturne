import type source from "../en/insights";

const insights: Partial<Record<keyof typeof source, string>> = {
  "insights.title": "집중 패턴",
  "insights.learning": "며칠 더 공부하면 언제 집중이 잘 되는지 알려 드려요.",
  "insights.progress": "정거장 {n}/{total}",
  "insights.bestHard": "어려운 일이 잘 되는 시간",
  "insights.fades": "집중이 흐려지는 시간",
  "insights.after": "{at} 이후",
  "insights.underestimated": "예상보다 오래 걸리는 일",
  "insights.longer": "+{pct}%",
  "insights.off": "기록에서 배우기가 꺼져 있어요.",
  "insights.turnOn": "설정",
};

export default insights;

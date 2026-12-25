import type source from "../en/insights";

const insights: Partial<Record<keyof typeof source, string>> = {
  "insights.title": "专注规律",
  "insights.learning": "再学几天，就能看出你什么时候最专注。",
  "insights.progress": "{n}/{total}站",
  "insights.bestHard": "适合做难题的时间",
  "insights.fades": "专注力开始下降",
  "insights.after": "{at}以后",
  "insights.underestimated": "比预计更花时间的任务",
  "insights.longer": "+{pct}%",
  "insights.off": "“根据记录学习”已关闭。",
  "insights.turnOn": "设置",
};

export default insights;

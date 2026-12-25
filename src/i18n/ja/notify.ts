import type source from "../en/notify";

const notify: Partial<Record<keyof typeof source, string>> = {
  "notify.arrived": "「{task}」の時間が終わりました",
  "notify.arrivedBody": "少し休んでから次の駅へ進みましょう。",
  "notify.departs": "5分後に出発します",
  "notify.platform": "{platform}番線、{at}発",
  "notify.dueToday": "今日が締め切り",
  "notify.dueTomorrow": "明日が締め切り",
  "notify.dueIn": "締め切りまであと{n}日",
  "notify.left": "「{task}」残り{min}",
};

export default notify;

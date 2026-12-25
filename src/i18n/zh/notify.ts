import type source from "../en/notify";

const notify: Partial<Record<keyof typeof source, string>> = {
  "notify.arrived": "“{task}”时间到了",
  "notify.arrivedBody": "休息一下，再去下一站。",
  "notify.departs": "5分钟后出发",
  "notify.platform": "{platform}号站台，{at}",
  "notify.dueToday": "今天截止",
  "notify.dueTomorrow": "明天截止",
  "notify.dueIn": "还有{n}天截止",
  "notify.left": "“{task}”还剩{min}",
};

export default notify;

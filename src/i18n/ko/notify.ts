import type source from "../en/notify";

const notify: Partial<Record<keyof typeof source, string>> = {
  "notify.arrived": "{task}, 도착",
  "notify.arrivedBody": "잠시 쉬는 시간",
  "notify.departs": "5분 뒤 출발",
  "notify.platform": "{platform}번 승강장 · {at}",
  "notify.dueToday": "오늘까지",
  "notify.dueTomorrow": "내일까지",
  "notify.dueIn": "{n}일 남음",
  "notify.left": "{task} · {min} 남음",
};

export default notify;

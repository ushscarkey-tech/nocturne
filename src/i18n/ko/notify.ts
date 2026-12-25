import type source from "../en/notify";

const notify: Partial<Record<keyof typeof source, string>> = {
  "notify.arrived": "{task}, 시간이 다 됐어요",
  "notify.arrivedBody": "잠깐 쉬고 다음 정거장으로 가요.",
  "notify.departs": "5분 뒤 출발",
  "notify.platform": "{platform}번 승강장 · {at}",
  "notify.dueToday": "오늘까지",
  "notify.dueTomorrow": "내일까지",
  "notify.dueIn": "{n}일 남음",
  "notify.left": "{task} · {min} 남음",
};

export default notify;

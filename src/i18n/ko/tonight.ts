import type source from "../en/tonight";

const tonight: Partial<Record<keyof typeof source, string>> = {
  "tonight.serviceLabel": "오늘 공부 시간",
  "tonight.next": "다음",
  "tonight.left": "{min} 남음",
  "tonight.finalArrival": "{at}에 모두 끝나요",
  "tonight.now": "지금",
  "tonight.complete": "오늘 밤 공부를 마쳤어요.",
  "tonight.arrive": "{at} 도착",
  "tonight.viewTicket": "오늘 밤 승차권",
  "tonight.emptyLine": "아직 할 일이 없어요. 목표를 하나 정하면 오늘 할 몫부터 짜 드려요.",
  "tonight.addTask": "할 일 추가",
  "tonight.sample": "예시로 둘러보기",
  "tonight.needService": "언제 공부할 수 있는지 먼저 알려 주세요.",
  "tonight.setService": "공부 시간 정하기",
  "tonight.noServiceSpread": "오늘은 공부 시간이 없어요.",
  "tonight.addTimeToday": "오늘 시간 추가",
  "tonight.serviceEnded": "오늘 공부 시간이 끝났어요.",
  "tonight.adjustService": "공부 시간 바꾸기",
  "tonight.nothingDue": "오늘 해야 할 일은 없어요.",
  "tonight.pullForward": "내일 할 일 당겨 하기",
  "tonight.pastDeadline": "마감 지남",
  "tonight.wasDue": "{date}까지였어요. {min} 남음",
  "tonight.serviceTime": "공부 시간",
};

export default tonight;

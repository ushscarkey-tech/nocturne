import type source from "../en/service";

const service: Partial<Record<keyof typeof source, string>> = {
  "service.title": "공부 시간",
  "service.nextSevenDays": "앞으로 7일 동안 {min}",
  "service.everyWeek": "매주",
  "service.addWindow": "시간 추가",
  "service.noService": "쉼",
  "service.windowLabel": "{day} {start}~{end}{paused}",
  "service.addWindowOnDay": "{day}에 시간 추가",
  "service.oneOffChanges": "특정 날짜만",
  "service.extra": "추가",
  "service.extraTime": "하루 더 공부하기",
  "service.blockTime": "하루 비우기",
  "service.chooseAtLeastOneDay": "요일을 하나 이상 골라 주세요.",
  "service.editService": "공부 시간 편집",
  "service.addService": "공부 시간 추가",
  "service.day": "요일",
  "service.days": "요일",
  "service.daysLabel": "요일",
  "service.running": "사용 중",
  "service.paused": ", 꺼 둠",
  "service.date": "날짜",
  "service.from": "시작",
  "service.until": "종료",
  "service.problemMissing": "시작과 종료 시간을 모두 입력해 주세요.",
  "service.problemOrder": "종료 시간은 시작 시간보다 늦어야 해요.",
  "service.problemLate": "새벽 4시 전에 끝나야 해요.",
  "service.problemShort": "{n}분보다 길어야 해요.",
};

export default service;

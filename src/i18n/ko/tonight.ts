import type source from "../en/tonight";

const tonight: Partial<Record<keyof typeof source, string>> = {
  "tonight.addTask": "할 일 추가",
  "tonight.sample": "예시로 둘러보기",
  "tonight.pullForward": "내일 할 일 당겨 하기",
  "tonight.pastDeadline": "마감 지남",
  "tonight.serviceTime": "공부 시간",
};

export default tonight;

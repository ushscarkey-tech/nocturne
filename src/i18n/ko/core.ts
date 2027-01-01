import type source from "../en/core";

const core: Partial<Record<keyof typeof source, string>> = {
  "change.headline": "노선 변경",
  "change.lowFocus": "가벼운 것부터. 다음은 {task}.",
  "change.signalSharp": "또렷할 때 {task} 먼저.",
  "change.signalLow": "짧게 나눠 갑니다. 다음은 {task}.",
  "change.rebalanced": "순서 변경",
  "change.lateStart": "{at} 출발",
  "change.finishEarly": "뒤 정거장이 앞당겨짐",
  "change.moreTime": "뒤 정거장이 밀림",
  "change.skip": "오늘은 통과",
  "change.next": "다음은 {task}.",
  "change.history": "{at}쯤 집중이 잘 되는 편, {task} 먼저",
  "change.returned": "{task} 남은 {min}, {at}에 이어서",
  "change.returnedLater": "{task} 남은 {min}, 다른 날에 이어서",
  "change.rests": "{task}, 오늘은 쉼",
  "change.deferred": "{task} {min}, 다른 날로",
  "change.joins": "{task} {min}, {at}에 추가",
  "arrival.stays": "종착 {at} 그대로",
  "arrival.ahead": "종착 {at}, 더 빨라짐",
  "arrival.later": "종착 {at}",
  "arrival.none": "오늘 정거장 끝",
};

export default core;

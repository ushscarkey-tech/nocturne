import type source from "../en/core";

const core: Partial<Record<keyof typeof source, string>> = {
  "change.headline": "노선을 다시 짰어요",
  "change.lowFocus": "가벼운 것부터. 다음은 {task}.",
  "change.signalSharp": "또렷할 때 {task} 먼저.",
  "change.signalLow": "짧게 나눠 갑니다. 다음은 {task}.",
  "change.rebalanced": "순서를 바꿨어요.",
  "change.lateStart": "{at}에 출발했어요.",
  "change.finishEarly": "일찍 끝나 뒤 정거장이 당겨졌어요.",
  "change.moreTime": "뒤 정거장이 조금 밀렸어요.",
  "change.skip": "오늘은 건너뛰어요.",
  "change.next": "다음은 {task}.",
  "change.history": "{at}쯤 어려운 일이 잘 되던데요. {task} 먼저 해요.",
  "change.returned": "{task} 남은 {min}은 {at}에 이어서 해요.",
  "change.returnedLater": "{task} 남은 {min}은 다른 날에 이어서 해요.",
  "change.rests": "{task}, 오늘은 쉬어요.",
  "change.deferred": "{task} {min}은 다른 날로 옮겼어요.",
  "change.joins": "{task} {min}, {at}에 들어왔어요.",
  "arrival.stays": "끝나는 시각은 그대로 {at}이에요.",
  "arrival.ahead": "{at}에 끝나요. 더 빨라졌어요.",
  "arrival.later": "{at}에 끝나요.",
  "arrival.none": "오늘 할 정거장은 끝났어요.",
};

export default core;

import type source from "../en/core";

const core: Partial<Record<keyof typeof source, string>> = {
  "change.headline": "路线已重新安排",
  "change.lowFocus": "先做轻松的，下一项是“{task}”。",
  "change.signalSharp": "趁现在清醒，先做“{task}”。",
  "change.signalLow": "先分成小段来做，下一项是“{task}”。",
  "change.rebalanced": "顺序已调整。",
  "change.lateStart": "{at}出发。",
  "change.finishEarly": "提前完成，后面的站点已提前。",
  "change.moreTime": "后面的站点稍微推后。",
  "change.skip": "今晚跳过。",
  "change.next": "下一项是“{task}”。",
  "change.history": "你在{at}左右做难题通常更顺，所以先做“{task}”。",
  "change.returned": "“{task}”剩下的{min}在{at}继续。",
  "change.returnedLater": "“{task}”剩下的{min}改天继续。",
  "change.rests": "“{task}”今晚休息。",
  "change.deferred": "“{task}”（{min}）已移到其他日子。",
  "change.joins": "“{task}”（{min}）已加入，{at}开始。",
  "arrival.stays": "结束时间不变，仍是{at}。",
  "arrival.ahead": "{at}结束，比之前更早。",
  "arrival.later": "{at}结束。",
  "arrival.none": "今晚的站点都结束了。",
};

export default core;

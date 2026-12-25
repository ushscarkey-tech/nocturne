import type source from "../en/core";

const core: Partial<Record<keyof typeof source, string>> = {
  "change.headline": "ルートを組み直しました",
  "change.lowFocus": "軽いものから始めます。次は「{task}」です。",
  "change.signalSharp": "すっきりしているうちに「{task}」を先にします。",
  "change.signalLow": "しばらく短く区切ります。次は「{task}」です。",
  "change.rebalanced": "順番を入れ替えました。",
  "change.lateStart": "{at}に出発します。",
  "change.finishEarly": "早く終わったので、後の駅を繰り上げました。",
  "change.moreTime": "後の駅が少し遅くなります。",
  "change.skip": "今夜はスキップします。",
  "change.next": "次は「{task}」です。",
  "change.history": "{at}ごろは難しいことがはかどりやすいので、「{task}」を先にします。",
  "change.returned": "「{task}」の残り{min}は{at}に続きをします。",
  "change.returnedLater": "「{task}」の残り{min}は別の日に続きをします。",
  "change.rests": "「{task}」は今夜お休みです。",
  "change.deferred": "「{task}」（{min}）を別の日に移しました。",
  "change.joins": "「{task}」（{min}）を{at}に追加しました。",
  "arrival.stays": "終わる時刻は{at}のままです。",
  "arrival.ahead": "{at}に終わります。前より早くなりました。",
  "arrival.later": "{at}に終わります。",
  "arrival.none": "今夜の駅はもうありません。",
};

export default core;

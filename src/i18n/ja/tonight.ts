import type source from "../en/tonight";

const tonight: Partial<Record<keyof typeof source, string>> = {
  "tonight.addTask": "タスクを追加",
  "tonight.addTimeToday": "今日の時間を追加",
  "tonight.adjustService": "勉強時間を変更",
  "tonight.arrive": "{at}着",
  "tonight.complete": "今夜の勉強が終わりました。",
  "tonight.emptyLine": "タスクはまだありません。目標をひとつ決めると、今夜の分から計画します。",
  "tonight.finalArrival": "{at}にすべて終わります",
  "tonight.left": "残り{min}",
  "tonight.needService": "まず、勉強できる時間を決めてください。",
  "tonight.next": "次",
  "tonight.noServiceSpread": "今日は勉強時間がありません。",
  "tonight.nothingDue": "今日やるべきことはありません。",
  "tonight.now": "今",
  "tonight.pastDeadline": "締め切り超過",
  "tonight.pullForward": "明日の分を先に進める",
  "tonight.sample": "サンプルで試してみる",
  "tonight.serviceEnded": "今日の勉強時間は終わりました。",
  "tonight.serviceLabel": "今夜の勉強時間",
  "tonight.serviceTime": "勉強時間",
  "tonight.setService": "勉強時間を決める",
  "tonight.viewTicket": "今夜の乗車券",
  "tonight.wasDue": "締め切りは{date}でした。残り{min}",
};

export default tonight;

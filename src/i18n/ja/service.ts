import type source from "../en/service";

const service: Partial<Record<keyof typeof source, string>> = {
  "service.addService": "勉強時間を追加",
  "service.addWindow": "時間を追加",
  "service.addWindowOnDay": "{day}に時間を追加",
  "service.blockTime": "1日休みにする",
  "service.chooseAtLeastOneDay": "曜日を1つ以上選んでください。",
  "service.day": "曜日",
  "service.days": "曜日",
  "service.daysLabel": "曜日",
  "service.editService": "勉強時間を編集",
  "service.everyWeek": "毎週",
  "service.extra": "追加",
  "service.extraTime": "1日だけ多く勉強する",
  "service.nextSevenDays": "これから7日間で{min}",
  "service.noService": "休み",
  "service.oneOffChanges": "特定の日だけ",
  "service.paused": "、オフ",
  "service.running": "オン",
  "service.title": "勉強時間",
  "service.windowLabel": "{day} {start}から{end}{paused}",
  "service.date": "日付",
  "service.from": "開始",
  "service.until": "終了",
  "service.problemMissing": "開始と終了の時刻を両方入力してください。",
  "service.problemOrder": "終了は開始より後の時刻にしてください。",
  "service.problemLate": "4:00までに終わるようにしてください。",
  "service.problemShort": "{n}分以上にしてください。",
};

export default service;

import type source from "../en/tonight";

const tonight: Partial<Record<keyof typeof source, string>> = {
  "tonight.addTask": "タスクを追加",
  "tonight.pastDeadline": "締め切り超過",
  "tonight.pullForward": "明日の分を先に進める",
  "tonight.sample": "サンプルで試してみる",
  "tonight.serviceTime": "勉強時間",
};

export default tonight;

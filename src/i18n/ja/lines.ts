import type source from "../en/lines";

const lines: Partial<Record<keyof typeof source, string>> = {
  "lines.attach": "追加",
  "lines.attachTasks": "既存のタスクを追加",
  "lines.back": "目標",
  "lines.deleteInfo": "タスクは削除されず、タスク一覧に残ります。",
  "lines.deleteLine": "削除",
  "lines.deleteQuestion": "この目標を削除しますか？",
  "lines.detach": "外す",
  "lines.editLine": "目標を編集",
  "lines.keepIt": "そのままにする",
  "lines.lineName": "名前",
  "lines.nameRequired": "目標の名前を入力してください。",
  "lines.newLine": "新しい目標",
  "lines.newTask": "新しいタスク",
  "lines.noAttach": "追加できるタスクはありません。",
  "lines.noLines": "試験や課題をひとつ決めて、終わらせることを書いてください。残りの日に割り振り、いつ終わるかをお知らせします。",
  "lines.notes": "メモ",
  "lines.onThisLine": "この目標に入っているタスク",
  "lines.progress": "進み具合",
  "lines.targetDate": "日付",
  "lines.targetDateHint": "試験の日、または提出する日です。",
  "lines.tasksOnThisLine": "タスク",
  "lines.title": "目標",
  "lines.namePlaceholder": "生物の中間テスト",
  "lines.lineGone": "この目標はありません。削除された可能性があります。",
};

export default lines;

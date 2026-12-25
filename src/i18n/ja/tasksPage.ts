import type source from "../en/tasksPage";

const tasksPage: Partial<Record<keyof typeof source, string>> = {
  "tasksPage.completed": "完了",
  "tasksPage.empty": "タスクはまだありません。上に文章で書くと、締め切りと時間を読み取ります。",
  "tasksPage.inbox": "時間が未設定",
  "tasksPage.inboxHint": "かかる時間を入れると計画に入ります。",
  "tasksPage.newTask": "新しいタスク",
  "tasksPage.someday": "いつか",
  "tasksPage.somedayHint": "締め切りのないタスクです。時間が余ったときだけ入れます。",
  "tasksPage.title": "タスク",
  "tasksPage.today": "今日",
  "tasksPage.upcoming": "これから",
};

export default tasksPage;

import type source from "../en/tasksPage";

const tasksPage: Partial<Record<keyof typeof source, string>> = {
  "tasksPage.completed": "完了",
  "tasksPage.inbox": "時間が未設定",
  "tasksPage.newTask": "新しいタスク",
  "tasksPage.someday": "いつか",
  "tasksPage.today": "今日",
  "tasksPage.upcoming": "これから",
};

export default tasksPage;

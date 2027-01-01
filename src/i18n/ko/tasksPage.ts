import type source from "../en/tasksPage";

const tasksPage: Partial<Record<keyof typeof source, string>> = {
  "tasksPage.newTask": "새 할 일",
  "tasksPage.inbox": "시간을 안 정한 일",
  "tasksPage.today": "오늘",
  "tasksPage.upcoming": "예정",
  "tasksPage.someday": "언젠가",
  "tasksPage.completed": "완료",
};

export default tasksPage;

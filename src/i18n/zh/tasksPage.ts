import type source from "../en/tasksPage";

const tasksPage: Partial<Record<keyof typeof source, string>> = {
  "tasksPage.newTask": "新任务",
  "tasksPage.inbox": "未设时间",
  "tasksPage.today": "今天",
  "tasksPage.upcoming": "接下来",
  "tasksPage.someday": "以后再说",
  "tasksPage.completed": "已完成",
};

export default tasksPage;

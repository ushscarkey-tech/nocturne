import type source from "../en/tasksPage";

const tasksPage: Partial<Record<keyof typeof source, string>> = {
  "tasksPage.title": "任务",
  "tasksPage.newTask": "新任务",
  "tasksPage.empty": "还没有任务。在上面用一句话写下来，会自动识别截止日期和时间。",
  "tasksPage.inbox": "未设时间",
  "tasksPage.inboxHint": "填上所需时间，就会排进计划。",
  "tasksPage.today": "今天",
  "tasksPage.upcoming": "接下来",
  "tasksPage.someday": "以后再说",
  "tasksPage.somedayHint": "没有截止日期，有空余时间才会安排。",
  "tasksPage.completed": "已完成",
};

export default tasksPage;

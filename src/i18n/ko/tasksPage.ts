import type source from "../en/tasksPage";

const tasksPage: Partial<Record<keyof typeof source, string>> = {
  "tasksPage.title": "할 일",
  "tasksPage.newTask": "새 할 일",
  "tasksPage.empty": "아직 할 일이 없어요. 위에 문장으로 적으면 마감과 시간을 알아서 읽어요.",
  "tasksPage.inbox": "시간을 안 정한 일",
  "tasksPage.inboxHint": "걸리는 시간을 넣으면 계획에 들어가요.",
  "tasksPage.today": "오늘",
  "tasksPage.upcoming": "예정",
  "tasksPage.someday": "언젠가",
  "tasksPage.somedayHint": "마감이 없는 일이에요. 시간이 남을 때만 넣어요.",
  "tasksPage.completed": "완료",
};

export default tasksPage;

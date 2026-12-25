import type source from "../en/lines";

const lines: Partial<Record<keyof typeof source, string>> = {
  "lines.title": "目标",
  "lines.newLine": "新目标",
  "lines.noLines": "选一场考试或一份作业，写下要完成的内容。会分配到剩下的日子里，并告诉你什么时候完成。",
  "lines.progress": "进度",
  "lines.tasksOnThisLine": "任务",
  "lines.attach": "添加",
  "lines.attachTasks": "添加已有任务",
  "lines.newTask": "新任务",
  "lines.editLine": "编辑目标",
  "lines.deleteQuestion": "删除这个目标？",
  "lines.deleteInfo": "任务不会被删除，仍会留在任务列表里。",
  "lines.keepIt": "保留",
  "lines.deleteLine": "删除",
  "lines.noAttach": "没有可添加的任务。",
  "lines.onThisLine": "已在目标中的任务",
  "lines.detach": "移出",
  "lines.lineName": "名称",
  "lines.targetDate": "日期",
  "lines.targetDateHint": "考试当天，或提交的日期。",
  "lines.notes": "备注",
  "lines.nameRequired": "请填写目标名称。",
  "lines.back": "目标",
  "lines.namePlaceholder": "生物期中考试",
  "lines.lineGone": "没有这个目标，可能已被删除。",
};

export default lines;

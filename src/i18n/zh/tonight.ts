import type source from "../en/tonight";

const tonight: Partial<Record<keyof typeof source, string>> = {
  "tonight.addTask": "添加任务",
  "tonight.sample": "用示例看看",
  "tonight.pullForward": "提前做明天的任务",
  "tonight.pastDeadline": "已过截止日期",
  "tonight.serviceTime": "学习时间",
};

export default tonight;

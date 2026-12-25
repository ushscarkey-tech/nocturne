import type source from "../en/tonight";

const tonight: Partial<Record<keyof typeof source, string>> = {
  "tonight.serviceLabel": "今晚的学习时间",
  "tonight.next": "下一项",
  "tonight.left": "还剩{min}",
  "tonight.finalArrival": "{at}全部结束",
  "tonight.now": "现在",
  "tonight.complete": "今晚的学习完成了。",
  "tonight.arrive": "{at}到达",
  "tonight.viewTicket": "今晚的车票",
  "tonight.emptyLine": "还没有任务。定一个目标，就会先安排今晚要做的部分。",
  "tonight.addTask": "添加任务",
  "tonight.sample": "用示例看看",
  "tonight.needService": "请先设定你能学习的时间。",
  "tonight.setService": "设定学习时间",
  "tonight.noServiceSpread": "今天没有学习时间。",
  "tonight.addTimeToday": "添加今天的时间",
  "tonight.serviceEnded": "今天的学习时间已结束。",
  "tonight.adjustService": "修改学习时间",
  "tonight.nothingDue": "今天没有必须做的事。",
  "tonight.pullForward": "提前做明天的任务",
  "tonight.pastDeadline": "已过截止日期",
  "tonight.wasDue": "截止日期是{date}，还剩{min}",
  "tonight.serviceTime": "学习时间",
};

export default tonight;

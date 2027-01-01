import type source from "../en/service";

const service: Partial<Record<keyof typeof source, string>> = {
  "service.title": "学习时间",
  "service.nextSevenDays": "接下来7天共{min}",
  "service.everyWeek": "每周",
  "service.addWindow": "添加时间",
  "service.noService": "休息",
  "service.windowLabel": "{day} {start}至{end}{paused}",
  "service.addWindowOnDay": "在{day}添加时间",
  "service.oneOffChanges": "特定日期",
  "service.extra": "加时",
  "service.extraTime": "某天多学一会儿",
  "service.blockTime": "某天休息",
  "service.chooseAtLeastOneDay": "请至少选择一天。",
  "service.editService": "编辑学习时间",
  "service.addService": "添加学习时间",
  "service.day": "星期",
  "service.days": "星期",
  "service.daysLabel": "星期",
  "service.running": "启用",
  "service.paused": "，已关闭",
  "service.date": "日期",
  "service.from": "开始",
  "service.until": "结束",
  "service.problemMissing": "请填写开始和结束时间。",
  "service.problemOrder": "结束时间必须晚于开始时间。",
  "service.problemLate": "必须在凌晨4:00前结束。",
  "service.problemShort": "至少需要{n}分钟。",
};

export default service;

import type source from "../en/onboarding";

const onboarding: Partial<Record<keyof typeof source, string>> = {
  "onboarding.language": "语言",
  "onboarding.whenQ": "你什么时候可以学习？",
  "onboarding.weekdays": "工作日",
  "onboarding.everyDay": "每天",
  "onboarding.presetEvening": "晚上",
  "onboarding.presetSplit": "放学后",
  "onboarding.presetLate": "深夜",
  "onboarding.skip": "跳过",
  "onboarding.sample": "先用示例看看",
  "onboarding.next": "下一步",
  "onboarding.whenHint": "只在这段时间里安排计划。以后可以按星期分别调整。",
};

export default onboarding;

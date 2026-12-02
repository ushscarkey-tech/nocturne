import type source from "../en/errors";

const errors: Partial<Record<keyof typeof source, string>> = {
  "errors.eyebrow": "信号故障",
  "errors.title": "出了点问题",
  "errors.body": "页面意外中断了。重新加载通常就能恢复。",
  "errors.reload": "重新加载",
  "errors.backToTonight": "返回今晚",
  "errors.code": "错误代码 {code}",
  "errors.notFoundEyebrow": "没有这个站台",
  "errors.notFoundTitle": "这个页面不在线路上",
  "errors.notFoundBody": "地址可能输错了，或页面已经移走。",
};

export default errors;

import type source from "../en/errors";

const errors: Partial<Record<keyof typeof source, string>> = {
  "errors.title": "出了点问题",
  "errors.body": "页面遇到意外问题，重新加载通常就能恢复。",
  "errors.reload": "重新加载",
  "errors.backToTonight": "返回今晚",
  "errors.code": "错误代码 {code}",
  "errors.notFoundTitle": "找不到页面",
  "errors.notFoundBody": "地址可能有误，或者页面已经移走。",
};

export default errors;

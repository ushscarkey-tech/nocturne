import type source from "../en/errors";

const errors: Partial<Record<keyof typeof source, string>> = {
  "errors.title": "문제가 생겼어요",
  "errors.body": "화면에 예상치 못한 문제가 생겼어요. 새로고침하면 대부분 다시 돌아와요.",
  "errors.reload": "새로고침",
  "errors.backToTonight": "오늘 밤으로 돌아가기",
  "errors.code": "오류 코드 {code}",
};

export default errors;

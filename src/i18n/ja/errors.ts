import type source from "../en/errors";

const errors: Partial<Record<keyof typeof source, string>> = {
  "errors.title": "問題が発生しました",
  "errors.body": "画面で予期しない問題が発生しました。再読み込みすると、たいてい直ります。",
  "errors.reload": "再読み込み",
  "errors.backToTonight": "今夜に戻る",
  "errors.code": "エラーコード {code}",
  "errors.notFoundTitle": "ページが見つかりません",
  "errors.notFoundBody": "アドレスが間違っているか、ページが移動した可能性があります。",
};

export default errors;

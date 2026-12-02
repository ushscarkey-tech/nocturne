import type source from "../en/errors";

const errors: Partial<Record<keyof typeof source, string>> = {
  "errors.eyebrow": "信号トラブル",
  "errors.title": "問題が起きました",
  "errors.body": "画面が予期せず止まりました。再読み込みすると、たいてい元に戻ります。",
  "errors.reload": "再読み込み",
  "errors.backToTonight": "今夜に戻る",
  "errors.code": "エラーコード {code}",
  "errors.notFoundEyebrow": "存在しないホーム",
  "errors.notFoundTitle": "このページは路線にありません",
  "errors.notFoundBody": "アドレスの入力ミスか、ページが移動した可能性があります。",
};

export default errors;

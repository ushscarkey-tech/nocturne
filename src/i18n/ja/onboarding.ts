import type source from "../en/onboarding";

const onboarding: Partial<Record<keyof typeof source, string>> = {
  "onboarding.everyDay": "毎日",
  "onboarding.language": "言語",
  "onboarding.next": "次へ",
  "onboarding.presetEvening": "夕方から夜",
  "onboarding.presetLate": "夜遅く",
  "onboarding.presetSplit": "放課後",
  "onboarding.sample": "まずサンプルで試してみる",
  "onboarding.skip": "スキップ",
  "onboarding.weekdays": "平日",
  "onboarding.whenQ": "いつ勉強できますか？",
  "onboarding.whenHint": "この時間の中だけで計画します。曜日ごとの時間は、あとで変えられます。",
};

export default onboarding;

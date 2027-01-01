import type source from "../en/onboarding";

const onboarding: Partial<Record<keyof typeof source, string>> = {
  "onboarding.language": "言語",
  "onboarding.next": "次へ",
  "onboarding.presetEvening": "夕方から夜",
  "onboarding.presetLate": "夜遅く",
  "onboarding.presetSplit": "放課後",
  "onboarding.sample": "まずサンプルで試してみる",
  "onboarding.skip": "スキップ",
  "onboarding.whenQ": "いつ勉強できますか？",
};

export default onboarding;

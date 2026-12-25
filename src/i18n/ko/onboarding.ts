import type source from "../en/onboarding";

const onboarding: Partial<Record<keyof typeof source, string>> = {
  "onboarding.language": "언어",
  "onboarding.whenQ": "언제 공부할 수 있나요?",
  "onboarding.weekdays": "평일",
  "onboarding.everyDay": "매일",
  "onboarding.presetEvening": "저녁",
  "onboarding.presetSplit": "방과 후",
  "onboarding.presetLate": "늦은 밤",
  "onboarding.skip": "건너뛰기",
  "onboarding.sample": "예시로 먼저 둘러보기",
  "onboarding.next": "다음",
  "onboarding.whenHint": "이 시간 안에서만 계획해요. 나중에 요일마다 다르게 바꿀 수 있어요.",
};

export default onboarding;

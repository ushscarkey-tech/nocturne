import type source from "../en/lines";

const lines: Partial<Record<keyof typeof source, string>> = {
  "lines.title": "목표",
  "lines.newLine": "새 목표",
  "lines.noLines": "시험이나 과제를 하나 정하고 끝내야 할 것을 적어 보세요. 남은 날에 나눠 담고, 언제 끝나는지 알려 드려요.",
  "lines.progress": "진행도",
  "lines.tasksOnThisLine": "할 일",
  "lines.attach": "넣기",
  "lines.attachTasks": "있는 할 일 넣기",
  "lines.newTask": "새 할 일",
  "lines.editLine": "목표 편집",
  "lines.deleteQuestion": "이 목표를 삭제할까요?",
  "lines.deleteInfo": "할 일은 지워지지 않고 할 일 목록에 남아요.",
  "lines.keepIt": "그대로 두기",
  "lines.deleteLine": "삭제",
  "lines.noAttach": "넣을 수 있는 할 일이 없어요.",
  "lines.onThisLine": "지금 들어 있는 할 일",
  "lines.detach": "빼기",
  "lines.lineName": "이름",
  "lines.targetDate": "날짜",
  "lines.targetDateHint": "시험 날이나 제출하는 날이에요.",
  "lines.notes": "메모",
  "lines.nameRequired": "목표 이름을 적어 주세요.",
  "lines.back": "목표",
  "lines.namePlaceholder": "생명과학 중간고사",
  "lines.lineGone": "없는 목표예요. 삭제했을 수 있어요.",
};

export default lines;

import raw from "../cosmetology-zh.json";

export type Question = {
  id: string;
  section: string;
  question: string;
  options: string[];
  answer: number;
  note?: string;
};

// Only the display fields and grading information are used by the quiz.
export const questions: Question[] = raw.questions
  .filter((q) => q.graded === true)
  .map(({ id, section, question, options, answer, note }) => {
    if (!answer || !Number.isInteger(answer) || answer > options.length || answer < 1)
      throw new Error(`题目 ${id} 的答案超出范围`);
    return { id, section, question, options, answer, note };
  });

export const byId = new Map(questions.map((q) => [q.id, q]));
const labels: Record<string, string> = {
  "1.1": "人体生理", "1.2": "头发生理", "1.3": "美发器材",
  "1.4": "头发洗护", "1.5": "头发烫染", "1.6": "剪发",
  "1.7": "烫发", "1.8": "染发", "1.9": "化妆品",
  "1.10": "公共卫生", "1.11": "指甲修护", "1.12": "基本美颜",
  "1.13": "假发应用",
};

export const sections = raw.sections.map(({ id, title }) => ({
  id, title: labels[id] ?? title,
  ids: questions.filter((q) => q.section === id).map((q) => q.id),
})).filter(({ ids }) => ids.length > 0);

export function sectionName(id: string) {
  return sections.find((s) => s.id === id)?.title ?? "分类练习";
}

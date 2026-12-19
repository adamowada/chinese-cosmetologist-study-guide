import raw from "../cosmetology-zh.json";
import supplement from "../washington-supplement.json";

export const { topics, forms, diagnostic, mock, studyCards, glossary, practical } = supplement;
export type Topic = keyof typeof topics;
export const topicCodes = Object.keys(topics) as Topic[];
export type Domain = "science" | "services";
export function domainFor(topic: Topic): Domain {
  return topic.startsWith("S") ? "science" : "services";
}
export const sources: Record<string, {title: string; url: string}> = { ...raw.sources, ...supplement.sources };
export type ArchiveRow = typeof raw.questions[number];
export type Question = {
  id: string; section: string; question: string; options: string[]; answer: number;
  answerText: string; note?: string; graded: true; origin: "pdf" | "new"; status: string;
  topic?: Topic; domain?: Domain; questionEn?: string; optionsEn?: string[];
  page?: number; sources: string[]; bankRefs?: ArchiveRow["bankRefs"]; sourceDetail?: string;
};

type Input = ArchiveRow | typeof supplement.newQuestions[number];
export function eligible<T extends Input>(q: T): q is T & { answer: number; graded: true; answerText: string } {
  return q.graded === true && !("duplicateOf" in q && q.duplicateOf)
    && typeof q.answer === "number" && Number.isInteger(q.answer) && q.answer >= 1
    && q.answer <= q.options.length && q.options[q.answer - 1] === q.answerText;
}

const membership = new Map<string, Topic>();
for (const topic of topicCodes) {
  for (const id of supplement.pdfIdsByTopic[topic]) membership.set(id, topic);
}

export const questions: Question[] = raw.questions.filter(eligible).map((q) => {
  const topic = membership.get(q.id);
  return { ...q, origin: "pdf", topic, domain: topic && domainFor(topic) };
});
const additions: Question[] = supplement.newQuestions.filter(eligible).map((q) => {
  const topic = q.topic as Topic;
  if (!topics[topic] || domainFor(topic) !== q.domain || q.optionsEn.length !== q.options.length
    || q.optionsEn[q.answer - 1] !== q.answerTextEn) throw Error(q.id);
  return { ...q, topic, origin: "new", domain: domainFor(topic) };
});
export const byId = new Map([...questions, ...additions].map((q) => [q.id, q]));
export const waQuestions = [...byId.values()].filter((q) => q.topic);
export const archive = new Map(raw.questions.map((q) => [q.id, q]));
export const audit = Object.values(supplement.auditGroups).flatMap((group) =>
  group.ids.map((id) => ({ row: archive.get(id)!, group }))).sort((a,b) => a.row.page - b.row.page);

if (byId.size !== 655 || waQuestions.length !== 335 || audit.some(({row}) => byId.has(row.id)))
  throw Error("題庫資料不一致");
for (const form of forms) {
  const counted = form.questionIds.filter((id) => !form.pilotIds.includes(id));
  if (new Set(form.questionIds).size !== 110 || form.questionIds.length !== 110 ||
      !form.questionIds.every((id) => byId.get(id)?.topic) ||
      new Set(form.pilotIds).size !== 10 || form.pilotIds.length !== 10 ||
      counted.length !== 100 || counted.filter((id) => byId.get(id)?.domain === "science").length !== 45)
    throw Error("試卷資料不一致");
}

const labels: Record<string, string> = {
  "1.1": "人體生理", "1.2": "頭髮生理", "1.3": "美髮器材",
  "1.4": "頭髮洗護", "1.5": "頭髮燙染", "1.6": "剪髮",
  "1.7": "燙髮", "1.8": "染髮", "1.9": "化妝品",
  "1.10": "公共衛生", "1.11": "指甲修護", "1.12": "基本美顏",
  "1.13": "假髮應用",
};

export const sections = raw.sections.map(({ id, title }) => ({
  id, title: labels[id] ?? title,
  ids: questions.filter((q) => q.section === id).map((q) => q.id),
})).filter(({ ids }) => ids.length > 0);

export function sectionName(id: string) {
  if (id.startsWith("WA.")) return topics[id.slice(3) as Topic];
  return sections.find((s) => s.id === id)?.title ?? "分類練習";
}

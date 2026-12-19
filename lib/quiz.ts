import { byId, questions, sectionName, sections, forms, diagnostic, topicCodes, domainFor, waQuestions, type Topic } from "./bank";

export const EXAM_SIZE = 110;
export const EXAM_MINUTES = 90;
export const LEGACY_KEY = "meiyan:v1";
export const STORAGE_KEY = "meiyan:v2";
export const TAGS = ["觀念不清", "術語不熟", "看錯題目"] as const;
export type Tag = typeof TAGS[number];
export type Language = "中文" | "English" | "中英對照";

export const FONT_SIZES = ["标准", "大", "特大"] as const;
export type FontSize = typeof FONT_SIZES[number];
export interface Settings {
  count: number;
  minutes: number | null;
  sectionIds: string[];
  feedback: "immediate" | "after";
}
export type Preferences = { settings: Settings; fontSize: FontSize };

export function defaults(): Preferences {
  return {
    settings: { count: 25, minutes: null, sectionIds: sections.map((s) => s.id), feedback: "immediate" },
    fontSize: "标准",
  };
}

export function questionPool(sectionIds: string[]) {
  return sections.filter((section) => sectionIds.includes(section.id)).flatMap((section) => section.ids);
}

export function suggestedMinutes(count: number) {
  return Math.ceil(count * EXAM_MINUTES / EXAM_SIZE);
}

export const MAX_MINUTES = 999;
export function validSettings(settings?: Settings): settings is Settings {
  if (!settings) return false;
  const { count, minutes, sectionIds, feedback } = settings;
  return Array.isArray(sectionIds) && new Set(sectionIds).size === sectionIds.length
    && sectionIds.every((id) => sections.some((s) => s.id === id))
    && Number.isInteger(count) && count > 0 && count <= questionPool(sectionIds).length
    && (minutes === null || (Number.isInteger(minutes) && minutes > 0 && minutes <= MAX_MINUTES))
    && (feedback === "immediate" || feedback === "after");
}

type Mode = "exam" | "practice" | "retry" | "topic" | "related" | "mock" | "diagnostic";
type Answers = Record<string, number>;
interface PaperState {
  attemptId: string;
  form?: string;
  pilotIds?: string[];
  language?: Language;
  prior?: number;
  round?: number;
  visited: string[];
  ids: string[];
  index: number;
  answers: Answers;
  flags: string[];
  startedAt: number;
  deadline: number | null;
}
type StandardSession = PaperState & { mode: Mode; settings?: never; fontSize?: FontSize };
type CustomSession = PaperState & Preferences & { mode: "custom" };
export type Session = StandardSession | CustomSession;
export type Result = Session & {
  finishedAt: number;
  expired: boolean;
  // Freeze the grading basis in paper order. Never recalculate a historical key.
  keys: number[];
  topicOrder: (Topic | null)[];
  final: ReturnType<typeof score>;
};
export interface Progress {
  version: 2;
  tasks: number[];
  tags: Record<string, Tag>;
  blanks: string[];
  seen: string[];
  // Missing on first use and legacy saves. Null means the user opted out.
  preferences?: Preferences | null;
  active: Session | null;
  wrong: Answers;
  history: Result[];
}

export function emptyProgress(): Progress {
  return { version: 2, active: null, wrong: {}, history: [], tasks: [], tags: {}, blanks: [], seen: [] };
}

export function titleOf(s: Session) {
  if (s.mode === "mock") return `華州模擬考 ${s.form}`;
  if (s.mode === "diagnostic") return "雙語練習";
  if (s.mode === "topic") return "專項練習";
  if (s.mode === "related") return "觀念練習";
  if (s.mode === "custom") return "自定義練習";
  if (s.mode === "exam") return "原題庫練習";
  if (s.mode === "retry") return "錯題重練";
  return sectionName(byId.get(s.ids[0])!.section);
}

export function immediateFeedback(s: Session) {
  if (s.mode === "mock" || s.mode === "diagnostic") return false;
  return s.mode === "custom" ? s.settings.feedback === "immediate" : s.mode !== "exam";
}

// Partial Fisher–Yates on fresh ID lists. Options are never rearranged.
function sample(pool: string[], count: number) {
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export function createCustomSession({ settings, fontSize }: Preferences, now = Date.now()): CustomSession {
  if (!validSettings(settings) || !FONT_SIZES.includes(fontSize)) throw new Error("練習設置無效");
  const ids = sample(questionPool(settings.sectionIds), settings.count);
  return {
    ...createSession("practice", ids, now), mode: "custom", settings, fontSize,
    deadline: settings.minutes === null ? null : now + settings.minutes * 60_000,
  };
}

export function replay(s: Session, now = Date.now()): Session {
  if (s.mode === "mock") return { ...createMock(s.form!, now), fontSize: s.fontSize };
  if (s.mode === "diagnostic") return { ...createDiagnostic(s.deadline !== null, now), language: s.language, fontSize: s.fontSize };
  if (s.mode === "custom") return createCustomSession(s, now);
  return { ...createSession(s.mode, s.ids, now), fontSize: s.fontSize };
}

export function createMock(formId: string, now = Date.now()): StandardSession {
  const form = forms.find((f) => f.id === formId);
  if (!form) throw Error("未知試卷");
  return { ...createSession("practice", [...form.questionIds], now), mode: "mock",
    form: form.id, pilotIds: [...form.pilotIds], deadline: now + EXAM_MINUTES * 60000 };
}

export function createDiagnostic(timed = false, now = Date.now()): StandardSession {
  return { ...createSession("practice", [...diagnostic.questionIds], now), mode: "diagnostic",
    language: "中文", deadline: timed ? now + diagnostic.practiceMinutes * 60000 : null };
}

export function drill(topic: Topic, seen: string[]) {
  const ids = waQuestions.filter((q) => q.topic === topic).map((q) => q.id);
  const fresh = ids.filter((id) => !seen.includes(id));
  const first = sample(fresh, Math.min(10, fresh.length));
  const used = ids.filter((id) => seen.includes(id));
  return createSession("topic", first.concat(sample(used, Math.min(used.length, 10 - first.length))));
}

export function createSession(mode: Exclude<Mode, "mock" | "diagnostic">, ids: string[] = [], now = Date.now()): StandardSession {
  if (mode === "exam") ids = sample(questions.map((q) => q.id), EXAM_SIZE);
  if (!ids.length || ids.some((id) => !byId.has(id)) || new Set(ids).size !== ids.length)
    throw new Error("題目列表無效");
  return {
    attemptId: globalThis.crypto?.randomUUID?.() ?? `${now}-${Math.random()}`, visited: [ids[0]],
    mode, ids, index: 0, answers: {}, flags: [], startedAt: now,
    deadline: mode === "exam" ? now + EXAM_MINUTES * 60_000 : null,
  };
}

export function remaining(s: Session, now: number) {
  return s.deadline === null ? null : Math.max(0, Math.ceil((s.deadline - now) / 1000));
}

export function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export function move(s: Session, index: number): Session {
  index = Math.max(0, Math.min(index, s.ids.length - 1));
  const id = s.ids[index];
  return { ...s, index, visited: s.visited.includes(id) ? s.visited : [...s.visited, id] };
}

export function toggleFlag(s: Session) {
  const id = s.ids[s.index];
  const flags = s.flags.includes(id) ? s.flags.filter((i) => i !== id) : [...s.flags, id];
  return { ...s, flags };
}

function validChoice(id: string, choice: number) {
  return Number.isInteger(choice) && choice >= 1 && choice <= (byId.get(id)?.options.length ?? 0);
}

export function choose(s: Session, choice: number, now = Date.now()): Session {
  const id = s.ids[s.index];
  if (remaining(s, now) === 0 || !validChoice(id, choice)) return s;
  if (immediateFeedback(s) && s.answers[id] !== undefined) return s;
  return { ...s, answers: { ...s.answers, [id]: choice } };
}

function countedIds(s: Session) {
  const pilots = new Set(s.pilotIds);
  return s.ids.filter((id) => !pilots.has(id));
}

export function score(s: Session) {
  if ("final" in s) return s.final as Summary;
  const ids = countedIds(s);
  const missed = ids.filter((id) => s.answers[id] !== byId.get(id)!.answer);
  const skipped = missed.filter((id) => s.answers[id] === undefined).length;
  const correct = ids.length - missed.length;
  return { correct, skipped, incorrect: missed.length - skipped, missed,
    percent: Math.round(100 * correct / ids.length) };
}

type Summary = {correct: number; skipped: number; incorrect: number; missed: string[]; percent: number};

export function breakdown(r: Result) {
  const rows = r.ids.map((id, i) => ({
    id, topic: r.topicOrder[i], correct: r.answers[id] === r.keys[i],
    blank: r.answers[id] === undefined, pilot: r.pilotIds?.includes(id) ?? false,
  }));
  const counted = rows.filter((row) => !row.pilot);
  function totals(items: typeof rows) {
    return { total: items.length, correct: items.filter((row) => row.correct).length,
      blank: items.filter((row) => row.blank).length };
  }
  return {
    overall: totals(counted), pilots: totals(rows.filter((row) => row.pilot)),
    science: totals(counted.filter(({ topic }) => topic && domainFor(topic) === "science")),
    services: totals(counted.filter(({ topic }) => topic && domainFor(topic) === "services")),
    topics: topicCodes.map((topic) => ({ topic, ...totals(counted.filter((row) => row.topic === topic)) })),
  };
}

function snapshot(s: Session, finishedAt: number, expired: boolean): Result {
  return { ...s, finishedAt, expired, final: score(s), keys: s.ids.map((id) => byId.get(id)!.answer),
    topicOrder: s.ids.map((id) => byId.get(id)!.topic ?? null) };
}

export function finish(progress: Progress, now = Date.now()): Progress {
  const s = progress.active;
  if (!s || progress.history.some((r) => r.attemptId === s.attemptId)) return progress;
  const expired = remaining(s, now) === 0;
  const result = snapshot(s, expired ? s.deadline! : now, expired);
  const wrong = { ...progress.wrong };
  const blanks = new Set(progress.blanks);
  for (const id of countedIds(s)) {
    if (s.answers[id] === undefined) {
      if (!s.attemptId.startsWith("legacy-") && wrong[id] === undefined) blanks.add(id);
      continue;
    }
    blanks.delete(id);
    if (s.answers[id] === byId.get(id)!.answer) delete wrong[id];
    else wrong[id] = s.answers[id];
  }
  const seen = [...new Set([...progress.seen, ...s.visited, ...Object.keys(s.answers)])];
  // Retain the first and most recent attempt per paper even beyond the normal history limit.
  const retained = new Set<string>();
  const history = [result, ...progress.history].filter((r,i) => {
    if (!r.form) return i < 100;
    const latest = !retained.has(r.form);
    retained.add(r.form);
    return i < 100 || latest || r.round === 1;
  });
  return { ...progress, active: null, wrong, blanks: [...blanks], seen, history };
}

export function prepare(progress: Progress, session: Session): Session {
  const seen = new Set([...progress.seen, ...(progress.active?.visited ?? [])]);
  const prior = session.ids.filter((id) => seen.has(id)).length;
  const previous = progress.history.find((r) => r.mode === session.mode && r.form === session.form);
  return { ...session, prior, round: (previous?.round ?? 0) + 1 };
}

function validConfiguration(s: Session) {
  if (s.fontSize !== undefined && !FONT_SIZES.includes(s.fontSize)) return false;
  if (s.mode === "mock") {
    const form = forms.find((f) => f.id === s.form);
    return form && JSON.stringify(s.ids) === JSON.stringify(form.questionIds)
      && JSON.stringify(s.pilotIds) === JSON.stringify(form.pilotIds)
      && s.deadline === s.startedAt + EXAM_MINUTES * 60000;
  }
  if (s.pilotIds || s.form) return false;
  if (s.mode === "diagnostic") {
    return JSON.stringify(s.ids) === JSON.stringify(diagnostic.questionIds)
      && (s.deadline === null || s.deadline === s.startedAt + diagnostic.practiceMinutes * 60000)
      && ["中文","English","中英對照"].includes(s.language!);
  }
  if (s.mode !== "custom") {
    return !s.settings && (s.mode === "exam"
      ? s.ids.length === EXAM_SIZE && s.deadline === s.startedAt + EXAM_MINUTES * 60_000
      : s.deadline === null);
  }
  const settings = s.settings;
  if (!validSettings(settings) || !s.fontSize || settings.count !== s.ids.length) return false;
  return s.ids.every((id) => settings.sectionIds.includes(byId.get(id)!.section))
    && s.deadline === (settings.minutes === null ? null : s.startedAt + settings.minutes * 60_000);
}

function validSession(s: Session) {
  return s && ["exam", "retry", "practice", "custom", "mock", "diagnostic", "related", "topic"].includes(s.mode)
    && Array.isArray(s.ids) && s.ids.length > 0 && s.ids.every((id) => byId.has(id))
    && new Set(s.ids).size === s.ids.length
    && Number.isInteger(s.index) && s.index >= 0 && s.index < s.ids.length
    && Number.isFinite(s.startedAt)
    && validConfiguration(s)
    && Array.isArray(s.flags) && s.flags.every((id) => s.ids.includes(id))
    && s.answers && typeof s.answers === "object" && !Array.isArray(s.answers)
    && Object.entries(s.answers).every(([id, value]) => s.ids.includes(id) && validChoice(id, value));
}

export function restore(raw: string | null): Progress {
  if (!raw) return emptyProgress();
  try {
    const data: Progress = JSON.parse(raw);
    const restored = emptyProgress();
    const migrate = (s: Session, suffix: string): Session => ({
      ...s, attemptId: s.attemptId ?? `legacy-${s.startedAt}-${suffix}`,
      visited: Array.isArray(s.visited) ? s.visited : [...new Set([...Object.keys(s.answers), ...s.flags, s.ids[s.index]])],
    });
    restored.wrong = Object.fromEntries(Object.entries(data.wrong ?? {}).filter(([id, n]) => validChoice(id, n)));
    restored.blanks = (data.blanks ?? []).filter((id) => byId.has(id));
    restored.tags = Object.fromEntries(Object.entries(data.tags ?? {}).filter(([id, tag]) => byId.has(id) && TAGS.includes(tag)));
    restored.tasks = Array.isArray(data.tasks) ? data.tasks : [];
    const seen = new Set([...(data.seen ?? []), ...Object.keys(restored.wrong)]);
    const attempts = new Set<string>();
    for (const [i, r] of (data.history ?? []).entries()) {
      if (!validSession(r) || !Number.isFinite(r.finishedAt)) continue;
      const entry = migrate(r, String(i));
      if (attempts.has(entry.attemptId)) continue;
      attempts.add(entry.attemptId);
      if (!data.version) entry.visited.forEach((id) => seen.add(id));
      restored.history.push(r.final && r.keys?.length === r.ids.length && r.topicOrder?.length === r.ids.length
        ? { ...r, attemptId: entry.attemptId, visited: entry.visited } : snapshot(entry, r.finishedAt, r.expired));
    }
    restored.seen = [...seen];
    if (data.active && validSession(data.active) && !attempts.has(data.active.attemptId))
      restored.active = migrate(data.active, "active");
    const prefs = data.preferences;
    if (prefs === null || (prefs && validSettings(prefs.settings) && FONT_SIZES.includes(prefs.fontSize))) {
      restored.preferences = prefs;
    }
    return restored;
  } catch {
    return emptyProgress();
  }
}

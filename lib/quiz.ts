import { byId, questions, sectionName } from "./bank";

export const EXAM_SIZE = 110;
export const EXAM_MINUTES = 90;
export const STORAGE_KEY = "meiyan:v1";

type Mode = "exam" | "practice" | "retry";
type Answers = Record<string, number>;
export interface Session {
  mode: Mode;
  ids: string[];
  index: number;
  answers: Answers;
  flags: string[];
  startedAt: number;
  deadline: number | null;
}
export interface Result extends Session {
  finishedAt: number;
  expired: boolean;
}
export interface Progress {
  active: Session | null;
  wrong: Answers;
  history: Result[];
}

export function emptyProgress(): Progress {
  return { active: null, wrong: {}, history: [] };
}

export function titleOf(s: Session) {
  if (s.mode === "exam") return "模拟考试";
  if (s.mode === "retry") return "错题重练";
  return sectionName(byId.get(s.ids[0])!.section);
}

export function createSession(mode: Mode, ids: string[] = [], now = Date.now()): Session {
  if (mode === "exam") {
    // Partial Fisher–Yates on a fresh ID list. Options are never rearranged.
    const pool = questions.map((q) => q.id);
    for (let i = 0; i < EXAM_SIZE; i++) {
      const j = i + Math.floor(Math.random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    ids = pool.slice(0, EXAM_SIZE);
  }
  if (!ids.length || ids.some((id) => !byId.has(id)) || new Set(ids).size !== ids.length)
    throw new Error("题目列表无效");
  return {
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
  return { ...s, index: Math.max(0, Math.min(index, s.ids.length - 1)) };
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
  if (s.mode !== "exam" && s.answers[id]) return s;
  return { ...s, answers: { ...s.answers, [id]: choice } };
}

export function score(s: Session) {
  const missed = s.ids.filter((id) => s.answers[id] !== byId.get(id)!.answer);
  const skipped = missed.filter((id) => !s.answers[id]).length;
  const correct = s.ids.length - missed.length;
  return { correct, skipped, incorrect: missed.length - skipped, missed,
    percent: Math.round(100 * correct / s.ids.length) };
}

export function finish(progress: Progress, now = Date.now()): Progress {
  const s = progress.active;
  if (!s) return progress;
  const expired = remaining(s, now) === 0;
  const result = { ...s, expired, finishedAt: expired ? s.deadline! : now };
  const wrong = { ...progress.wrong };
  for (const id of s.ids) {
    if (!s.answers[id]) continue;
    if (s.answers[id] === byId.get(id)!.answer) delete wrong[id];
    else wrong[id] = s.answers[id];
  }
  return { active: null, wrong, history: [result, ...progress.history].slice(0, 100) };
}

function validSession(s: Session) {
  return s && ["exam", "retry", "practice"].includes(s.mode)
    && Array.isArray(s.ids) && s.ids.length > 0 && s.ids.every((id) => byId.has(id))
    && new Set(s.ids).size === s.ids.length
    && Number.isInteger(s.index) && s.index >= 0 && s.index < s.ids.length
    && Number.isFinite(s.startedAt)
    && (s.mode === "exam" ? s.ids.length === EXAM_SIZE && s.deadline === s.startedAt + EXAM_MINUTES * 60_000 : s.deadline === null)
    && Array.isArray(s.flags) && s.flags.every((id) => s.ids.includes(id))
    && s.answers && typeof s.answers === "object" && !Array.isArray(s.answers)
    && Object.entries(s.answers).every(([id, value]) => s.ids.includes(id) && validChoice(id, value));
}

export function restore(raw: string | null): Progress {
  if (!raw) return emptyProgress();
  try {
    const data: Progress = JSON.parse(raw);
    const wrong = Object.fromEntries(Object.entries(data.wrong ?? {}).filter(([id, n]) => validChoice(id, n)));
    const history = Array.isArray(data.history)
      ? data.history.filter((r) => validSession(r) && Number.isFinite(r.finishedAt)).slice(0, 100)
      : [];
    return { wrong, history, active: data.active && validSession(data.active) ? data.active : null };
  } catch {
    return emptyProgress();
  }
}

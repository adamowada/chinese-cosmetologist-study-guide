import { test } from "node:test";
import assert from "node:assert/strict";
import source from "../cosmetology-zh.json";
import { byId, questions, sections } from "../lib/bank";
import { choose, clock, createSession, emptyProgress, finish, move, remaining, restore, score, toggleFlag } from "../lib/quiz";

test("only graded items appear, keeping the original choices and one-based answer", () => {
  const eligible = source.questions.filter((q) => q.graded === true);
  assert.equal(questions.length, eligible.length);
  assert.deepEqual(sections.flatMap((s) => s.ids), eligible.map((q) => q.id));
  for (const q of eligible) {
    const item = byId.get(q.id)!;
    assert.equal(item.question, q.question);
    assert.deepEqual(item.options, q.options);
    assert.equal(item.answer, q.answer);
    assert.equal(item.note, q.note);
    for (const n of item.options.keys()) {
      const s = choose(createSession("practice", [item.id]), n + 1);
      assert.equal(score(s).correct, n + 1 === item.answer ? 1 : 0);
    }
  }
});

test("random exams have 110 distinct eligible IDs", () => {
  const papers = Array.from({ length: 10 }, () => createSession("exam"));
  for (const { ids } of papers) {
    assert.equal(ids.length, 110);
    assert.equal(new Set(ids).size, 110);
    assert.ok(ids.every((id) => byId.has(id)));
  }
  assert.notDeepEqual(papers[0].ids, papers[1].ids);
});

test("navigation bounds, flags, answers and deadline survive a round trip", () => {
  const start = createSession("exam");
  const id = start.ids[0];
  assert.equal(move(start, -1).index, 0);
  const changed = choose(choose(start, 1), 2);
  const active = move(toggleFlag(changed), 120);
  assert.equal(active.index, 109);
  const stored = JSON.stringify({ ...emptyProgress(), active });
  const saved = restore(stored).active!;
  assert.deepEqual(saved, active);
  assert.equal(saved.answers[id], 2);
  assert.deepEqual(toggleFlag(move(saved, 0)).flags, []);
  assert.equal(restore("{").active, null);
  assert.equal(restore(JSON.stringify({ active: { ...active, index: -1 } })).active, null);
});

test("timer expires at exactly 90 minutes and rejects late edits", () => {
  const s = createSession("exam", [], 100);
  assert.equal(clock(remaining(s, 100)!), "90:00");
  assert.equal(clock(remaining(s, 5400099)!), "00:01");
  assert.equal(remaining(s, 5400100), 0);
  assert.equal(choose(s, 1, 5400100), s);
  const done = finish({ ...emptyProgress(), active: s }, 5500100);
  assert.equal(done.history[0].expired, true);
  assert.equal(done.history[0].finishedAt, 5400100);
  assert.equal(finish(done), done);
});

test("practice locks selections, scores blanks separately and updates the wrong book after retry", () => {
  const q = questions.find((item) => item.options.length === 3)!;
  const [second, third] = questions.filter((item) => item.id !== q.id);
  const s = createSession("practice", [q.id, second.id, third.id]);
  assert.equal(remaining(s, Number.MAX_SAFE_INTEGER), null);
  assert.equal(choose(s, 4), s);
  const wrong = q.answer % 3 + 1;
  const first = choose(s, wrong);
  assert.equal(choose(first, q.answer), first);
  const active = choose(move(first, 1), second.answer);
  assert.deepEqual(score(active), { correct: 1, skipped: 1, incorrect: 1, percent: 33, missed: [q.id, third.id] });
  const submitted = finish({ ...emptyProgress(), active });
  assert.deepEqual(submitted.wrong, { [q.id]: wrong });
  const retry = choose(createSession("retry", Object.keys(submitted.wrong)), q.answer);
  const done = finish({ ...submitted, active: retry });
  assert.deepEqual(done.wrong, {});
  assert.equal(score(done.history[0]).percent, 100);
  assert.deepEqual(restore(JSON.stringify(done)), done);
});

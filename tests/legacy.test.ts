import { test } from "node:test";
import assert from "node:assert/strict";
import raw from "../cosmetology-zh.json";
import { restore, score } from "../lib/quiz";

const ids = raw.questions.filter((q) => q.graded === true).slice(0, 110).map((q) => q.id);
const oldExam = {
  mode: "exam", ids, startedAt: 2000, deadline: 5402000, index: 50,
  answers: { "1.1.1": 2, "1.1.2": 1 }, flags: ["1.1.1"],
};

export const legacy = {
  active: oldExam, wrong: { "1.1.2": 1 },
  history: [{ mode: "practice", ids: ids.slice(0, 2), answers: oldExam.answers, flags: ["1.1.2"],
    startedAt: 10, finishedAt: 1000, index: 1, deadline: null, expired: false }],
};

test("v1 one-based answers, flags, mistakes and legacy rules survive two reloads", () => {
  const data = restore(JSON.stringify(legacy));
  const again = restore(JSON.stringify(restore(JSON.stringify(data))));
  assert.deepEqual(again, data);
  assert.deepEqual(data.wrong, legacy.wrong);
  assert.deepEqual(data.active?.ids, ids);
  assert.equal(data.active?.index, 50);
  assert.equal(data.active?.deadline, 5402000);
  assert.deepEqual(data.active?.flags, oldExam.flags);
  assert.equal(score(data.active!).missed.length, 109);
  assert.equal(data.history.length, 1);
  assert.deepEqual(data.history[0].flags, ["1.1.2"]);
  assert.equal(score(data.history[0]).percent, 50);
});

test("v1 custom preferences, selected font and the old deadline survive migration", () => {
  const settings = {count:2, minutes:5, sectionIds:["1.1"],feedback:"after"};
  const preferences = { settings, fontSize:"标准" };
  const active = {...oldExam, ...preferences, mode:"custom", ids:ids.slice(0,2), index:1, deadline:302000 };
  const upgraded = restore(JSON.stringify({...legacy, active, preferences}));
  const again = restore(JSON.stringify(upgraded));
  assert.deepEqual(again.preferences, preferences);
  assert.equal(again.active?.deadline,302000);
  assert.deepEqual(again.active?.answers,oldExam.answers);
  assert.deepEqual(again,upgraded);
});

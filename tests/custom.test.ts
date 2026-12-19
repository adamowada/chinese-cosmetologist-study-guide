import { test } from "node:test";
import assert from "node:assert/strict";
import { byId, sections } from "../lib/bank";
import { createCustomSession, createSession, choose, defaults, emptyProgress, finish, immediateFeedback,
  questionPool, remaining, replay, restore, suggestedMinutes, validSettings } from "../lib/quiz";

test("custom practice samples only the selected pool and checks count and time bounds", () => {
  const config = defaults();
  const sectionIds = [sections[4].id, sections[8].id];
  const ids = questionPool(sectionIds);
  const settings = { ...config.settings, sectionIds, count: ids.length };
  const s = createCustomSession({ ...config, settings });
  assert.deepEqual(new Set(s.ids), new Set(ids));
  assert.equal(s.ids.length, ids.length);
  assert.equal(s.deadline, null);
  assert.equal(choose(choose(s, 1), 2).answers[s.ids[0]], 1);
  for (const count of [0, -1, 2.5, ids.length + 1]) {
    assert.throws(() => createCustomSession({ ...config, settings: { ...settings, count } }));
  }
  for (const minutes of [-1, 0, 1.5, 1000]) assert.equal(validSettings({ ...settings, minutes }), false);
  for (const sectionIds of [[], ["bad"], ["1.1", "1.1"]]) assert.equal(validSettings({ ...settings, sectionIds }), false);
  assert.equal(suggestedMinutes(110), 90);
  assert.equal(suggestedMinutes(25), 21);
});

test("delayed feedback allows edits until the deadline, and replay uses fresh timing and selections", () => {
  const preferences = defaults();
  preferences.settings.feedback = "after";
  preferences.settings.minutes = 3;
  const session = createCustomSession(preferences, 0);
  assert.equal(immediateFeedback(session), false);
  const active = choose(choose(session, 1, 20), 2, 179999);
  assert.equal(active.answers[active.ids[0]], 2);
  assert.equal(choose(active, 1, 180000), active);
  const done = finish({ ...emptyProgress(), active, preferences }, 180001);
  assert.equal(done.history[0].expired, true);
  const restored = restore(JSON.stringify(done));
  assert.deepEqual(restored, done);
  const again = replay(restored.history[0], 190000);
  assert.deepEqual(again.settings, session.settings);
  assert.equal(remaining(again, 190000), 180);
  assert.deepEqual(again.answers, {});
  assert.equal(again.index, 0);
});

test("invalid saved custom settings do not discard standard history or permit out-of-scope questions", () => {
  const preferences = defaults();
  const active = createCustomSession(preferences);
  const historical = finish({ ...emptyProgress(), active: createSession("exam") });
  const other = sections.find((section) => section.id !== byId.get(active.ids[0])!.section && section.ids.length >= 25)!;
  const saved = restore(JSON.stringify({
    ...historical, active: { ...active, settings: { ...active.settings, sectionIds: [other.id] } },
    preferences: { settings: { count: -1 } },
  }));
  assert.equal(saved.active, null);
  assert.deepEqual(saved.history, historical.history);
  assert.equal(saved.preferences, undefined);
});

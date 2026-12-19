import { test } from "node:test";
import assert from "node:assert/strict";
import { categories, subjectOf, byId, sections } from "../lib/bank";
import { createCustomSession, createSession, choose, defaults, emptyProgress, finish, immediateFeedback,
  questionPool, remaining, replay, restore, practiceDefaults, drill, validSettings } from "../lib/quiz";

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
  const other = categories.find((section) => section.id !== subjectOf(byId.get(active.ids[0])!) && section.ids.length >= 25)!;
  const saved = restore(JSON.stringify({
    ...historical, active: { ...active, settings: { ...active.settings, sectionIds: [other.id] } },
    preferences: { settings: { count: -1 } },
  }));
  assert.equal(saved.active, null);
  assert.deepEqual(saved.history, historical.history);
  assert.equal(saved.preferences, undefined);
});

test("one complete category list covers all 655 eligible questions and all drill sizes", () => {
  const pool = questionPool(defaults().settings.sectionIds);
  assert.equal(pool.length, 655);
  assert.deepEqual(new Set(pool), new Set(byId.keys()));
  for (const c of categories) {
    const partial = c.ids.slice(3);
    const round = drill(c.id, partial);
    assert.equal(round.ids.length, 10);
    assert.equal(new Set(round.ids).size, 10);
    assert.ok(round.ids.every((id) => c.ids.includes(id)));
    assert.ok(c.ids.slice(0,3).every((id) => round.ids.includes(id)));
    assert.equal(round.deadline, null);
  }
  const quick = drill(undefined, []);
  assert.equal(quick.mode, "quick");
  assert.ok(quick.ids.filter(id => byId.get(id)!.topic).length >= 8);
  const next = replay(quick, Date.now(), quick.ids);
  assert.ok(!next.ids.some(id => quick.ids.includes(id)));
  assert.deepEqual(restore(JSON.stringify({...emptyProgress(), active: quick})).active, quick);
  const seenWA = [...byId.values()].filter(q => q.topic).map(q => q.id);
  assert.ok(drill(undefined, seenWA).ids.every(id => !byId.get(id)!.topic));
});

test("legacy filters keep saved attempts intact and map to current subjects for new sessions", () => {
  const prefs = defaults();
  prefs.settings.sectionIds = sections.map(s => s.id);
  assert.deepEqual(practiceDefaults(prefs),defaults());
  prefs.settings.sectionIds = ["1.7","1.8"];
  const active = createCustomSession(prefs);
  const data = restore(JSON.stringify({...emptyProgress(),active,preferences:prefs}));
  assert.deepEqual(data.active, active);
  assert.deepEqual(practiceDefaults(data.preferences).settings.sectionIds,["H5"]);
  assert.equal(questionPool(prefs.settings.sectionIds).length,136);
  assert.equal(validSettings({...prefs.settings,sectionIds:["1.7","H5"]}),false);
});

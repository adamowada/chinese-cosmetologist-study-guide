import assert from "node:assert/strict";
import { test } from "node:test";
import source from "../cosmetology-zh.json";
import supplement from "../washington-supplement.json";
import { byId, forms, waQuestions, practical, glossary, studyCards } from "../lib/bank";
import { breakdown, createMock, createDiagnostic, createSession, emptyProgress, finish, prepare, restore, type Session } from "../lib/quiz";

function perfect(s: Session) {
  return Object.fromEntries(s.ids.map((id) => [id, byId.get(id)!.answer]));
}
function submit(active: Session) {
  return finish({ ...emptyProgress(), active });
}
test("Washington data, exclusions and related content", () => {
  assert.equal(byId.size, 655);
  assert.equal(waQuestions.length, 335);
  assert.equal(new Set(forms.flatMap((f) => f.questionIds)).size, 330);
  const archive = new Map(source.questions.map((q) => [q.id, q]));
  const audit = Object.values(supplement.auditGroups).flatMap((group) =>
    group.ids.map((id) => ({row: archive.get(id)!, group})));
  assert.equal(audit.length,121);
  for (const {row, group} of audit) {
    assert.throws(() => createSession("retry",[row.id]));
    group.relatedPracticeIds.forEach(id => assert.equal(byId.get(id)?.origin, "new"));
  }
  assert.equal(audit.filter(({row,group}) => row.status === "invalid" && group.action === "replace").length,7);
  assert.equal(studyCards.length,12);
  assert.equal(Object.values(glossary).flat().length,59);
  assert.deepEqual(practical.map((pair) => pair[0]), [1,2,3,4,5,6,7,8,9,10,14,17]);
});
for (const form of forms) test("Washington paper " + form.id, () => {
  const s = createMock(form.id);
  assert.deepEqual(s.ids,form.questionIds);
  const pilots = form.pilotIds;
  const keys = perfect(s);
  const correct = {...keys};
  for (const id of pilots) delete correct[id];
  for (const answers of [keys, correct, {...correct,...Object.fromEntries(pilots.map(id => [id,keys[id] % 4 + 1]))}]) {
    const result = submit({...s, answers});
    assert.deepEqual(result.wrong,{});
    assert.deepEqual(result.blanks,[]);
    const r = result.history[0];
    assert.equal(r.ids.length,110);
    const stats = breakdown(r);
    assert.equal(r.final.percent,100);
    assert.equal(stats.science.correct,45);
    assert.equal(stats.services.correct,55);
    assert.deepEqual(stats.topics.map(t => t.total),[11,26,8,5,8,10,...form.id==="C"?[13,19]:[12,20]]);
  }
  const blank = submit(s);
  assert.equal(blank.blanks.length,100);
  assert.equal(breakdown(blank.history[0]).pilots.blank,10);
  assert.equal(submit({...s, answers:Object.fromEntries(pilots.map(id => [id,keys[id]]))}).history[0].final.correct,0);
  const science = Object.keys(correct).find(id=>byId.get(id)!.domain==="science")!;
  const services = Object.keys(correct).find(id=>byId.get(id)!.domain==="services")!;
  correct[science] = correct[science]===1?2:1;
  delete correct[services];
  const result = submit({...s, answers:correct});
  const restored = restore(JSON.stringify(result));
  assert.deepEqual(restored,result);
  const stats = breakdown(restored.history[0]);
  assert.deepEqual(stats.overall,{total:100,correct:98,blank:1});
  assert.equal(stats.science.correct,44);
  assert.equal(stats.services.correct,54);
  assert.deepEqual(result.blanks,[services]);
  assert.deepEqual(result.wrong,{[science]:correct[science]});
  assert.equal(prepare(result,createMock(form.id)).prior,new Set([...s.visited, ...Object.keys(correct)]).size);
});
test("diagnostic counts all questions including former pilots", () => {
  const d = createDiagnostic();
  const stats = breakdown(submit({...d, answers:perfect(d)}).history[0]);
  assert.equal(stats.pilots.total,0);
  assert.equal(stats.science.correct,27);
  assert.equal(stats.services.correct,33);
  assert.equal(stats.overall.correct,60);
  assert.equal(byId.get(d.ids[0])!.answer,3);
});

test("submission freezes original keys and topic counts, and mistakes can be retired and reopened", () => {
  const mock = createMock("A");
  const id = mock.ids[0];
  const row = byId.get(id)!;
  const wrong = row.answer === 1 ? 2 : 1;
  const result = submit({...mock, answers: {...perfect(mock), [id]: wrong}});
  const snapshot = JSON.stringify(result);
  const saved = result.history[0];
  try {
    byId.set(id,{...row,answer:wrong,topic:"H5"});
    const restored = restore(snapshot);
    assert.deepEqual(restored.history[0].final, saved.final);
    assert.deepEqual(breakdown(restored.history[0]),breakdown(saved));
    assert.equal(restored.history[0].keys[0],row.answer);
  } finally {
    byId.set(id,row);
  }
  const retry = createSession("retry",[id]);
  const mastered = finish({...result, active:{...retry, answers:{[id]:row.answer}}});
  assert.deepEqual(mastered.wrong,{});
  const reopened = finish({...mastered,active:createSession("retry",[id])});
  assert.deepEqual(reopened.blanks,[id]);
  assert.equal(reopened.history[2].final.correct,99);
  assert.equal(finish(reopened),reopened);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProportions, planSample, resultsCsv } from '../stats-core.mjs';
import { checkAgainstPlan, readPlanFile } from '../plan-link.mjs';
import { decision, interpret, resultsMarkdown } from '../report.mjs';

const plan = planSample({ aRate: .1, bRate: .12, dailyTraffic: 1000 });
const file = changes => JSON.stringify({ schema: 'harrier-stats-plan/3', ...plan, ...changes });
const result = (perArm, changes = {}) => {
  const r = { name: 'Synthetic', ...compareProportions({ aSize: perArm, aOrders: Math.round(perArm * .1), bSize: perArm, bOrders: Math.round(perArm * .13), variantShare: .5, ...changes }) };
  return { ...r, planCheck: checkAgainstPlan(plan, r) };
};

test('a saved plan loads from its inputs, and anything edited, damaged or unrelated is refused', () => {
  assert.deepEqual(readPlanFile(file()), plan);
  assert.deepEqual(readPlanFile(file({ schema: 'harrier-stats-plan/1', achievedPower: 1, note: '<script>' })), plan, 'extra and derived values are ignored');
  for (const text of ['', 'not json', 'null', '[]', '{}', '{"schema":"harrier-stats-results/5"}', '{"schema":7}']) assert.throws(() => readPlanFile(text), /not a StatHarrier plan/);
  for (const bad of [{ aSize: 100 }, { bSize: 1 }, { bRate: .13 }]) assert.throws(() => readPlanFile(file(bad)), /do not match/);
  for (const bad of [{ alpha: '0.05' }, { aRate: null }, { alternative: 'maybe' }, { dailyTraffic: 1e99 }]) assert.throws(() => readPlanFile(file(bad)), /missing or unsupported/);
});

test('early, reached and overrun results are told apart on total participants', () => {
  assert.equal(result(1000).planCheck.status, 'early');
  assert.equal(result(3840).planCheck.status, 'early');
  assert.equal(result(3841).planCheck.status, 'reached');
  assert.equal(result(4300).planCheck.status, 'over');
  const uneven = compareProportions({ aSize: 3800, aOrders: 380, bSize: 3890, bOrders: 460, variantShare: .5 });
  assert.equal(checkAgainstPlan(plan, uneven).status, 'reached');
});

test('an early result is conditional and says why; a completed one is not', () => {
  const early = result(1000), done = result(3841);
  assert.equal(decision(early), 'Conditional: reject equality'); assert.match(interpret(early)[0], /^Early look: this has 2,000 of 7,682 planned/); assert.match(interpret(early)[0], /raises the false-positive rate/);
  assert.equal(decision(done), 'Reject equality'); assert.match(interpret(done)[0], /planned sample was reached/);
  assert.match(interpret(result(4300))[0], /extended because of its results/);
});

test('settings changed after planning are listed and make the decision conditional', () => {
  const changed = result(3841, { alpha: .1, alternative: 'greater', variantShare: null });
  assert.deepEqual(changed.planCheck.changedSettings, ['alpha', 'alternative', 'allocation']);
  assert.match(decision(changed), /^Conditional/); assert.match(interpret(changed).join(' '), /differ from the plan: alpha, alternative, allocation/);
});

test('the plan check never changes the statistics and reaches every export', () => {
  const linked = result(1000), { planCheck, ...plain } = linked;
  assert.equal(decision(plain), 'Reject equality'); assert.equal(linked.p, plain.p); assert.deepEqual(linked.ci, plain.ci);
  assert.match(resultsMarkdown([linked], 'now'), /\| Planned participants \| 7682 \(3841 and 3841\) \|/); assert.doesNotMatch(resultsMarkdown([plain], 'now'), /Planned participants/);
  const [header, first, second] = resultsCsv([linked, plain]).split('\r\n');
  assert.match(header, /plannedTotal,planStatus,planChangedSettings$/); assert.match(first, /"7682","early",""$/); assert.match(second, /"","no-plan",""$/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareProportions, planSample, resultsCsv } from '../stats-core.mjs';
import { SUPPORTED_PLAN_SCHEMAS, checkAgainstPlan, percentText, readPlanFile } from '../plan-link.mjs';
import { decision, interpret, resultsMarkdown } from '../report.mjs';

const plan = planSample({ aRate: .1, bRate: .12, dailyTraffic: 1000 });
const file = changes => JSON.stringify({ schema: 'harrier-stats-plan/3', ...plan, ...changes });
const result = (perArm, changes = {}) => {
  const r = { name: 'Synthetic', ...compareProportions({ aSize: perArm, aOrders: Math.round(perArm * .1), bSize: perArm, bOrders: Math.round(perArm * .13), variantShare: .5, ...changes }) };
  return { ...r, planCheck: checkAgainstPlan(plan, r) };
};

test('a saved plan loads from its inputs, and anything edited, damaged or unrelated is refused', () => {
  assert.deepEqual(readPlanFile(file()), plan);
  assert.deepEqual(readPlanFile(file({ achievedPower: 1, note: '<script>' })), plan, 'extra and derived values are ignored');
  for (const text of ['', 'not json', 'null', '[]', '{}', '{"schema":"harrier-stats-results/5"}', '{"schema":7}']) assert.throws(() => readPlanFile(text), /not a StatHarrier plan/);
  for (const bad of [{ aSize: 100 }, { bSize: 1 }, { bRate: .13 }]) assert.throws(() => readPlanFile(file(bad)), /do not match/);
  for (const bad of [{ alpha: '0.05' }, { aRate: null }, { alternative: 'maybe' }, { dailyTraffic: 1e99 }]) assert.throws(() => readPlanFile(file(bad)), /missing or unsupported/);
});

test('a plan file must state every input itself, with the right type', () => {
  // Each default below would otherwise be filled in silently.
  for (const key of ['aRate', 'bRate', 'variantShare', 'alpha', 'power', 'alternative', 'dailyTraffic']) {
    assert.throws(() => readPlanFile(file({ [key]: undefined })), /missing or unsupported/, 'missing ' + key);
    for (const bad of [null, [], {}, true, key === 'alternative' ? 1 : String(plan[key])]) assert.throws(() => readPlanFile(file({ [key]: bad })), /missing or unsupported/, key + ' as ' + JSON.stringify(bad));
  }
});

test('an unedited allocation survives the trip through the form field', () => {
  const shares = [.5, .07, .29, .1 + .2, 1 / 3, .50123456789, .05, .95, ...Array.from({ length: 2000 }, (_, i) => .05 + .9 * ((i * .6180339887498949) % 1))];
  for (const variantShare of shares) {
    const made = planSample({ aRate: .1, bRate: .12, dailyTraffic: 1000, variantShare });
    const read = Number(percentText(variantShare)) / 100;
    assert.ok(read >= .05 && read <= .95, String(variantShare));
    const r = compareProportions({ aSize: made.aSize, aOrders: 400, bSize: made.bSize, bOrders: 480, variantShare: read });
    assert.deepEqual(checkAgainstPlan(made, r).changedSettings, [], String(variantShare));
  }
  assert.equal(percentText(.5), '50'); assert.equal(percentText(.07), '7');
  const edited = compareProportions({ aSize: 4000, aOrders: 400, bSize: 4000, bOrders: 480, variantShare: .500001 });
  assert.deepEqual(checkAgainstPlan(plan, edited).changedSettings, ['allocation']);
});

test('only reviewed plan versions are accepted', () => {
  assert.deepEqual(SUPPORTED_PLAN_SCHEMAS, ['harrier-stats-plan/3']);
  // The page must be able to read what it writes.
  assert.ok(readFileSync(new URL('../app.mjs', import.meta.url), 'utf8').includes(`schema:'${SUPPORTED_PLAN_SCHEMAS.at(-1)}'`));
  for (const version of ['999', '4', '2', '1', '03', '3.0', '3 ', '']) assert.throws(() => readPlanFile(file({ schema: 'harrier-stats-plan/' + version })), /does not support/, version);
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
  assert.equal(decision(done), 'Reject equality'); assert.match(interpret(done)[0], /planned total was reached.*total only.*does not show/);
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
  assert.match(resultsMarkdown([linked], 'now'), /\| Control, actual and planned \| 1000 and 3841 \|\n.*\n\| Plan source \| Supplied by the user, not verified \|/); assert.doesNotMatch(resultsMarkdown([plain], 'now'), /Plan source/);
  const [header, first, second] = resultsCsv([linked, plain]).split('\r\n');
  assert.match(header, /plannedTotal,planStatus,planChangedSettings,source$/); assert.match(first, /"7682","early","",""$/); assert.match(second, /"","no-plan","",""$/);
});

test('each arm is shown against the plan, and a short arm is named even when the total is reached', () => {
  const link = r => ({ ...r, planCheck: checkAgainstPlan(plan, r) });
  const nearly = interpret(link(compareProportions({ aSize: 3800, aOrders: 380, bSize: 3890, bOrders: 460, variantShare: .5 }))).join(' ');
  assert.match(nearly, /By arm: control 3,800 of 3,841, variant 3,890 of 3,841/); assert.match(nearly, /The control arm is below its planned size/);
  // Total reached, but one arm is far short: the allocation check must still lead and make the decision conditional.
  const lopsided = link(compareProportions({ aSize: 6000, aOrders: 600, bSize: 1700, bOrders: 230, variantShare: .5 }));
  assert.equal(lopsided.planCheck.status, 'reached'); assert.match(interpret(lopsided)[0], /^Check assignment first/); assert.match(decision(lopsided), /^Conditional/); assert.match(interpret(lopsided).join(' '), /The variant arm is below/);
  assert.doesNotMatch(interpret(result(3841)).join(' '), /below its planned size/);
});

test('no wording claims the plan came first or is genuine', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /can't confirm when a plan was made/); assert.doesNotMatch(page, /plan you saved before/);
  for (const r of [result(1000), result(3841), result(4300)]) {
    assert.equal(r.planCheck.planSource, 'user-supplied-unverified');
    assert.match(interpret(r).join(' '), /You supplied this plan. StatHarrier cannot confirm when it was made/);
  }
});

test('any total past the plan carries the extension caution, and 10% is never called safe', () => {
  const caution = /extended because of its results, this result is not reliable, however small the extension/;
  assert.doesNotMatch(interpret(result(3841))[0], caution);
  for (const [perArm, status] of [[3842, 'reached'], [4225, 'reached'], [4226, 'over'], [8000, 'over']]) {
    const r = result(perArm);
    assert.equal(r.planCheck.status, status, String(perArm)); assert.match(interpret(r)[0], caution); assert.match(resultsMarkdown([r], 'now'), caution);
  }
  assert.match(interpret(result(4226))[0], /not a tested safe limit/);
});

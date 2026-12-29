import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProportions, planSample } from '../stats-core.mjs';
import { checkAgainstPlan } from '../plan-link.mjs';
import { nextStep, verdict } from '../report.mjs';

const run = (aSize, aOrders, bSize, bOrders, more = {}) => ({ ...compareProportions({ aSize, aOrders, bSize, bOrders, alpha: .05, alternative: 'two-sided', variantShare: .5, ...more }) });
const planned = (r, check) => ({ ...r, planCheck: { status: 'reached', changedSettings: [], total: 2000, plannedTotal: 7682, ...check } });

test('a clear result names the better arm in one sentence', () => {
  assert.equal(verdict(run(10000, 1000, 10000, 1120)), 'B converted better than A. The difference is statistically significant, if the test ran as planned.');
  assert.equal(verdict(run(10000, 1120, 10000, 1000)), 'B converted worse than A. The difference is statistically significant, if the test ran as planned.');
  assert.match(verdict(run(10000, 1000, 10000, 1120, { alternative: 'greater' })), /significant in a one-sided test, if the test ran as planned\.$/);
});
test('no significant difference is never worded as proof of equality', () => {
  const r = run(1000, 100, 1000, 104);
  assert.equal(verdict(r), 'No clear difference between A and B.');
  assert.match(nextStep(r), /not proof that the rates are the same/);
  assert.equal(verdict(run(1000, 104, 1000, 100, { alternative: 'greater' })), 'No clear evidence that B converted better than A.');
  assert.equal(verdict(run(1000, 100, 1000, 104, { alternative: 'less' })), 'No clear evidence that B converted worse than A.');
});
test('anything that undermines the test comes before the difference', () => {
  const split = run(1000, 100, 700, 120);
  assert.equal(split.allocation.status, 'mismatch');
  assert.match(verdict(split), /^Check how people were assigned/); assert.doesNotMatch(verdict(split), /significant|better|worse/);
  const clear = run(1000, 100, 1000, 150);
  assert.match(verdict(planned(clear, { status: 'early' })), /^Too early to call\. This test has 2,000 of 7,682 planned participants\.$/);
  assert.match(verdict(planned(clear, { changedSettings: ['alpha'] })), /^The settings differ from the plan/);
  assert.match(verdict(planned(split, { status: 'early' })), /^Check how people were assigned/);
  assert.match(verdict(run(100, 0, 100, 3)), /^Too few conversions or non-conversions to test/);
});
test('a test and interval that disagree are called borderline', () => {
  const r = run(1000, 100, 1000, 150);
  for (const [sig, ci] of [[true, [-.001, .1]], [false, [.001, .1]]]) {
    assert.match(verdict({ ...r, sig, ci }), /borderline/); assert.match(nextStep({ ...r, sig, ci }), /Don't decide on this test alone/);
  }
});
test('the next step never tells someone to launch', () => {
  for (const r of [run(10000, 1000, 10000, 1120), run(10000, 1120, 10000, 1000), run(1000, 100, 1000, 104), run(1000, 100, 700, 120), run(100, 0, 100, 3)]) {
    assert.ok(nextStep(r).length > 20); assert.doesNotMatch(nextStep(r), /\b(launch|ship|roll out B)\b/i);
  }
});

// Real plan and calculator: 3,841 people per arm, 7,682 in total.
const plan = planSample({ aRate: .1, bRate: .12, variantShare: .5, alpha: .05, power: .8, alternative: 'two-sided', dailyTraffic: 1000 });
const linked = (aSize, aOrders, bSize, bOrders, more) => { const r = run(aSize, aOrders, bSize, bOrders, more); return { ...r, planCheck: checkAgainstPlan(plan, r) }; };
test('going past a linked plan is said in the answer and checked first, from one extra person up', () => {
  assert.equal(plan.total, 7682);
  const exact = linked(3841, 384, 3841, 480);
  assert.equal(verdict(exact), 'B converted better than A. The difference is statistically significant, if the test ran as planned.');
  assert.doesNotMatch(nextStep(exact), /past its plan/);
  // One person over, and more than 10% over, get the same caution.
  for (const [r, status, total] of [[linked(3841, 384, 3842, 480), 'reached', '7,683'], [linked(4300, 430, 4300, 540), 'over', '8,600']]) {
    assert.equal(r.planCheck.status, status); assert.equal(r.allocation.status, 'no-mismatch-detected');
    assert.equal(verdict(r), 'This test went past its plan: ' + total + ' participants instead of 7,682. B converted better than A. The difference is statistically significant, if the test was not extended because of its results and otherwise ran as planned.');
    assert.match(nextStep(r), /^First find out why the test went past its plan\. Was that decided beforehand, or after someone looked at the results\?/);
    assert.match(nextStep(r), /continue\. Check that your guardrail metrics held\./); assert.doesNotMatch(verdict(r) + nextStep(r), /10%/);
  }
});
test('going past the plan is also said when the result is not significant, untestable or off-plan, and never hides a worse problem', () => {
  assert.match(verdict(linked(3841, 384, 3842, 390)), /^This test went past its plan: .* No clear difference between A and B\.$/);
  assert.match(verdict(linked(3841, 0, 3842, 3)), /^This test went past its plan: .* Too few conversions/);
  const changed = linked(3841, 384, 3842, 480, { alpha: .1 });
  assert.match(verdict(changed), /^This test went past its plan: .* The settings differ from the plan, so this result is not reliable\.$/); assert.match(nextStep(changed), /^First find out why/);
  const split = linked(3841, 384, 4600, 480);
  assert.match(verdict(split), /^Check how people were assigned/); assert.match(nextStep(split), /^Find out why the split differs/);
  assert.match(verdict(linked(1000, 100, 1000, 150)), /^Too early to call/);
});

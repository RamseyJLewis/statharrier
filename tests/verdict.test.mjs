import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProportions } from '../stats-core.mjs';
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

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { approximatePower, planSample, smallestDetectableChange } from '../stats-core.mjs';

const refs = JSON.parse(readFileSync(new URL('./fixtures/detectable.json', import.meta.url), 'utf8'));
const base = { aRate: .1, direction: 'increase', dailyTraffic: 1000, days: 14 };

test('700 smallest detectable rates match an independent dense scan and root finder', () => {
  assert.equal(refs.cases.length, 700);
  for (const { input, bRate } of refs.cases) {
    const got = smallestDetectableChange(input).bRate;
    if (bRate === null) assert.equal(got, null, JSON.stringify(input));
    else assert.ok(Math.abs(got - bRate) < 1e-7, `${JSON.stringify(input)} ${got} vs ${bRate}`);
  }
});

test('a very narrow range, or a single allowed rate, is found in both directions', () => {
  const narrow = { variantShare: .1, alpha: .05, power: .8, dailyTraffic: 100, days: 7 };
  // From review: only rates from about 0.714277 to 5/7 are allowed.
  const reviewed = smallestDetectableChange({ ...narrow, aRate: 0.23809623809523808, direction: 'increase', alternative: 'greater' });
  assert.ok(Math.abs(reviewed.bRate - 0.7142767142857143) < 1e-12);
  // A baseline of 5/21 allows 5/7 and nothing else.
  const up = smallestDetectableChange({ ...narrow, aRate: 0.23809523809523808, direction: 'increase', alternative: 'greater' });
  assert.equal(up.aSize, 630); assert.equal(up.bSize, 70); assert.ok(Math.abs(up.bRate - 5 / 7) < 1e-12);
  const down = smallestDetectableChange({ ...narrow, aRate: 1 - 0.23809523809523808, direction: 'decrease', alternative: 'less' });
  assert.ok(Math.abs(down.bRate - 2 / 7) < 1e-12);
  // A baseline slightly further away leaves no allowed rate at all.
  assert.equal(smallestDetectableChange({ ...narrow, aRate: .238, direction: 'increase', alternative: 'greater' }).reason, 'too-few-participants');
});

test('every answer reaches the target and keeps 20 modeled outcomes, and nothing nearer does both', () => {
  const works = (input, r, bRate) => {
    const pooled = (input.aRate * r.aSize + bRate * r.bSize) / r.total, smaller = Math.min(r.aSize, r.bSize);
    const cells = Math.min(r.bSize * bRate, r.bSize * (1 - bRate), smaller * pooled, smaller * (1 - pooled));
    return cells >= 20 - 1e-7 && approximatePower({ ...input, bRate, aSize: r.aSize, bSize: r.bSize }) >= input.power;
  };
  let answered = 0;
  for (const { input } of refs.cases) {
    const r = smallestDetectableChange(input);
    if (r.bRate === null) continue;
    answered++;
    assert.ok(works(input, r, r.bRate), JSON.stringify(input));
    for (const part of [.001, .01, .1, .3, .6, .9]) {
      const nearer = r.bRate - r.absoluteEffect * part;
      assert.ok(!works(input, r, nearer), `${JSON.stringify(input)} also works at ${nearer}`);
    }
  }
  assert.ok(answered > 400);
});

test('planning for the reported change needs the traffic it was derived from', () => {
  for (const aRate of [.03, .1, .5]) for (const variantShare of [.3, .5]) for (const direction of ['increase', 'decrease']) {
    const input = { ...base, aRate, variantShare, direction, days: 28 };
    const found = smallestDetectableChange(input), plan = planSample({ ...input, bRate: found.bRate });
    assert.ok(Math.abs(plan.total - found.total) <= 3, `${plan.total} vs ${found.total}`);
  }
});

test('longer runs detect smaller changes, and arms add up to the available traffic', () => {
  const effects = [7, 14, 28, 56].map(days => smallestDetectableChange({ ...base, days }).absoluteEffect);
  assert.deepEqual([...effects].sort((x, y) => y - x), effects);
  for (const variantShare of [.05, .29, .7, .95]) { const r = smallestDetectableChange({ ...base, variantShare }); assert.equal(r.aSize + r.bSize, r.total); }
});

test('too little data gives no answer rather than a misleading one', () => {
  const tiny = smallestDetectableChange({ ...base, aRate: .01, dailyTraffic: 10, days: 7 });
  assert.equal(tiny.bRate, null); assert.equal(tiny.reason, 'too-few-participants');
  const none = smallestDetectableChange({ ...base, aRate: .03, direction: 'decrease', dailyTraffic: 200, days: 7 });
  assert.equal(none.bRate, null); assert.equal(none.reason, 'no-detectable-change');
  for (const bad of [{ days: 0 }, { days: 1.5 }, { aRate: 0 }, { direction: 'up' }, { alternative: 'less' }, { power: 1 }, { dailyTraffic: 1e9 }]) assert.throws(() => smallestDetectableChange({ ...base, ...bad }));
});

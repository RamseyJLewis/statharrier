import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { binomialWindow, checkPlan, enumerateDecisions } from '../finite-sample.mjs';
import { compareProportions, planSample } from '../stats-core.mjs';

const refs = JSON.parse(readFileSync(new URL('./fixtures/finite-sample.json', import.meta.url), 'utf8'));
const near = (got, want, tolerance, label = '') => assert.ok(Math.abs(got - want) <= tolerance, `${label} ${got} vs ${want}`);

test('72 enumerated decision probabilities match independent SciPy enumeration', () => {
  assert.equal(refs.cases.length, 72);
  for (const { input, rejection, descriptiveOnly } of refs.cases) {
    const got = enumerateDecisions(input);
    near(got.rejection, rejection, 1e-10, JSON.stringify(input));
    near(got.descriptiveOnly, descriptiveOnly, 1e-10, JSON.stringify(input));
  }
});

test('enumeration applies exactly the rule compareProportions applies', () => {
  const pmf = (n, rate) => { const w = binomialWindow(n, rate); return k => w.probabilities[k - w.start] ?? 0; };
  for (const alternative of ['two-sided', 'greater', 'less']) for (const alpha of [.01, .05, .2]) {
    const design = { aSize: 43, bSize: 31, aRate: .35, bRate: .6 }, a = pmf(43, .35), b = pmf(31, .6);
    let rejection = 0, descriptiveOnly = 0;
    for (let aOrders = 0; aOrders <= 43; aOrders++) for (let bOrders = 0; bOrders <= 31; bOrders++) {
      const r = compareProportions({ aSize: 43, aOrders, bSize: 31, bOrders, alpha, alternative });
      const weight = a(aOrders) * b(bOrders);
      if (r.sig === null) descriptiveOnly += weight; else if (r.sig) rejection += weight;
    }
    const got = enumerateDecisions({ ...design, alpha, alternative });
    near(got.rejection, rejection, 1e-12); near(got.descriptiveOnly, descriptiveOnly, 1e-12);
  }
});

// Doubles immediately below and above a positive number.
function neighbours(x) {
  const view = new DataView(new ArrayBuffer(8)); view.setFloat64(0, x); const bits = view.getBigInt64(0);
  return [-1n, 1n].map(step => { view.setBigInt64(0, bits + step); return view.getFloat64(0); });
}

test('ties at p = alpha, and the next representable alpha each side, match the reported decision', () => {
  for (const [aSize, aOrders, bSize, bOrders, alternative] of [[20, 5, 20, 8, 'greater'], [20, 8, 20, 5, 'less'], [40, 12, 25, 13, 'two-sided'], [60, 9, 35, 11, 'greater']]) {
    const tie = compareProportions({ aSize, aOrders, bSize, bOrders, alternative, alpha: .2 }).p, [below, above] = neighbours(tie);
    assert.ok(tie < .2 && below < tie && tie < above);
    const direct = alpha => {
      const a = binomialWindow(aSize, .5), b = binomialWindow(bSize, .5); let sum = 0;
      a.probabilities.forEach((pa, i) => b.probabilities.forEach((pb, j) => { if (compareProportions({ aSize, aOrders: a.start + i, bSize, bOrders: b.start + j, alternative, alpha }).sig) sum += pa * pb; }));
      return sum;
    };
    const at = alpha => enumerateDecisions({ aRate: .5, bRate: .5, aSize, bSize, alternative, alpha }).rejection;
    for (const alpha of [below, tie, above]) near(at(alpha), direct(alpha), 1e-14, `${alternative} at ${alpha}`);
    // A mirrored outcome can have the same p on paper but differ by one rounding step, so <= below the tie.
    assert.ok(at(below) <= at(tie)); assert.ok(at(above) > at(tie), 'the tied outcome counts only once alpha exceeds p');
  }
  near(enumerateDecisions({ aRate: .5, bRate: .5, aSize: 20, bSize: 20, alternative: 'greater', alpha: 0.15559234222741924 }).rejection, 0.12543600635035546, 1e-14);
});

test('binomial windows sum to one and have the right mean, including extreme rates and tiny samples', () => {
  for (const n of [1, 2, 50, 10_000, 1_000_000]) for (const rate of [1e-6, .03, .5, .97, .999999]) {
    const { start, probabilities } = binomialWindow(n, rate);
    assert.ok(start >= 0 && start + probabilities.length - 1 <= n);
    near(probabilities.reduce((s, p) => s + p, 0), 1, 1e-12);
    near(probabilities.reduce((s, p, i) => s + p * (start + i), 0), n * rate, Math.max(1e-9, n * rate * 1e-10));
  }
});

test('swapping success with failure, or arm A with arm B, does not change the answer', () => {
  const base = { aRate: .07, bRate: .12, aSize: 400, bSize: 250, alpha: .05, alternative: 'greater' };
  const r = enumerateDecisions(base);
  const failures = enumerateDecisions({ ...base, aRate: .93, bRate: .88, alternative: 'less' });
  const arms = enumerateDecisions({ ...base, aRate: .12, bRate: .07, aSize: 250, bSize: 400, alternative: 'less' });
  for (const other of [failures, arms]) { near(other.rejection, r.rejection, 1e-10); near(other.descriptiveOnly, r.descriptiveOnly, 1e-10); }
});

test('the documented false-positive inflation is reproduced, not hidden', () => {
  const uneven = enumerateDecisions({ aRate: .05, bRate: .05, aSize: 3000, bSize: 158, alpha: .01, alternative: 'greater' });
  assert.ok(uneven.rejection > .015 && uneven.rejection < .016);
});

test('plan checks report power, false positives and what set the size', () => {
  const guarded = planSample({ aRate: .85, bRate: .95, alternative: 'greater', dailyTraffic: 1000 });
  assert.equal(guarded.sizeDrivenBy, 'minimum-cells');
  assert.ok(checkPlan(guarded).power > .99);
  const ordinary = planSample({ aRate: .5, bRate: .6, alternative: 'greater', dailyTraffic: 1000 });
  assert.equal(ordinary.sizeDrivenBy, 'power');
  const check = checkPlan(ordinary);
  // The approximation says 80%; the enumerated value is slightly lower. Both must be reported.
  assert.ok(ordinary.achievedPower >= .8 && check.power < .8 && check.power > .79);
  assert.ok(check.falsePositiveRate > .04 && check.falsePositiveRate < .06);
});

test('oversized plans are declined quickly and invalid inputs are rejected', () => {
  const huge = checkPlan({ aRate: .5, bRate: .5001, aSize: 392_443_970, bSize: 392_443_970, alpha: .05, alternative: 'two-sided' });
  assert.equal(huge.status, 'too-large-to-enumerate'); assert.equal(huge.power, null); assert.equal(huge.falsePositiveRate, null);
  const ok = { aRate: .1, bRate: .2, aSize: 100, bSize: 100 };
  for (const bad of [{ aRate: 0 }, { bRate: 1 }, { aSize: 0 }, { bSize: 1.5 }, { alpha: .5 }, { alpha: NaN }, { alternative: 'equal' }]) assert.throws(() => enumerateDecisions({ ...ok, ...bad }));
});

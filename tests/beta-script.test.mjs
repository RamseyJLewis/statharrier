import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareProportions, planSample } from '../stats-core.mjs';
import { decision, formatP, pp, verdict } from '../report.mjs';

// Testers follow docs/PRIVATE-BETA.md literally, so its expected values must stay true.
const script = readFileSync(new URL('../docs/PRIVATE-BETA.md', import.meta.url), 'utf8');

test('expected values in the private beta tester script match the tool', () => {
  const first = compareProportions({ aSize: 1000, aOrders: 100, bSize: 1000, bOrders: 130, variantShare: .5 });
  assert.ok(script.includes(`a lift of ${pp(first.lift)}, an interval of ${(100 * first.ci[0]).toFixed(2)} to ${pp(first.ci[1])}, p ${formatP(first)} and "${decision(first)}" under Technical details`));
  assert.ok(script.includes(`The answer at the top reads "${verdict(first)}"`));
  assert.equal(compareProportions({ aSize: 1000, aOrders: 0, bSize: 1000, bOrders: 130 }).p, null);
  assert.equal(compareProportions({ aSize: 1000, aOrders: 100, bSize: 700, bOrders: 90, variantShare: .5 }).allocation.status, 'mismatch');
  const plan = planSample({ aRate: .1, bRate: .12, dailyTraffic: 1000 });
  assert.equal(plan.aSize, plan.bSize);
  assert.ok(script.includes(`${plan.aSize.toLocaleString('en-US')} per arm and ${plan.durationDays} days`));
  const guarded = planSample({ aRate: .85, bRate: .95, alternative: 'greater', dailyTraffic: 1000 });
  assert.equal(guarded.sizeDrivenBy, 'minimum-cells');
  assert.ok(script.includes(`${guarded.aSize} per arm and a note that the 20-observation minimum`));
});

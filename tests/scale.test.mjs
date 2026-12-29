import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProportions, planSample } from '../stats-core.mjs';
import { checkAgainstPlan } from '../plan-link.mjs';
import { planAnswer, planTime } from '../report.mjs';
import { canDraw, describeScale, scale, ticks } from '../scale.mjs';

const compare = (aSize, aOrders, bSize, bOrders, more = {}) => compareProportions({ aSize, aOrders, bSize, bOrders, ...more });
const number = (text, pattern) => Number(pattern.exec(text)[1]);

test('ticks are round, include zero, cover the range and stay within the limit', () => {
  for (const [low, high] of [[.35, 2.05], [-2.05, -.35], [-1, 3], [-1e-5, 4e-5], [-97, 99], [0, 0], [12, 13], [-.0003, .02]]) for (const most of [4, 6]) {
    const { step, values } = ticks(low, high, most);
    assert.ok(values.length >= 2 && values.length <= most + 1, `${low} ${high} ${values}`);
    assert.ok(values[0] <= low + 1e-9 && values.at(-1) >= high - 1e-9); assert.ok(values.some(v => Math.abs(v) < step / 1e6));
  }
});

test('the needle, interval and zero sit where the figures say', () => {
  for (const r of [compare(10000, 1000, 10000, 1120), compare(10000, 1120, 10000, 1000), compare(2000, 200, 2000, 215), compare(400, 2, 400, 9), compare(1e9, 1e8, 1e9, 1e8 + 3e4), compare(100, 0, 100, 100), compare(50, 50, 50, 50)]) {
    for (const svg of scale(r).split(/(?<=<\/svg>)/)) {
      const width = number(svg, /viewBox="0 0 (\d+)/), needle = number(svg, /class="needle" d="[^L]*L([\d.]+)/), zero = number(svg, /class="zero" d="M([\d.]+)/);
      const left = number(svg, /class="band" x="([\d.]+)/), right = left + number(svg, /class="band"[^>]*width="([\d.]+)/);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/); assert.ok(left >= 0 && right <= width);
      assert.ok(needle >= left - .2 && needle <= right + .2);
      // Positions are proportional: the same scale maps the difference and both ends of the interval.
      if (r.lift !== 0) { const unit = (needle - zero) / r.lift; if (Math.abs(needle - zero) > 5) for (const [at, v] of [[left, r.ci[0]], [right, r.ci[1]]]) assert.ok(Math.abs(at - zero - v * unit) < 2 + Math.abs(v / r.lift) * .2, `${at} ${v}`); }
      const labels = [...svg.matchAll(/middle">([^<]+)</g)].map(m => m[1]).slice(1); assert.equal(new Set(labels).size, labels.length, labels.join()); assert.ok(labels.includes('0'));
    }
  }
});

test('the drawing is described in words and says where zero is', () => {
  assert.equal(describeScale(compare(10000, 1000, 10000, 1120)), 'Difference of 1.20 pp, with a 95% interval from 0.35 pp to 2.05 pp. Zero is outside the interval.');
  assert.match(describeScale(compare(2000, 200, 2000, 215)), /Zero is inside the interval\.$/);
});

test('nothing is drawn while the answer says not to read the figures', () => {
  assert.equal(canDraw(compare(5000, 500, 5000, 600)), true);
  assert.equal(canDraw(compare(5000, 500, 4400, 530, { variantShare: .5 })), false);
  const plan = planSample({ aRate: .1, bRate: .12, dailyTraffic: 1000 }), link = r => ({ ...r, planCheck: checkAgainstPlan(plan, r) });
  assert.equal(canDraw(link(compare(1000, 100, 1000, 130, { variantShare: .5 }))), false);
  assert.equal(canDraw(link(compare(3841, 384, 3841, 461, { variantShare: .5 }))), true);
  assert.equal(canDraw(link(compare(3841, 384, 3841, 461, { variantShare: .5, alpha: .1 }))), false);
});

test('the planner answers with the counts and time it calculated', () => {
  const plan = planSample({ aRate: .1, bRate: .12, dailyTraffic: 1000 });
  assert.equal(planAnswer(plan), 'Plan for 7,682 participants: 3,841 in control and 3,841 in variant.');
  assert.equal(planTime(plan), 'At 1,000 eligible participants a day, that takes about 8 days.');
  assert.equal(planTime({ dailyTraffic: 1, durationDays: 1 }), 'At 1 eligible participant a day, that takes about 1 day.');
});

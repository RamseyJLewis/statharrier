import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareProportions, planSample, pooledTest } from '../stats-core.mjs';
import { interpret, planNotes, severalTests } from '../report.mjs';
import { checkAgainstPlan } from '../plan-link.mjs';
import { DESIGNS, disagreement } from './review-pack-figures.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const pack = read('../docs/STATISTICIAN-REVIEW.md'), page = read('../index.html');
const fmt = n => n.toLocaleString('en-US'), points = x => (100 * x).toFixed(2).replace('-', '−');
const has = text => assert.ok(pack.includes(text), 'Missing from the review pack: ' + text);

test('the comparison cases in the review pack match the tool', () => {
  for (const [aOrders, aSize, bOrders, bSize, alternative, label] of [
    [100, 1000, 130, 1000, 'two-sided', 'two-sided'], [500, 5000, 600, 5000, 'two-sided', 'two-sided'],
    [100, 1000, 124, 1000, 'greater', 'B > A'], [60, 600, 60, 400, 'two-sided', 'two-sided'],
  ]) {
    const r = compareProportions({ aSize, aOrders, bSize, bOrders, alternative });
    has(`| ${aOrders} / ${fmt(aSize)} | ${bOrders} / ${fmt(bSize)} | ${label} | ${r.z.toFixed(3)} | ${r.p.toFixed(4)} | ${points(r.ci[0])} to ${points(r.ci[1])} |`);
  }
});

test('the sparse table matches the SciPy fixture, and the tool withholds a test for every row', () => {
  for (const c of JSON.parse(read('./fixtures/sparse-exact.json')).cases) {
    assert.equal(compareProportions(c).p, null);
    const { p } = pooledTest(c.aSize, c.aOrders, c.bSize, c.bOrders, 'two-sided');
    has(`| ${c.aOrders} / ${fmt(c.aSize)} | ${c.bOrders} / ${fmt(c.bSize)} | ${[c.fisher, c.boschloo, c.barnard, p].map(x => x.toFixed(4)).join(' | ')} |`);
  }
});

test('quoted plan, disagreement and wording are current', () => {
  assert.equal(planSample({ aRate: .05, bRate: .15, dailyTraffic: 1000 }).aSize, 400);
  assert.equal(DESIGNS.length, 72);
  const worst = disagreement({ aSize: 300, bSize: 300, aRate: .05, bRate: .05 * 1.5 });
  has(`at most ${(100 * worst.total).toFixed(2)}% (300 per arm, 5% against 7.5%)`);
  const reading = interpret(compareProportions({ aSize: 1000, aOrders: 100, bSize: 1000, bOrders: 130 })).join(' ');
  const quotes = pack.match(/^> .+$/gm).map(line => line.slice(2));
  const plan = planSample({ aRate: .1, bRate: .12, dailyTraffic: 1000 });
  const past = compareProportions({ aSize: plan.aSize + 1, aOrders: 384, bSize: plan.bSize, bOrders: 461, variantShare: .5 });
  assert.equal(quotes.length, 4); assert.ok(planNotes({ ...past, planCheck: checkAgainstPlan(plan, past) }).join(' ').includes(quotes[0]));
  assert.ok(reading.includes(quotes[1]), reading); assert.ok(page.includes(quotes[2]));
  assert.equal(quotes[3], severalTests([past, past]));
});

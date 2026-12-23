import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProportions } from '../stats-core.mjs';
import { confidence, decision, formatP, interpret, pct, pp, ratePair, resultsDocument, resultsMarkdown } from '../report.mjs';

const compare = (aOrders, aSize, bOrders, bSize, extra = {}) => ({ name: 'Synthetic', ...compareProportions({ aOrders, aSize, bOrders, bSize, ...extra }) });
const reading = r => interpret(r).join(' ');

test('small rates and differences stay visible and negative zero never appears', () => {
  assert.equal(pct(.1), '10.00%'); assert.equal(pct(0), '0.00%'); assert.equal(pct(null), 'Undefined');
  assert.equal(pct(.000012), '0.00120%'); assert.equal(pp(-0), '0.00 pp'); assert.equal(pp(-1e-13), '0.00 pp'); assert.equal(pp(-.0123), '-1.23 pp');
  const r = compare(1_000_000, 1e9, 1_010_000, 1e9);
  assert.equal(r.sig, true);
  const [a, b] = ratePair(r); assert.notEqual(a, b); assert.notEqual(pp(r.lift), '0.00 pp');
});

test('a displayed p-value never rounds across alpha', () => {
  for (const [p, alpha] of [[.049996, .05], [.0499999, .05], [.050004, .05], [.05, .05], [.0099999, .01], [.19999999, .2]]) {
    assert.equal(Number(formatP({ p, alpha })) < alpha, p < alpha, `${p} at ${alpha}`);
  }
  assert.equal(formatP({ p: .0355, alpha: .05 }), '0.0355'); assert.equal(formatP({ p: null }), 'Not estimated');
  assert.equal(formatP({ p: 0, pUnderflow: true }), 'Below numerical range');
  assert.equal(confidence(.05), '95%'); assert.equal(confidence(.0001), '99.99%'); assert.equal(confidence(.0125), '98.75%');
});

test('readings avoid the common misinterpretations', () => {
  const win = reading(compare(100, 1000, 130, 1000));
  assert.match(win, /B converted higher than A/); assert.match(win, /rejects equal/); assert.match(win, /not the probability that B is better/);
  const flat = reading(compare(100, 1000, 105, 1000));
  assert.match(flat, /does not reject/); assert.match(flat, /does not show the rates are the same/);
  assert.match(reading(compare(100, 1000, 100, 1000)), /same observed rate/);
  assert.match(reading(compare(120, 1000, 90, 1000)), /B converted lower than A/);
});

test('sparse, mismatched, low-count and one-sided results each carry their own caution', () => {
  const sparse = compare(0, 100, 10, 100);
  assert.match(reading(sparse), /too few conversions or non-conversions/); assert.doesNotMatch(reading(sparse), /rejects? equal/); assert.equal(decision(sparse), 'Descriptive only — sparse cells');
  const mismatch = compare(60, 600, 60, 400, { variantShare: .5 });
  assert.match(interpret(mismatch)[0], /^Check assignment first/); assert.match(decision(mismatch), /^Conditional: reject/);
  assert.match(reading(compare(6, 100, 19, 100)), /smallest outcome count is 6/);
  const oneSided = compare(100, 1000, 124, 1000, { alternative: 'greater' });
  assert.equal(oneSided.sig, true); assert.ok(oneSided.ci[0] < 0); assert.match(reading(oneSided), /one direction only/);
  const wrongWay = compare(150, 1000, 90, 1000, { alternative: 'greater' });
  assert.equal(wrongWay.sig, false); assert.match(reading(wrongWay), /set up to look only for B > A/);
});

test('Markdown report escapes names, keeps limits, and JSON carries provenance', () => {
  const r = { ...compare(100, 1000, 130, 1000), name: '<img src=x>\n# [click](javascript:x) | `x`' };
  const md = resultsMarkdown([r], '2026-12-23T00:00:00.000Z');
  assert.doesNotMatch(md, /<img/); assert.doesNotMatch(md, /(^|[^\\])\[click/); assert.equal(md.match(/^#+ /gm).length, 3);
  assert.match(md, /not reviewed by a qualified statistician/); assert.match(md, /No adjustment for early looks/);
  const doc = resultsDocument([r], '2026-12-23T00:00:00.000Z');
  assert.equal(doc.schema, 'harrier-stats-results/4'); assert.equal(doc.results[0].p, r.p); assert.equal(doc.results[0].decision, 'Reject equality'); assert.ok(Array.isArray(doc.results[0].interpretation));
});

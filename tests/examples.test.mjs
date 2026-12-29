import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLES, EXAMPLE_SETTINGS, exportRows } from '../examples.mjs';
import { compareProportions, resultsCsv } from '../stats-core.mjs';
import { decision, resultsDocument, resultsMarkdown, severalTests } from '../report.mjs';

test('each example shows what its button promises', () => {
  const expected = {
    clear: ['Reject equality', 'no-mismatch-detected'],
    inconclusive: ['Do not reject equality', 'no-mismatch-detected'],
    uneven: ['Conditional: reject equality', 'mismatch'],
    sparse: ['Descriptive only — sparse cells', 'no-mismatch-detected'],
  };
  assert.deepEqual(EXAMPLES.map(e => e.id), Object.keys(expected));
  for (const { id, label, name, ...counts } of EXAMPLES) {
    const r = compareProportions({ ...counts, ...EXAMPLE_SETTINGS });
    assert.deepEqual([decision(r), r.allocation.status], expected[id], label);
    assert.match(name, /^Example: /, 'examples must stay recognisable in exports');
  }
});

const row = (source, name) => ({ name, source, ...compareProportions({ aSize: 1000, aOrders: 100, bSize: 1000, bOrders: 130 }) });
const exports = results => {
  const kept = exportRows(results);
  return { json: resultsDocument(kept, 'now'), markdown: resultsMarkdown(kept.rows, 'now'), csv: resultsCsv(kept.rows).trim().split('\r\n') };
};

test('examples never share an export with real results, whatever either is called', () => {
  // Names are the wrong way round on purpose: only the recorded source counts.
  const { json, markdown, csv } = exports([row('example', 'Looks real'), row('user', 'Example: my own test')]);
  assert.equal(json.schema, 'harrier-stats-results/6'); assert.equal(json.examplesLeftOut, 1);
  assert.deepEqual(json.results.map(r => [r.name, r.source]), [['Example: my own test', 'user']]);
  assert.doesNotMatch(markdown, /Looks real|Made-up example/); assert.match(markdown, /my own test/);
  assert.equal(csv.length, 2); assert.match(csv[0], /,source$/); assert.match(csv[1], /,"user"$/);
});

test('an export of examples alone says so in every format', () => {
  const { json, markdown, csv } = exports([row('example', 'Looks real')]);
  assert.equal(json.examplesLeftOut, 0); assert.equal(json.results[0].source, 'example');
  assert.match(markdown, /Made-up example\. Not a real experiment\./); assert.match(csv[1], /,"example"$/);
});

test('two or more tests bring one caution about chance findings, and nothing else counts as a test', () => {
  const real = row('user', 'One'), sparse = { name: 'Sparse', source: 'user', ...compareProportions({ aSize: 1000, aOrders: 0, bSize: 1000, bOrders: 130 }) };
  assert.equal(sparse.sig, null);
  for (const few of [[], [real], [real, sparse], [sparse, sparse]]) assert.equal(severalTests(few), '');
  assert.match(severalTests([real, sparse, real, real]), /^These are 3 tests/);
  // An example beside one real result is not a second test.
  assert.doesNotMatch(exports([row('example', 'Made up'), real]).markdown, /These are/);
  const { markdown } = exports([real, row('user', 'Two')]);
  assert.equal(markdown.match(/These are 2 tests/g).length, 1);
  assert.ok(markdown.indexOf('These are 2 tests') < markdown.indexOf('## One'));
});

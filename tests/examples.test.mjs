import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLES, EXAMPLE_SETTINGS } from '../examples.mjs';
import { compareProportions } from '../stats-core.mjs';
import { decision } from '../report.mjs';

test('each example shows what its button promises', () => {
  const expected = {
    clear: ['Reject equality', 'no-mismatch-detected'],
    inconclusive: ['Do not reject equality', 'no-mismatch-detected'],
    uneven: ['Conditional: reject equality', 'mismatch'],
    sparse: ['Descriptive only — sparse cells', 'no-mismatch-detected'],
  };
  assert.deepEqual(EXAMPLES.map(e => e.id), Object.keys(expected));
  for (const { id, label, name, ...counts } of EXAMPLES) {
    const r = compareProportions({ ...counts, alpha: EXAMPLE_SETTINGS.alpha, alternative: EXAMPLE_SETTINGS.alternative, variantShare: EXAMPLE_SETTINGS.split / 100 });
    assert.deepEqual([decision(r), r.allocation.status], expected[id], label);
    assert.match(name, /^Example: /, 'examples must stay recognisable in exports');
  }
});

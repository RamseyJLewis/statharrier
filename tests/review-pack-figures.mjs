// Figures quoted in docs/STATISTICIAN-REVIEW.md. Print them all with: node tests/review-pack-figures.mjs
import { pathToFileURL } from 'node:url';
import { binomialWindow } from '../finite-sample.mjs';
import { compareProportions } from '../stats-core.mjs';

const ARMS = [[100, 100], [300, 300], [1000, 1000], [150, 50], [450, 150], [1500, 500]];
export const DESIGNS = ARMS.flatMap(([aSize, bSize]) => [.05, .1, .3, .5].flatMap(aRate => [1, 1.2, 1.5].map(ratio => ({ aSize, bSize, aRate, bRate: aRate * ratio }))));

// How often the two-sided 5% test and the 95% interval point different ways, for independent binomial arms.
// Leaves out outcomes with probability below 1e-10, and sparse results, which have no test.
export function disagreement({ aSize, bSize, aRate, bRate }) {
  const a = binomialWindow(aSize, aRate), b = binomialWindow(bSize, bRate);
  let rejectsButIntervalHasZero = 0, intervalExcludesZeroOnly = 0;
  a.probabilities.forEach((pa, i) => b.probabilities.forEach((pb, j) => {
    if (pa * pb < 1e-10) return;
    const r = compareProportions({ aSize, aOrders: a.start + i, bSize, bOrders: b.start + j });
    if (r.sig === null) return;
    const excludesZero = r.ci[0] > 0 || r.ci[1] < 0;
    if (r.sig && !excludesZero) rejectsButIntervalHasZero += pa * pb;
    if (!r.sig && excludesZero) intervalExcludesZeroOnly += pa * pb;
  }));
  return { rejectsButIntervalHasZero, intervalExcludesZeroOnly, total: rejectsButIntervalHasZero + intervalExcludesZeroOnly };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const rows = DESIGNS.map(design => ({ ...design, ...disagreement(design) })).sort((x, y) => y.total - x.total);
  console.table(rows.slice(0, 5));
  console.log('designs', rows.length, 'median total', (rows[rows.length / 2 - 1].total + rows[rows.length / 2].total) / 2);
}

// Finite-sample behaviour of the tool's own decision rule, by enumeration.
//
// The planner sizes experiments with a normal approximation. This module answers a
// different question: if both arms really were independent binomial samples with these
// exact rates, how often would compareProportions() report "reject equality", and how
// often would it decline to test because cells are sparse?
//
// The answer is a numerical sum over that model, leaving out outcomes too unlikely to matter.
// It is not an exact hypothesis test, a calibration of alpha or a guarantee about a real experiment.
import { hasTestableCells, isSignificant, pooledTest } from './stats-core.mjs';

export const FINITE_SAMPLE_METHOD = 'binomial-enumeration-of-pooled-z-policy-v1';
// Outcomes this much less likely than the most likely one are left out of the sum.
const RELATIVE_PMF_FLOOR = 1e-18;
// Keeps the calculation well under a second in a browser. Larger plans return null.
export const MAX_ENUMERATED_PAIRS = 2_000_000;

// Binomial probabilities around the mode, by recurrence, so no log-gamma is needed.
export function binomialWindow(n, rate) {
  const mode = Math.min(n, Math.floor((n + 1) * rate));
  const odds = rate / (1 - rate);
  const below = [], above = [];
  for (let k = mode, w = 1; k > 0;) {
    w *= k / ((n - k + 1) * odds);
    k--;
    if (w < RELATIVE_PMF_FLOOR) break;
    below.push(w);
  }
  for (let k = mode, w = 1; k < n;) {
    w *= ((n - k) / (k + 1)) * odds;
    k++;
    if (w < RELATIVE_PMF_FLOOR) break;
    above.push(w);
  }
  const weights = [...below.reverse(), 1, ...above];
  // Add the smallest weights first to limit rounding error.
  const total = [...weights].sort((x, y) => x - y).reduce((sum, w) => sum + w, 0);
  return { start: mode - below.length, probabilities: weights.map(w => w / total) };
}

export function enumerateDecisions({ aRate, bRate, aSize, bSize, alpha = .05, alternative = 'two-sided' }) {
  for (const rate of [aRate, bRate]) if (!Number.isFinite(rate) || rate <= 0 || rate >= 1) throw Error('Rates must be strictly between 0 and 1.');
  for (const size of [aSize, bSize]) if (!Number.isSafeInteger(size) || size < 1) throw Error('Arm sizes must be positive whole numbers.');
  if (!Number.isFinite(alpha) || alpha < 0.0001 || alpha > 0.2) throw Error('Alpha must be between 0.0001 and 0.20.');
  if (!['two-sided', 'greater', 'less'].includes(alternative)) throw Error('Choose a valid alternative.');

  // Reject oversized requests from the spread alone, before building any window.
  const spread = (n, rate) => Math.min(n + 1, 18 * Math.sqrt(n * rate * (1 - rate)) + 1);
  if (spread(aSize, aRate) * spread(bSize, bRate) > MAX_ENUMERATED_PAIRS) return null;

  const a = binomialWindow(aSize, aRate), b = binomialWindow(bSize, bRate);
  let rejection = 0, descriptiveOnly = 0;
  for (let i = 0; i < a.probabilities.length; i++) {
    const aOrders = a.start + i;
    let rowRejection = 0, rowDescriptive = 0;
    for (let j = 0; j < b.probabilities.length; j++) {
      const bOrders = b.start + j;
      if (!hasTestableCells(aSize, aOrders, bSize, bOrders)) rowDescriptive += b.probabilities[j];
      else if (isSignificant(pooledTest(aSize, aOrders, bSize, bOrders, alternative).p, alpha)) rowRejection += b.probabilities[j];
    }
    rejection += a.probabilities[i] * rowRejection;
    descriptiveOnly += a.probabilities[i] * rowDescriptive;
  }
  return { rejection: Math.min(1, rejection), descriptiveOnly: Math.min(1, descriptiveOnly) };
}

// Both sides of a plan: power at the target rates, and false positives if nothing changes.
export function checkPlan({ aRate, bRate, aSize, bSize, alpha, alternative }) {
  const effect = enumerateDecisions({ aRate, bRate, aSize, bSize, alpha, alternative });
  const none = enumerateDecisions({ aRate, bRate: aRate, aSize, bSize, alpha, alternative });
  if (!effect || !none) return { method: FINITE_SAMPLE_METHOD, status: 'too-large-to-enumerate', power: null, falsePositiveRate: null, descriptiveOnly: null };
  return { method: FINITE_SAMPLE_METHOD, status: 'enumerated', power: effect.rejection, falsePositiveRate: none.rejection, descriptiveOnly: effect.descriptiveOnly };
}

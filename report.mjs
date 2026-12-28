// Wording and number formatting for results. Pure functions, no DOM.
export const TOOL_VERSION = '0.4.0-preview';
export const DIRECTION = { 'two-sided': 'Two-sided', greater: 'B > A', less: 'B < A' };

// Two decimals normally. Small non-zero values get enough digits to stay visible,
// and values too small for eight decimals switch to scientific notation.
const TOO_SMALL_FOR_DECIMALS = 1e-6;
function decimals(value) {
  const size = Math.abs(value);
  return size === 0 || size >= .1 ? 2 : Math.min(8, 2 - Math.floor(Math.log10(size)));
}
const fixed = (value, digits = decimals(value)) => {
  if (value === 0) return (0).toFixed(digits);
  return Math.abs(value) < TOO_SMALL_FOR_DECIMALS ? value.toExponential(2) : value.toFixed(digits);
};
export const pct = (v, digits) => v == null ? 'Undefined' : fixed(100 * v, digits) + '%';
export const pp = v => fixed(100 * v) + ' pp';
// Show both rates finely enough that a small difference between them is visible.
export const ratePair = r => {
  const digits = Math.max(decimals(100 * r.lift), decimals(100 * r.aCR), decimals(100 * r.bCR));
  return [pct(r.aCR, digits), pct(r.bCR, digits)];
};
export const confidence = alpha => Number((100 * (1 - alpha)).toFixed(4)) + '%';

// Never let rounding put a p-value on the wrong side of alpha, or make it look equal
// to alpha when it is not. When digits can't separate them, say which side it is on.
export function formatP(r) {
  if (r.p == null) return 'Not estimated';
  if (r.pUnderflow) return 'Below numerical range';
  const small = r.p < .0001, show = digits => small ? r.p.toExponential(digits) : r.p.toFixed(digits);
  if (r.p === r.alpha) return 'Exactly α (' + r.alpha + ')';
  for (let digits = small ? 2 : 4; digits <= 8; digits++) if (Math.sign(Number(show(digits)) - r.alpha) === Math.sign(r.p - r.alpha)) return show(digits);
  return (r.p < r.alpha ? 'Just below' : 'Just above') + ' α (' + r.alpha + ')';
}

// How this result compares with the linked plan. Empty when no plan is linked.
export function planNotes(r) {
  const c = r.planCheck, out = [];
  if (!c) return out;
  const counts = c.total.toLocaleString('en-US') + ' of ' + c.plannedTotal.toLocaleString('en-US') + ' planned participants';
  // Any overrun gets the same caution: a small extension chosen because of the results is no safer.
  const extended = ' If the test was extended because of its results, this result is not reliable, however small the extension.';
  if (c.status === 'early') out.push('Early look: this has ' + counts + '. The test assumes one look at the planned size, and stopping on an early result raises the false-positive rate above α.');
  else if (c.status === 'over') out.push('This has ' + counts + ', more than 10% over. That figure only prompts a question about why; it is not a tested safe limit.' + extended);
  else out.push('The planned total was reached: ' + counts + '. This is about the total only. It does not show that the planned split or target power was achieved.' + (c.total > c.plannedTotal ? extended : ''));
  const arm = (name, actual, planned) => name + ' ' + actual.toLocaleString('en-US') + ' of ' + planned.toLocaleString('en-US');
  out.push('By arm: ' + arm('control', c.aSize, c.plannedASize) + ', ' + arm('variant', c.bSize, c.plannedBSize) + '.');
  const short = [c.aSize < c.plannedASize && 'control', c.bSize < c.plannedBSize && 'variant'].filter(Boolean);
  if (c.status !== 'early' && short.length) out.push('The ' + short.join(' and ') + ' arm is below its planned size, so power may be lower than planned.');
  if (c.changedSettings.length) out.push('These settings differ from the plan: ' + c.changedSettings.join(', ') + '. Changing them after seeing data makes the test unreliable.');
  out.push('You supplied this plan. StatHarrier cannot confirm when it was made or whether it was changed.');
  return out;
}

export function decision(r) {
  if (r.sig === null) return 'Descriptive only — sparse cells';
  const text = r.sig ? 'Reject equality' : 'Do not reject equality';
  const conditional = r.allocation.status === 'mismatch' || r.planCheck?.status === 'early' || r.planCheck?.changedSettings.length > 0;
  return conditional ? 'Conditional: ' + text[0].toLowerCase() + text.slice(1) : text;
}

export function allocationText(a) {
  const observed = 'B observed: ' + pct(a.observedVariantShare);
  if (a.status === 'not-checked') return 'Allocation not checked · ' + observed;
  const split = 'B plan: ' + pct(a.variantShare) + ' · ' + observed;
  if (a.status === 'insufficient-expected-counts') return 'Allocation check unavailable (expected count below 5) · ' + split;
  return (a.status === 'mismatch' ? 'Allocation mismatch — review first' : 'No allocation mismatch detected') + ' · ' + split + ' · SRM p: ' + formatP(a) + ' (α ' + a.alpha + ')';
}

// Plain-language reading of one result, as separate sentences.
export function interpret(r) {
  const out = [], [a, b] = ratePair(r), includesZero = r.ci[0] <= 0 && r.ci[1] >= 0;
  if (r.allocation.status === 'mismatch') out.push('Check assignment first: B received ' + pct(r.allocation.observedVariantShare) + ' of participants, but the plan was ' + pct(r.allocation.variantShare) + '. Until that is explained, the figures below may be misleading.');
  out.push(...planNotes(r));
  out.push(r.lift === 0 ? 'A and B converted at the same observed rate (' + a + ').'
    : 'B converted ' + (r.lift > 0 ? 'higher' : 'lower') + ' than A in this sample: ' + b + ' against ' + a + ', a difference of ' + pp(r.lift) + '.');
  if (r.sig === null) out.push('There are too few conversions or non-conversions for this test, so no p-value is given.');
  else if (r.sig) out.push('The test rejects equal conversion rates at α ' + r.alpha + ' (p: ' + formatP(r) + '). This is not the probability that B is better.');
  else out.push('The test does not reject equal conversion rates at α ' + r.alpha + ' (p: ' + formatP(r) + '). This does not show the rates are the same.');
  out.push('The ' + confidence(r.alpha) + ' interval for the difference runs from ' + pp(r.ci[0]) + ' to ' + pp(r.ci[1]) + '.');
  if (r.sig === true && includesZero) out.push('That two-sided interval includes zero although the test rejects equality. ' + (r.alternative === 'two-sided' ? 'The two use different approximations, so treat this as borderline.' : 'The test looked in one direction only, which is a lower bar.'));
  if (r.sig === false && !includesZero) out.push(r.alternative === 'two-sided' ? 'That interval excludes zero although the test does not reject equality. The two use different approximations, so treat this as borderline.' : 'The interval excludes zero, but the test was set up to look only for ' + DIRECTION[r.alternative] + '.');
  const smallest = Math.min(r.aOrders, r.aSize - r.aOrders, r.bOrders, r.bSize - r.bOrders);
  if (r.sig !== null && smallest < 20) out.push('The smallest outcome count is ' + smallest + '. With counts this low, the real false-positive rate can differ from α.');
  return out;
}

// The one-sentence answer shown first. Anything that undermines the test comes before the difference itself.
// The tool cannot see how a test was run, so a significant difference always keeps its condition.
const includesZero = r => r.ci[0] <= 0 && r.ci[1] >= 0;
const borderline = r => r.alternative === 'two-sided' && r.sig !== null && r.sig === includesZero(r);
// More people than planned is worth saying even for one extra person. The tool cannot see why it happened.
const past = r => r.planCheck?.total > r.planCheck?.plannedTotal;
export function verdict(r) {
  if (r.allocation.status === 'mismatch') return 'Check how people were assigned before you read this result.';
  if (r.planCheck?.status === 'early') return 'Too early to call. This test has ' + r.planCheck.total.toLocaleString('en-US') + ' of ' + r.planCheck.plannedTotal.toLocaleString('en-US') + ' planned participants.';
  if (past(r)) return 'This test went past its plan: ' + r.planCheck.total.toLocaleString('en-US') + ' participants instead of ' + r.planCheck.plannedTotal.toLocaleString('en-US') + '. ' + reading(r);
  return reading(r);
}
function reading(r) {
  if (r.planCheck?.changedSettings.length > 0) return 'The settings differ from the plan, so this result is not reliable.';
  if (r.sig === null) return 'Too few conversions or non-conversions to test.';
  if (borderline(r)) return 'This result is borderline. The test and the interval disagree.';
  if (r.sig) return 'B converted ' + (r.lift > 0 ? 'better' : 'worse') + ' than A. The difference is statistically significant' + (r.alternative === 'two-sided' ? '' : ' in a one-sided test') + (past(r) ? ', if the test was not extended because of its results and otherwise ran as planned.' : ', if the test ran as planned.');
  return r.alternative === 'two-sided' ? 'No clear difference between A and B.' : 'No clear evidence that B converted ' + (r.alternative === 'greater' ? 'better' : 'worse') + ' than A.';
}
// One thing to do next. It never recommends a launch: guardrails and context are outside this tool.
export function nextStep(r) {
  if (r.allocation.status === 'mismatch') return 'Find out why the split differs from the plan. Common places to look are redirects, bot filtering and missing events. Use the figures only once that is explained.';
  if (r.planCheck?.status === 'early') return 'Let the test reach its planned size, then compare again.';
  if (past(r)) return 'First find out why the test went past its plan. Was that decided beforehand, or after someone looked at the results? If the results played a part, do not rely on this result, however small the extension. Plan a new test instead. If they did not, continue. ' + action(r);
  return action(r);
}
function action(r) {
  if (r.planCheck?.changedSettings.length > 0) return 'Compare again with the planned settings, or plan a new test.';
  if (r.sig === null) return 'Read the rates as a description only. To test the difference, plan a larger sample before you collect more data.';
  if (borderline(r)) return "Don't decide on this test alone. If the decision matters, plan a larger test to confirm it.";
  if (r.sig) return 'Check that ' + (past(r) ? '' : 'the test ran to its planned end and that ') + 'your guardrail metrics held. Then decide what to do with B.';
  return 'This is not proof that the rates are the same. Look at the interval for the differences that are still possible. If one of them would matter to you, plan a larger test.';
}

// The planner's answer. Days are rounded up from steady traffic, so they are an estimate.
const count = (n, one, many) => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many);
export const planAnswer = p => 'Plan for ' + p.total.toLocaleString('en-US') + ' participants: ' + p.aSize.toLocaleString('en-US') + ' in control and ' + p.bSize.toLocaleString('en-US') + ' in variant.';
export const planTime = p => 'At ' + count(p.dailyTraffic, 'eligible participant', 'eligible participants') + ' a day, that takes about ' + count(p.durationDays, 'day', 'days') + '.';

// Each test is read on its own, so say once what several of them mean together. Results without a p-value are not tests.
export function severalTests(results) {
  const count = results.filter(r => r.sig !== null).length;
  return count < 2 ? '' : 'These are ' + count + ' tests, each read on its own. The more tests you run, the more likely it is that at least one rejects equality although the rates are the same. StatHarrier does not adjust for this. Decide before the experiment which test counts.';
}

// Text typed by the user must not turn into Markdown structure, links or HTML.
const mdText = text => String(text).replace(/\s+/g, ' ').replace(/[\\`*_{}[\]()#+\-!|~=:.@]/g, '\\$&').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function resultsMarkdown(results, exportedAt) {
  const lines = ['# StatHarrier experiment report', '', 'Exported ' + exportedAt + ' · StatHarrier ' + TOOL_VERSION + ' · Development preview, not reviewed by a qualified statistician.', ''];
  const caution = severalTests(results);
  if (caution) lines.push(caution, '');
  for (const r of results) {
    const [a, b] = ratePair(r);
    lines.push('## ' + mdText(r.name), '', ...(r.source === 'example' ? ['**Made-up example. Not a real experiment.**', ''] : []), ...interpret(r).map(s => '- ' + s), '',
      '| Measure | Control (A) | Variant (B) |', '|---|---:|---:|',
      '| Participants | ' + r.aSize + ' | ' + r.bSize + ' |', '| Converters | ' + r.aOrders + ' | ' + r.bOrders + ' |', '| Conversion rate | ' + a + ' | ' + b + ' |', '',
      '| Result | Value |', '|---|---|',
      '| Absolute lift | ' + pp(r.lift) + ' |', '| Relative lift | ' + pct(r.relativeLift) + ' |',
      '| ' + confidence(r.alpha) + ' interval, two-sided | ' + pp(r.ci[0]) + ' to ' + pp(r.ci[1]) + ' |',
      '| Alternative | ' + DIRECTION[r.alternative] + ' |', '| Alpha | ' + r.alpha + ' |', '| z | ' + (r.z === null ? 'Not estimated' : r.z.toFixed(3)) + ' |', '| p-value | ' + formatP(r) + ' |', '| Decision | ' + decision(r) + ' |', '| Allocation | ' + allocationText(r.allocation) + ' |', ...(r.planCheck ? ['| Control, actual and planned | ' + r.planCheck.aSize + ' and ' + r.planCheck.plannedASize + ' |', '| Variant, actual and planned | ' + r.planCheck.bSize + ' and ' + r.planCheck.plannedBSize + ' |', '| Plan source | Supplied by the user, not verified |'] : []), '');
  }
  lines.push('## Method and limits', '',
    '- Pooled two-proportion z-test. Newcombe interval from Wilson bounds. No test when an observed or null-expected cell is below 5.',
    '- Assumes independent participants, one yes/no outcome each, and a sample size fixed in advance.',
    '- No adjustment for early looks, several metrics or variants, or clustered data.',
    '- The test is approximate. Its real false-positive rate can be above or below alpha.', '');
  return lines.join('\n');
}

export const resultsDocument = ({ rows, leftOut }, exportedAt) => ({
  schema: 'harrier-stats-results/6', tool: 'StatHarrier', toolVersion: TOOL_VERSION, exportedAt,
  assumption: 'fixed-horizon-independent-binary',
  examplesLeftOut: leftOut,
  results: rows.map(r => ({ ...r, decision: decision(r), interpretation: interpret(r) })),
});

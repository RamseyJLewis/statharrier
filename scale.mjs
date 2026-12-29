// Draws one result's difference and interval on a scale. Pure functions, no DOM. Every value drawn is a number.
import { confidence, pp } from './report.mjs';

const STEPS = [1, 2, 2.5, 5, 10];
// At most `most` steps of a round size that cover low to high and include zero.
export function ticks(low, high, most) {
  low = Math.min(low, 0); high = Math.max(high, 0);
  if (!(high > low)) high = low + 1;
  const rough = (high - low) / most, power = 10 ** Math.floor(Math.log10(rough));
  for (const scale of [power, power * 10]) for (const factor of STEPS) {
    const step = factor * scale, first = Math.floor(low / step + 1e-9), last = Math.ceil(high / step - 1e-9);
    if (last - first <= most) return { step, values: Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step) };
  }
}
const signed = text => text.startsWith('-') ? '−' + text.slice(1) : '+' + text;
function tickLabel(value, step) {
  if (Math.abs(value) < step / 2) return '0';
  if (step < 1e-4) return signed(value.toExponential(1));
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return signed(value.toFixed(Number(step.toFixed(digits)) === Number(step.toPrecision(3)) ? digits : digits + 1));
}

// The figures are drawn only when they can be read as a result. Otherwise the drawing would argue against the answer.
export const canDraw = r => r.allocation.status !== 'mismatch' && r.planCheck?.status !== 'early' && !(r.planCheck?.changedSettings.length > 0);

export function describeScale(r) {
  const outside = r.ci[0] > 0 || r.ci[1] < 0;
  return 'Difference of ' + pp(r.lift) + ', with a ' + confidence(r.alpha) + ' interval from ' + pp(r.ci[0]) + ' to ' + pp(r.ci[1]) + '. Zero is ' + (outside ? 'outside' : 'inside') + ' the interval.';
}

function draw(r, { name, width, edge, most, base }) {
  const [low, high, lift] = [r.ci[0], r.ci[1], r.lift].map(v => 100 * v), { step, values } = ticks(low, high, most);
  const from = values[0], to = values.at(-1), x = v => (edge + (v - from) / (to - from) * (width - 2 * edge)).toFixed(1);
  const at = Number(x(lift)), label = signed(pp(r.lift));
  // The label stays inside the drawing when the difference is near an end.
  const room = label.length * 5.5, labelX = Math.min(Math.max(at, room), width - room).toFixed(1);
  const marks = values.map(v => {
    const zero = Math.abs(v) < step / 2;
    return `<path class="${zero ? 'zero' : 'rule'}" d="M${x(v)} ${zero ? base - 24 : base - 10}V${base}"/><text x="${x(v)}" y="${base + 20}" text-anchor="middle">${tickLabel(v, step)}</text>`;
  }).join('');
  return `<svg class="hx-scale ${name}" viewBox="0 0 ${width} ${base + 28}" role="img" aria-label="${describeScale(r)}"><text class="strong" x="${labelX}" y="16" text-anchor="middle">${label}</text><path class="needle" d="M${(at - 8).toFixed(1)} 24H${(at + 8).toFixed(1)}L${at.toFixed(1)} 40Z"/><rect class="band" x="${x(low)}" y="${base - 22}" width="${Math.max(1, x(high) - x(low)).toFixed(1)}" height="9"/><path class="rule" d="M${edge} ${base}H${width - edge}"/>${marks}</svg>`;
}
// Two drawings of the same figures. The page shows the narrow one where the wide one's text would get too small.
export const scale = r => draw(r, { name: 'hx-wide', width: 500, edge: 26, most: 6, base: 68 }) + draw(r, { name: 'hx-narrow', width: 350, edge: 30, most: 4, base: 70 });

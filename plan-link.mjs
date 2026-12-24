// Compares a result with a plan the user supplies. Pure functions, no DOM.
// Nothing here can show when a plan was made, or that it was not changed after seeing data.
import { planSample } from './stats-core.mjs';

export const MAX_PLAN_FILE_BYTES = 200_000;
// Add a version only after checking that its inputs still mean the same thing.
export const SUPPORTED_PLAN_SCHEMAS = ['harrier-stats-plan/3'];
const INPUTS = { aRate: 'number', bRate: 'number', variantShare: 'number', alpha: 'number', power: 'number', alternative: 'string', dailyTraffic: 'number' };
// Going this far past the planned total prompts a question about why. It is a display choice, not a
// statistically validated safe limit: any extension driven by results breaks the fixed-horizon test.
const OVERRUN = 1.1;

// A plan file is untrusted. Only its inputs are used: the plan is calculated again and
// must give the sizes in the file. That catches damage and mismatches, not a careful edit.
export function readPlanFile(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw Error('That file is not a StatHarrier plan.'); }
  if (typeof file?.schema !== 'string' || !file.schema.startsWith('harrier-stats-plan/')) throw Error('That file is not a StatHarrier plan. Choose the file saved by “Export plan JSON”.');
  if (!SUPPORTED_PLAN_SCHEMAS.includes(file.schema)) throw Error('That plan was saved by a version of StatHarrier this page does not support. Make the plan again.');
  // Checked here because planSample fills in defaults, which would hide a missing input.
  if (Object.entries(INPUTS).some(([key, type]) => !Object.hasOwn(file, key) || typeof file[key] !== type)) throw Error('That plan has missing or unsupported values.');
  let plan;
  try { plan = planSample(Object.fromEntries(Object.keys(INPUTS).map(key => [key, file[key]]))); } catch { throw Error('That plan has missing or unsupported values.'); }
  if (plan.aSize !== file.aSize || plan.bSize !== file.bSize) throw Error('That plan’s sample sizes do not match its inputs. It may have been edited or made by a different version. Make the plan again.');
  return plan;
}

// A share as the percentage shown in the form. 15 digits hide floating-point noise (7.000000000000001)
// and still read back closely enough that an unedited field never looks changed.
export const percentText = share => String(Number((100 * share).toPrecision(15)));

// How a result relates to its plan. Early is judged on total participants, because random
// assignment rarely fills both arms exactly; uneven arms are the allocation check's job.
export function checkAgainstPlan(plan, result) {
  const total = result.aSize + result.bSize, changedSettings = [];
  if (result.alpha !== plan.alpha) changedSettings.push('alpha');
  if (result.alternative !== plan.alternative) changedSettings.push('alternative');
  if (result.allocation.variantShare === null || Math.abs(result.allocation.variantShare - plan.variantShare) > 1e-9) changedSettings.push('allocation');
  return {
    plannedASize: plan.aSize, plannedBSize: plan.bSize, plannedTotal: plan.total, plannedAlpha: plan.alpha, plannedAlternative: plan.alternative, plannedVariantShare: plan.variantShare,
    aSize: result.aSize, bSize: result.bSize, planSource: 'user-supplied-unverified',
    total, status: total < plan.total ? 'early' : total > plan.total * OVERRUN ? 'over' : 'reached', changedSettings,
  };
}

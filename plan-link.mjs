// Links a result back to the plan made before the experiment. Pure functions, no DOM.
import { planSample } from './stats-core.mjs';

export const MAX_PLAN_FILE_BYTES = 200_000;
const INPUTS = ['aRate', 'bRate', 'variantShare', 'alpha', 'power', 'alternative', 'dailyTraffic'];
// Going this far past the planned total is worth a question about why.
const OVERRUN = 1.1;

// A plan file is untrusted. Only its inputs are used: the plan is calculated again and
// must give the sizes in the file, so an edited or incompatible file is refused.
export function readPlanFile(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw Error('That file is not a StatHarrier plan.'); }
  if (!/^harrier-stats-plan\/\d+$/.test(file?.schema)) throw Error('That file is not a StatHarrier plan. Choose the file saved by “Export plan JSON”.');
  let plan;
  try { plan = planSample(Object.fromEntries(INPUTS.map(key => [key, file[key]]))); } catch { throw Error('That plan has missing or unsupported values.'); }
  if (plan.aSize !== file.aSize || plan.bSize !== file.bSize) throw Error('That plan’s sample sizes do not match its inputs. It may have been edited or made by a different version. Make the plan again.');
  return plan;
}

// How a result relates to its plan. Early is judged on total participants, because random
// assignment rarely fills both arms exactly; uneven arms are the allocation check's job.
export function checkAgainstPlan(plan, result) {
  const total = result.aSize + result.bSize, changedSettings = [];
  if (result.alpha !== plan.alpha) changedSettings.push('alpha');
  if (result.alternative !== plan.alternative) changedSettings.push('alternative');
  if (result.allocation.variantShare === null || Math.abs(result.allocation.variantShare - plan.variantShare) > 1e-9) changedSettings.push('allocation');
  return {
    plannedASize: plan.aSize, plannedBSize: plan.bSize, plannedTotal: plan.total, plannedAlpha: plan.alpha, plannedAlternative: plan.alternative, plannedVariantShare: plan.variantShare,
    total, status: total < plan.total ? 'early' : total > plan.total * OVERRUN ? 'over' : 'reached', changedSettings,
  };
}

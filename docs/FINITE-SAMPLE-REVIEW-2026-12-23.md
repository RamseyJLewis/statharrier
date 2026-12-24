# Review of PR #2 and finite-sample check of the decision rule

Date: 2026-12-23. Reviewed commit: `5b8ee13dac327ed4461b88d950b814ca32856697`. Offline, synthetic inputs only. This is an engineering review. It is not sign-off by a qualified statistician.

## Does PR #2 hold up?

Yes. No calculation error was found.

| Check | Result |
|---|---|
| Regenerate both checked-in fixture files with SciPy 1.17.0 | Byte-identical |
| 4,000 new random comparisons against statsmodels 0.15.0 (`proportions_ztest`, `confint_proportions_2indep(method='newcomb')`); 3,174 were eligible for the test | z identical, p within 1.1e-7 relative, interval bounds within 8e-9, no changed decisions |
| 7,000 normal tail values against SciPy, from -38 to 38 | Within 1.1e-7 relative |
| 2,997 plans enumerated: target power .8 and .9, alpha .01 and .05, allocation 5–95% | See below |

## Finding 1: the 20-observation guard works, but it is expensive

Across the 2,997 enumerated plans, the probability of a significant result fell below target in 497. The largest shortfall was 0.59 percentage points (50% to 60%, one-sided, 305 per arm: 79.41% against a target of 80%). None was more than one point short, and the chance of an untestable sparse result never exceeded 0.002%.

The guard, not the power target, set the size in roughly 1,250 of those plans. For the five examples in the PR #2 review, the table shows the smallest control arm from which enumerated power stays at or above 80% for 40 consecutive sizes:

| Rates | Variant share | Alternative | Enumerated need, control arm | v2 plan, control arm |
|---|---:|---|---:|---:|
| 5% / 15% | 50% | two-sided | 166 | 400 |
| 20% / 40% | 25% | greater | 122 | 240 |
| 80% / 60% | 65% | less | 53 | 101 |
| 10% / 30% | 50% | two-sided | 79 | 200 |
| 85% / 95% | 50% | greater | 154 | 400 |

The planning method and its sizes are unchanged here. The interface now says when the guard set the size. **Open question for review:** replace the guard with a search on enumerated power where the plan is small enough to enumerate. That would cut these plans by about half.

## Finding 2: the false-positive rate is not exactly alpha

This was not documented before. When both arms have the same true rate, the pooled z-test can reject more often than alpha, even when every cell passes the five-observation screen. Among 2,133 no-difference designs, 6.3% exceeded alpha by more than a tenth and 0.3% by more than half.

| Situation | Nominal alpha | Enumerated false-positive rate |
|---|---:|---:|
| Worst case found: 5% rate, 3,000 / 158 participants, one-sided | 1% | 1.56% |
| Worst one-sided case at alpha 5%: 3% rate, 300 / 2,700 | 5% | 5.87% |
| Worst two-sided case at alpha 5%: 50% rate, 100 / 100 | 5% | 5.60% |

These are the worst values on one grid, not upper bounds. Inflation is largest with one-sided tests, small alpha, few conversions and very uneven splits. It shrinks as counts grow.

## What changed

- `finite-sample.mjs` enumerates two independent binomial samples and applies the tool's own rule, including the sparse-data screen. It has no dependencies.
- Each plan now shows enumerated power beside approximate power, and the enumerated false-positive rate at the baseline. Plans above two million likely outcome pairs say "Not computed".
- Plan export is now `harrier-stats-plan/2`. It adds `finiteSample` and `sizeDrivenBy`.
- 72 reference cases come from a separate SciPy script that enumerates every pair without truncation (`tests/generate-finite-sample.py`). JavaScript agrees within 1e-10.

## Correction after ChatGPT's review of `52beca2`

The first version compared z with an inverse-normal cutoff, while the tool compares p with alpha. When p equals alpha exactly, rounding could make the two disagree. With 20 per arm, both rates 50%, one-sided, and alpha set to the exact p of 5/20 against 8/20, it gave 0.12721 instead of 0.12544. Both now call the same functions for the sparse-data screen, the p-value and the strict `p < alpha` comparison. The shared rule costs more per outcome, so the size limit dropped from five to two million pairs. Tests cover that boundary and the next representable alpha on each side. The figures above did not depend on such a tie.

## What enumeration does not tell you

The result is a numerical sum that leaves out outcomes about 1e-18 times as likely as the most likely one. It is not an exact hypothesis test, and it does not recalibrate alpha. The false-positive rate shown is for the baseline you entered, not the worst case over all rates.

It is accurate only for independent binomial outcomes at exactly the entered rates. Real experiments can break that through repeat visitors, tracking loss, early stopping, several metrics, or a true effect that differs from the target. Treat the figures as model output, not a guarantee.

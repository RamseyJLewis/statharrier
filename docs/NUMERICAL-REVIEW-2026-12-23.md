# Independent numerical acceptance — development review
Date: 2026-12-23. Offline synthetic evaluation using Python SciPy 1.17.0. No customer inputs, service requests or costs. This developer review is not independent human statistical sign-off.

## Finding: sparse-result rejection affects planned power
The previous planner allowed a minimum of five expected observations per success/failure cell. The comparison engine correctly declines normal inference when observed or null-expected cells are sparse. Those policies interact: the normal approximation from the planner does not model the probability of excluded sparse outcomes.

An independent exact finite-sample enumeration of independent binomial outcome pairs for five modest-size examples showed:

| Control / variant rate | Allocation to variant | Alternative | Old arms | Old modeled power | Old unconditional rejection probability | Revised arms | Revised modeled power | Revised rejection probability |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| 5% / 15% | 50% | two-sided | 141 / 141 | 80.25% | 65.64% | 400 / 400 | 99.74% | 99.82% |
| 20% / 40% | 25% | greater | 123 / 41 | 80.12% | 80.25% | 240 / 80 | 96.28% | 96.50% |
| 80% / 60% | 65% | less | 50 / 93 | 80.14% | 80.05% | 101 / 188 | 97.47% | 97.22% |
| 10% / 30% | 50% | two-sided | 62 / 62 | 80.26% | 56.82% | 200 / 200 | 99.92% | 99.94% |
| 85% / 95% | 50% | greater | 111 / 111 | 80.24% | 48.42% | 400 / 400 | 99.91% | 99.94% |

All have alpha .05 and target modeled power .80. Enumeration uses the current pooled z rejection policy, including the observed/null-expected five-cell inference condition; it is exact only for the specified independent binomial model and finite pair grid, within floating-point arithmetic. It is not an exact test procedure and is not evidence about real experiments. It does not account for violations of assignment, independence, attribution, loss, peeking or multiplicity.

## Correction
Planning method v2 uses a conservative minimum of **20 modeled observations per success/failure cell** under both modeled hypotheses; the separate observed inference cutoff of five is unchanged. The planner explicitly reports the modeled minimum and that actual power can differ. This is a conservative engineering guard chosen to lower sparse-outcome risk, not the optimal sample size or a theorem guaranteeing power. Large effects can produce materially larger plans than the nominal power formula alone; the reviewed examples demonstrate this intentionally. A human statistical reviewer must decide whether to accept the guard or recommend a separately validated exact planning method. Keep the tool's approximation status visible.

## Evidence
- Generate offline with existing SciPy: `python tests/generate-reference.py` and `python tests/generate-acceptance.py`.
- `tests/fixtures/numerical-acceptance.json`: 108 independent comparison cases (Pearson chi-square / signed z and SciPy Wilson intervals), 45 power calculations (SciPy normal tails), and ten finite-sample enumerations (five old, five revised). Node tests never import Python.
- `node --test tests/*.test.mjs`: 19 passing locally at implementation time. Existing allocation, sparse-case, invalid-input, CSV and print/package tests retained. Browser CI, actual keyboard/assistive-technology and human statistics review must still pass before release; no public or private preview replacement is authorized here.

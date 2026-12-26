# StatHarrier

![Product mark](product-mark.png)

**Plan the experiment. Know what the result means.**

StatHarrier is a browser-based experiment statistics and planning tool for analysts, growth teams and experimentation practitioners. It aims to make two-group conversion comparisons and test planning transparent, without treating a p-value as a verdict on a business decision.

Part of **Harrier CX** — independent tools for digital experience teams.

## Current state

This is a development preview. It is not a finished private beta, and the open gates are in [private beta readiness](docs/PRIVATE-BETA.md). It replaces the original standalone calculator, formerly Statsig Calc.

The preview offers:

- **Comparison** of two conversion rates, with an interval, absolute and relative lift, and a plain-language reading.
- **Planning** of sample size, duration and smallest detectable change, with approximate power and an enumerated check beside it.
- **Checks** for uneven assignment, sparse data, early looks and settings that differ from a saved plan.
- **Worked examples** with made-up numbers for a first visit.
- **Exports** to Markdown, CSV and JSON, and a print layout.

Sparse samples, early stopping, repeated observations and multiple comparisons can invalidate conclusions. Planning estimates are not guarantees.

## Free-first access and Founder Mode

The existing browser-only calculator, statistical comparisons, planning, examples, diagnostics and exports are intended to remain free without an account.

Continue improving numerical methods, planning, reporting and practitioner workflows. No existing capability is gated; a future server feature would need its own approved purpose and controls.

[Request Founder Access](https://ramseyjlewis.com/contact/) to contact Ramsey directly about advanced access. Requests are not sign-up, payment or administrative privileges. Existing preview access and release gates stay unchanged; no paid service, public access change or production deployment is authorized.

## Tech stack

- **App:** HTML, CSS and JavaScript, as native browser modules. No framework, bundler or runtime dependencies.
- **Build and tests:** Node.js 24 and its built-in test runner. There are no packages to install.
- **Browser checks:** Chrome, Firefox and Safari through WebDriver, using the browsers already on the CI runners. Safari does not cover print or choosing a real file.
- **Numerical references:** Python with SciPy 1.17.0, used offline to make the checked-in fixtures. CI does not need Python.
- **CI:** GitHub Actions.

There is no database, account service, analytics or external runtime API.

## Run locally

Node 24; no runtime dependencies. Serve only the packaged preview:
```sh
node --test tests/*.test.mjs
node scripts/build-preview.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist-preview
```
Open http://127.0.0.1:8000. No external network calls, account, telemetry or storage. Use only synthetic or non-sensitive counts. Remove the generated output before rebuilding if it exists (the builder refuses overwrite).

## Statistical method

- **Observed results:** unique participants / converters for independent samples. The pooled two-proportion z-test of equal conversion rates uses a pre-specified two-sided or directional alternative and alpha; requires all observed and null-expected cells ≥ 5 (a conservative approximation screen). Sparse and zero-variance cases get descriptive rates and a Wilson-based difference interval, but no p-value or rejection decision. Undefined relative lift stays null.
- **Uncertainty:** two-sided Newcombe–Wilson difference interval at 1−alpha. Absolute lift is percentage points, relative lift is relative to control. The interval and normal test are different approximations and can disagree near thresholds. A small p-value is not a probability that the variant wins; not rejecting equality is not evidence of equivalence.
- **Allocation (optional):** enter the pre-specified fixed variant share (5–95%). Pearson goodness-of-fit on assigned participant counts, one degree of freedom, diagnostic alpha 0.01; no calculation with expected arm counts below 5. A detected mismatch calls for investigation before interpreting conversion outcomes. No mismatch detected is not proof of validity. Conversion p-values and intervals remain conditional calculations, not corrected or validated by SRM.
- **Planning:** normal approximation with pooled variance under the null, unpooled variance under the effect, a conservative dominant-tail sample-size formula, at least 20 modeled observations per success/failure cell under each modeled hypothesis and integer arm counts. Calculated power checks both tails when applicable; actual power can differ, and this conservative guard may require more participants than the nominal formula. See [independent numerical review](docs/NUMERICAL-REVIEW-2026-12-23.md) for observed sparse-outcome risk and the limits of the guard. Each plan small enough to compute also shows enumerated power and the enumerated false-positive rate under an independent binomial model; these are model values, not guarantees. A table shows the smallest change the same approximate method could detect after 1 to 8 weeks of the entered traffic. The z-test's false-positive rate can exceed alpha (see [finite-sample review](docs/FINITE-SAMPLE-REVIEW-2026-12-23.md)). Estimated days use both arm requirements and the planned traffic split, rounded up. The duration is not a stopping rule.
- **Assumptions:** independent randomized participants and binary outcomes, fixed horizon, stable measurement/traffic, no early stopping, clustering, multiplicity, sequential testing, continuous outcomes or equivalence testing. Specify alpha and direction before seeing results. Do not use orders when one participant can convert repeatedly.

Reference values were generated with SciPy 1.17.0 using Pearson chi-square without continuity correction (equivalent to squared pooled z for 2×2 tables), normal survival functions, SciPy Wilson intervals and an independently evaluated planning formula. The checked-in reference fixtures cover unequal arms, sparse/zero/all counts, very small tails, directional alternatives and unequal allocation, and 14 independently generated SciPy Pearson allocation cases; Python is not required for CI.

References: [two-proportion z-test](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportions_ztest.html), [Newcombe difference interval](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.confint_proportions_2indep.html), [normal-approximate power](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.power_proportions_2indep.html), [SciPy normal tails](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.norm.html).

Export observed results (including allocation diagnostics) as local CSV, JSON (schema v6), or as a Markdown report with a plain-language reading, and plans as local JSON (schema v3). CSV strings are quoted with formula-prefix guards. A saved plan can be loaded with the results, so the tool can compare the total, each arm and the settings. The plan is whatever the user supplies: StatHarrier can't confirm that it was made before the experiment or left unchanged. Only `harrier-stats-plan/3` files are accepted, and their sizes are calculated again. Print the selected view. Representative real-browser mobile/keyboard/print checks passed in sprint 3; rerun for new changes. Full assistive technology and independent practitioner review still required before public release.

[Private beta readiness](docs/PRIVATE-BETA.md) · [Build roadmap](ROADMAP.md) · [Deployment contract](DEPLOYMENT.md) · [Design and development instructions](AGENTS.md)

### Release checks
`node --test tests/*.test.mjs` runs the reference and invariant suite. `node scripts/browser-check.mjs` runs the real-browser synthetic checks when Chrome and matching ChromeDriver are installed. Optionally set `CHROME_BIN`, `CHROMEDRIVER_BIN`, and `BROWSER_EVIDENCE_DIR` (a fresh directory). CI keeps the screenshots and generated PDF separately from the website artifact. `node scripts/cross-browser-check.mjs firefox` runs the main journeys in Firefox and needs geckodriver (`GECKODRIVER_BIN`). The same script takes `safari`, which is meant for a fresh CI machine because Safari saves into your Downloads folder. The checks are not a complete accessibility or independent statistical review.

Built by [Ramsey Lewis](https://ramseyjlewis.com).

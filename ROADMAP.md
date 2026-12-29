# StatHarrier — build roadmap

## Product direction — December 25, 2026

The existing browser-only calculator, statistical comparisons, planning, examples, diagnostics and exports are intended to remain free without an account.

Prioritize qualified statistician sign-off, exact reference checks, accessible interaction, examples and export reliability. Keep comparisons and planning account-free. Founder Mode is not required to use any existing calculation.

Maintain separate public, invited-member and private founder access. Invited users never acquire administrator privileges. Use server-side identity, role, explicit entitlements, operation scope, ownership and fail-closed gating for future advanced requests; no disabling UI controls as a security mechanism. Founder use is also subject to all feature-specific approvals, configurable quotas and hard spending ceilings. No subscription, payment processing or pricing tiers. Public preview changes require exact-commit publishing approval; the existing public preview remains unchanged.

## Current state
A public development preview that no statistician has reviewed. It compares two conversion rates and plans a sample size, with checks for sparse data, uneven assignment and early looks. The open gates are in [private beta readiness](docs/PRIVATE-BETA.md). The sections below are kept in the order they were written, so older ones describe older versions.

## First sprint (done, kept for the record)
1. Extract pure statistical functions into a tested module; independently cross-check reference results with a reputable statistics implementation (including unequal n, very small and large tails, zero/all events, invalid input). Review pooled vs unpooled hypothesis tests; use a justified method and explicit fixed-horizon assumptions. Do not invent a p value when the method is unsupported.
2. Add absolute percentage-point and relative lift with explicit zero-baseline handling, confidence intervals and clear uncertainty; document assumptions of independent binary outcomes, allocation, repeated looks and multiple comparisons. Separate descriptive results from inference.
3. Replace the exploratory nominal-threshold sweep with a named, validated sample-size/power planner: baseline, minimum detectable effect, allocation, alpha, power, traffic and duration; distinguish directional/two-sided choices and planned vs observed outcomes. Keep the old exploratory view explicitly labeled or remove it after migration.
4. Add CSV/JSON export and print-ready report with methodology, inputs and units. No accounts, analytics or backend necessary for the free local tool. Keep exports local and escape spreadsheet formula cells if CSV is supported.
5. Complete mobile/desktop keyboard and reader checks, print contrast, accessible error messages and local screenshot review. No public release before reference-test and UI evidence.

## Acceptance
- Reference fixtures and negative cases run under Node; UI tests cover valid data, invalid input, output, keyboard, responsive and print. No external calls or storage by default.
- README explains method/assumptions and limitations; setup is minimal. No customer or employer data, no deployment or spend.
- First draft local results: four Node smoke cases passed; real browser attempt blocked at launch because the installed Chromium wrapper points to a missing binary. Browser/layout, statistics accuracy and accessibility are not accepted yet.

## Implementation update — statistical engine and planner

Implemented the pure pooled z-test, Newcombe–Wilson interval, relative and absolute lift, sparse descriptive-only cases, directional alternatives, approximate power planner with integer arms/duration, local CSV/JSON exports, and reworked accessible form structure. Eleven local Node tests pass, including independently generated SciPy reference values and a simulated DOM interaction harness. A near-zero tail regression verifies almost identical proportions cannot yield a p-value greater than one. The former threshold sweep is removed. This is a development preview and not an independent statistical sign-off or real-browser acceptance. Next: practitioner review of methodology/reference fixtures, full real-browser/mobile/keyboard/reader/print tests, edge-case usability, and reviewed release/rollback. No deployment or spend.

## Release checks — sprint 3
- [x] Two deterministic numerical invariant cases (256 comparison combinations plus 12 allocation/rate planning combinations at two power levels); 13 local Node tests pass.
- [x] Print stylesheet retains the selected view, wraps experiment names and exposes methodology rather than clipping a wide results table.
- [x] Added real-browser CI gate against the allowlisted loopback preview: actual keyboard activation, invalid/sparse counts, JSON/CSV downloads, planner invalidation, desktop/mobile overflow and generated print PDFs. The job uses the runner's preinstalled Chrome and ChromeDriver, with no dependency installation or live-site navigation. Synthetic screenshot/PDF artifacts retained for manual review.
- [ ] Confirm the exact commit's real-browser CI result; inspect screenshots/PDFs, independent practitioner statistics review and assistive technology/contrast checks. Publication and rollback require approval; existing public page is not upgraded by this draft.

## Sprint 4 — allocation integrity
- Add an opt-in fixed-allocation Pearson sample ratio mismatch diagnostic, separate from conversion inference. Pre-specified planned split only, expected counts at least five, diagnostic alpha 0.01. No mismatch is not proof of validity.
- 15 local tests pass, including 14 independently generated SciPy 1.17.0 allocation reference cases and export/no-plan/invalid-input checks. Browser CI now exercises a balanced and a flagged comparison and version-3 JSON.
- Private hosted preview remains the previous exact reviewed snapshot until a new preview is explicitly published. No production release, sequential/clustered/adjusted inference or practitioner sign-off.

## Sprint 5 — Harrier CX precision design language
- Owner-approved graphite/glacier identity, shared wing emblem, independent product accent and legible bright actions. Stats reports use light reading surfaces. No runtime imports, dependencies, telemetry, changes to statistical/rule/model logic, or vendor integrations.
- Re-run unit, preview packaging and loopback browser checks; review screenshots and print where applicable. Existing private hosted versions remain unchanged until explicitly updated after review.


## Sprint 6 — independent numerical review and conservative planning guard
108 additional SciPy comparisons, 45 independent approximate-power calculations and 10 finite-sample enumerations for five paired old/revised plans exposed a small-sample underpower risk from observed sparse exclusions. Method v2 increases the modeled planning minimum to 20 expected observations in each success/failure cell while keeping the comparison engine's observed five-cell cutoff. Modeled power remains approximate, and the new guard may produce larger plans. See [numerical review](docs/NUMERICAL-REVIEW-2026-12-23.md). Local suite: 19 passed. Human statistics sign-off and real-browser/assistive-technology/print review remain open; no deployment.

## Sprint 7 — finite-sample check of the decision rule
- [x] Reviewed PR #2 at `5b8ee13`: fixtures reproduce byte for byte, and 4,000 new comparisons agree with statsmodels.
- [x] Enumerated power and false-positive rate shown beside the normal approximation, with 72 independent SciPy reference cases.
- [ ] Decide whether enumerated power should replace the 20-observation guard, which roughly doubles some plans. See [finite-sample review](docs/FINITE-SAMPLE-REVIEW-2026-12-23.md).
- [ ] Review by a qualified statistician.

## Sprint 8 — clearer results and reports
- [x] Plain-language reading of every result, on screen, in print, in JSON and in a new Markdown report.
- [x] Small rates and differences keep enough digits to be visible, and a p-value never rounds to the wrong side of alpha.
- [x] JSON results move to `harrier-stats-results/4` with tool version, export time, decision and interpretation.

## Sprint 9 — accessibility and phone layout
- [x] Results stack into labelled blocks at 760px and below, with no sideways scrolling down to 320px.
- [x] Errors name the field, mark it invalid, link the message and move focus there. Success messages are no longer red.
- [x] Remove buttons name their experiment and keep keyboard focus in the list.
- [ ] Test with real screen readers (VoiceOver, NVDA). Automated checks do not replace this.

## Sprint 10 — smallest detectable change
- [x] The planner shows the smallest change detectable after 1, 2, 3, 4, 6 and 8 weeks, using the same approximate power and the same 20-observation guard. Checked against an independent SciPy root finder.
- [x] Plan export moves to `harrier-stats-plan/3`, adding `detectableByRunTime`.
- [x] After review of `8905bc3`: the allowed range of rates is now derived directly, because a fixed grid could step over a narrow one. The reference is 700 designs with a dense scan inside that range.

## Sprint 11 — results checked against the plan
- [x] A plan can be carried over or loaded from its file. Results then compare the total, each arm and the settings with it. The plan is user-supplied and unverified.
- [x] An early or changed result has a conditional decision. The tool still does not support sequential testing.
- [x] Results JSON moves to `harrier-stats-results/5` with `planCheck`. CSV gains three columns at the end.

## Sprint 12 — Harrier CX brand and README
- [x] Positioning, tagline and description from the owner-requested brand refresh (PR #10) now lead the README and the page. The method and limits sections are kept.
- [x] The README lists the technology this branch really uses, and tests compare it with the repository.

## Sprint 13 — first visit
- [x] Four made-up examples show a clear result, an inconclusive one, uneven assignment and sparse data. They appear while the comparison is empty: no results, no linked plan, and no name or counts typed.
- [x] After review of `b48bcf1`: every result records its `source` (`user` or `example`), examples are labelled, and exports and print leave them out once a real result exists. Results JSON moves to `harrier-stats-results/6`; CSV gains a last `source` column.

## Sprint 14 — Safari
- [x] The cross-browser script can run in Safari, in its own workflow so that a missing macOS runner does not block the main checks.
- [x] A plan file the browser cannot read gives a useful message.
- [x] Safari's automation cannot read a file it chose, even on a bare page, while the page loads the same plan from memory ([run 51454265236](https://github.com/RamseyJLewis/statharrier/actions/runs/51454265236)). The check therefore uses an in-memory file, and choosing a real file stays manual.
- [x] Safari passes the main journeys at `7e641d6` ([run](https://github.com/RamseyJLewis/statharrier/actions/runs/51461589338/job/159057334769)). Print and choosing a real file are not covered.
- [x] The Safari check waits for the page script before pressing keys. It had failed on and off because the driver reported the page as loaded first ([measured](https://github.com/RamseyJLewis/statharrier/pull/18)).

## Sprint 15 — statistician's review
- [x] A review pack states the methods, seven questions with evidence, and cases to check independently. Tests keep its figures and quotes in step with the tool.
- [ ] A qualified statistician answers it.
- [x] After review of `c03878c`: any total above the plan carries the caution about results-driven extension, and the 10% prompt is described as a prompt, not a safe limit.

## Sprint 16 — checks before the source merge
- [x] A screen reader is told which arm a field belongs to. Before, "Participants" and "Converters" were each read twice with no difference.
- [x] On narrow screens, a result's label that wraps no longer runs into the next one when text spacing is widened.
- [x] The printed plan keeps its right border.

## Sprint 17 — public preview candidate
- [x] After review of `14d4569`: a plan file must state all seven inputs with the right type, and an allocation with many digits no longer looks edited after the page fills it in.
- [x] The page says that no statistician has reviewed it.
- [x] GitHub Pages is told to serve only the page's own files.
- [ ] Ramsey approves publishing the exact commit, or keeps the original page.

## Sprint 18 — small fixes from the launch review
- [x] An old error message leaves when an entry changes or when the browser reports the next mistake itself.
- [x] Two or more tests bring one caution about chance findings, on the page, in print and in the Markdown report. No calculation or decision changes.
- [x] The Access section uses plain words, and stray text in the styles is gone.
- [ ] Independent review of the change, then Ramsey's approval for a push and a release.
- [ ] The statistician reads the new caution (question 6 of the review pack).

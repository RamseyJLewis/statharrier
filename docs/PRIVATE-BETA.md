# StatHarrier private beta readiness

Date: 2026-12-23. Status: **not ready to invite testers.** The software is close. The open items are reviews and decisions that need people. Nothing here approves a release, a deployment or an invitation.

## What the beta offers

Compare two conversion rates, and plan a sample size, in one browser page. Nothing typed into the page is sent or stored. It has no accounts, analytics or server.

It does not support early stopping, more than two variants, revenue or other continuous metrics, clustered data, or equivalence tests.

## Readiness

| Gate | State | Needed to close it |
|---|---|---|
| Calculations match independent references | Done | SciPy fixtures run in CI. statsmodels cross-check recorded in the [finite-sample review](FINITE-SAMPLE-REVIEW-2026-12-23.md) |
| Behaviour of the test at finite samples is disclosed | Done | Shown for each plan small enough to compute |
| Results explained without common misreadings | Built, needs review | Practitioner reads the wording in `report.mjs` |
| Phone, keyboard, print and automated accessibility checks | Done | CI covers layout, focus and print |
| Independent technical review | Open | ChatGPT reviews PRs #2 to #5 and this one |
| Qualified statistician's review | Open | Name a reviewer. Questions are listed below |
| Screen reader test | Open | One pass each with VoiceOver and NVDA |
| Other browsers | Open | CI covers Chrome only. Check current Safari and Firefox |
| Private address for testers | Open | Ramsey chooses hosting and approves the release |
| Feedback route | Open | Ramsey chooses. The page itself collects nothing |
| License | Open | The repository is public and has no license file |

## Questions for the statistician

1. Is the pooled z-test with a five-observation screen acceptable for this audience, given a worst enumerated false-positive rate of 5.87% at alpha 5% and 1.56% at alpha 1% on our grid?
2. Should enumerated power replace the 20-observation planning guard where a plan can be enumerated? The guard roughly doubles some plans.
3. Should sparse data get an exact test, or stay descriptive only?
4. Is a two-sided interval beside a one-sided test clear enough, or should a one-sided bound be added?

## Tester script (about 15 minutes, made-up numbers only)

1. **Compare.** Control 1,000 participants and 100 converters, variant 1,000 and 130, planned allocation 50. Expect a lift of 3.00 pp, an interval of 0.20 to 5.81 pp, p 0.0355 and "Reject equality".
2. **Explain it.** In your own words, what does the result tell you? What does it not tell you?
3. **Sparse data.** Change control converters to 0. Expect "Descriptive only" and no p-value.
4. **Uneven assignment.** Control 1,000 and 100, variant 700 and 90, planned allocation 50. Expect an allocation mismatch warning before the reading.
5. **Mistake.** Enter more converters than participants. Expect the message to name the field.
6. **Plan.** Baseline 10%, target 12%, 50% allocation, 1,000 a day, alpha 0.05, power 80%. Expect 3,841 per arm and 8 days.
7. **Plan again.** Baseline 85%, target 95%, one-sided B > A. Expect 400 per arm and a note that the 20-observation minimum set the size.
8. **Export** a Markdown report and print to PDF. Would you send either to a colleague?

Ask each tester which statement they trusted least, and what they expected to find but couldn't.

## Stop the beta if

- any displayed number disagrees with a trusted reference,
- a tester acts on a result the tool marked descriptive only or mismatched because the warning was unclear, or
- the page makes any request beyond its own files.

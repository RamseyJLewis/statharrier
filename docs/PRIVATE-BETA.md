# StatHarrier private beta readiness

Date: 2026-12-24. Status: **not ready to invite testers.** The software is close. The open items are reviews and decisions that need people. Nothing here approves a release, a deployment or an invitation. A public development preview, if Ramsey approves one, is not this beta and closes no gate below.

## What the beta offers

Compare two conversion rates, and plan a sample size, in one browser page. Nothing typed into the page is sent or stored. It has no accounts, analytics or server.

It does not support early stopping, more than two variants, revenue or other continuous metrics, clustered data, or equivalence tests.

## Readiness

| Gate | State | Evidence, or what closes it |
|---|---|---|
| Calculations match independent references | Engineering check done. Not statistician approval | SciPy fixtures run in CI. The statsmodels cross-check is in the [finite-sample review](FINITE-SAMPLE-REVIEW-2026-12-23.md) |
| Finite-sample check of the test | Engineering check done. Not statistician approval | ChatGPT accepted the boundary fix at `6973e51` |
| Results explained without common misreadings | Engineering review done | A practitioner reads the wording in `report.mjs` |
| Automated phone, focus and print checks | Done | Chrome runs the full set in CI. Firefox and Safari run the main journeys at 600px and wider, without print in Safari. None of them proves network isolation |
| Qualified statistician's review | Open | Name a reviewer and send them the [review pack](STATISTICIAN-REVIEW.md) |
| Manual VoiceOver and NVDA pass | Open | On the final combined version. A check of the names a screen reader gets found that both arms' fields were read the same. Fixed, and tested in CI. It does not replace listening to one |
| Manual keyboard-only pass | Open | On the final combined version. An automated run with real key presses planned, compared and removed a result with focus always outlined |
| Manual Safari and Firefox check | Open | On the final combined version. The automated Safari check cannot choose a real file: Safari's automation could not read one even on a page with none of our code ([run 51454265236](https://github.com/RamseyJLewis/statharrier/actions/runs/51454265236)), so load a saved plan by hand in Safari. Its driver cannot print either, so print from Safari by hand. Include phone size and zoom. Emulated phones, 200% and 400% zoom and wide text spacing in Chrome are not a real phone |
| Manual check of printed output | Open | On the final combined version. Chrome's PDFs were read page by page. That does not cover paper |
| Feedback route | Open | Ramsey chooses. The page itself collects nothing |
| License | Open | Ramsey chooses. The repository is public and has no license file |
| Private deployment | Open | Ramsey approves the exact commit and address |
| Invitations | Open | Ramsey approves, after every gate above is closed |

Each gate closes on its own. Passing one does not imply another.

## Tester script (about 15 minutes, made-up numbers only)

0. **First look.** Open the page and choose "Uneven assignment" under the examples. In your own words, what is the page warning you about? Then remove the result.
1. **Compare.** Control 1,000 participants and 100 converters, variant 1,000 and 130, planned allocation 50. Expect a lift of 3.00 pp, an interval of 0.20 to 5.81 pp, p 0.0355 and "Reject equality" under Technical details. The answer at the top reads "B converted better than A. The difference is statistically significant, if the test ran as planned."
2. **Explain it.** In your own words, what does the result tell you? What does it not tell you?
3. **Sparse data.** Change control converters to 0. Expect "Descriptive only" and no p-value.
4. **Uneven assignment.** Control 1,000 and 100, variant 700 and 90, planned allocation 50. Expect an allocation mismatch warning before the reading.
5. **Mistake.** Enter more converters than participants. Expect the message to name the field.
6. **Plan.** Baseline 10%, target 12%, 50% allocation, 1,000 a day, alpha 0.05, power 80%. Expect 3,841 per arm and 8 days.
7. **Plan again.** Baseline 85%, target 95%, one-sided B > A. Expect 400 per arm and a note that the 20-observation minimum set the size.
8. **Read early.** Repeat step 6, choose "Use this plan for results", then enter step 1's numbers. Expect an early look warning showing 2,000 of 7,682 planned participants.
9. **Export** a Markdown report and print to PDF. Would you send either to a colleague?

Ask each tester which statement they trusted least, and what they expected to find but couldn't.

## Stop the beta if

- any displayed number disagrees with a trusted reference,
- a tester acts on a result the tool marked descriptive only or mismatched because the warning was unclear, or
- the page makes any request beyond its own files.

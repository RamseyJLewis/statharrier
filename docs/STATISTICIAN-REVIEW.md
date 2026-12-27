# Review pack for a statistician

Status: **not yet reviewed by a statistician.** This page is written so that you can start without reading the code. Please allow one to two hours. All data is made up.

StatHarrier compares two conversion rates and plans a sample size for a test with a fixed end. We are asking whether its methods and wording are acceptable for people who run website experiments and are not statisticians.

## What it calculates

For control A with x₁ converters among n₁ participants, and variant B with x₂ among n₂:

| Output | Method |
|---|---|
| Test | Pooled two-proportion z-test. z = (x₂/n₂ − x₁/n₁) / √(p̄(1−p̄)(1/n₁+1/n₂)), with p̄ = (x₁+x₂)/(n₁+n₂). No continuity correction. Rejects when p < α |
| Interval for the difference | Newcombe's score interval built from two Wilson intervals. Always two-sided at 1−α, even beside a one-sided test |
| Sparse data | No test when any observed or null-expected success or failure count is below 5. The rates and interval are still shown |
| Uneven assignment | Pearson chi-square against the planned split, flagged at 0.01. A flag makes the decision conditional. It does not hide the result |
| Sample size | Normal approximation: pooled variance under no difference, unpooled under the target. Then at least 20 expected successes and failures in each arm |
| Finite-sample check | Sums the probability of rejection over independent binomial outcomes, using the same rule as the test. Not an exact test |

α can be 0.0001 to 0.2. It does not adjust for early looks, several variants or metrics, or clustered data, and says so.

## Questions

For each one, please answer **accept**, **accept with a change** or **reject**.

### 1. Is the pooled z-test with a five-count screen acceptable?

Its false-positive rate is not exactly α. On our grid of 2,133 no-difference designs, the worst rates were 5.87% at α 5% and 1.56% at α 1%, both one-sided with very uneven arms. The worst two-sided rate at 5% was 5.60%. These are the worst on one grid, not limits. The planner shows this rate for each plan small enough to enumerate. [Details](FINITE-SAMPLE-REVIEW-2026-12-23.md)

### 2. Should enumerated power replace the 20-count planning minimum?

The minimum keeps planned tests away from sparse results, but it can ask for far more participants than 80% power needs. For 5% against 15%, the plan is 400 per arm, while enumeration needs 166. The page says when the minimum set the size. Today it stays.

### 3. Should sparse data get an exact test?

Today these results get no p-value. This is what common two-sided tests would give:

| Control | Variant | Fisher | Boschloo | Barnard | z-test we withhold |
|---|---|---:|---:|---:|---:|
| 2 / 400 | 9 / 400 | 0.0636 | 0.0561 | 0.0353 | 0.0336 |
| 0 / 100 | 10 / 100 | 0.0015 | 0.0010 | 0.0014 | 0.0012 |
| 4 / 1,000 | 14 / 1,000 | 0.0302 | 0.0274 | 0.0189 | 0.0179 |
| 3 / 200 | 10 / 200 | 0.0870 | 0.0736 | 0.0510 | 0.0484 |
| 1 / 500 | 6 / 500 | 0.1237 | 0.1117 | 0.0620 | 0.0579 |

The choice of test can change the decision at 5%, as in the first row. If you recommend one, please name it.

### 4. Is the interval clear beside the test?

The two use different methods, so they can point different ways.

- **Two-sided test at 5%, 95% interval:** across 72 designs, the chance of a disagreement was at most 1.44% (300 per arm, 5% against 7.5%) and typically 0.04%.
- **One-sided test:** disagreement is expected. With 100 / 1,000 against 124 / 1,000 and B > A, p is 0.0444, but the interval runs from −0.37 to 5.18 percentage points. The page explains this in words. Should it show a one-sided bound instead?

### 5. Is the caution about running past the plan enough?

When a result is checked against a saved plan, any total above the plan gets this caution:

> If the test was extended because of its results, this result is not reliable, however small the extension.

Above 10% over, the page also asks why. We chose 10% as a prompt. It is not a validated limit. The decision itself is not marked conditional, because the page cannot tell an innocent overrun from a results-driven one. Should it be?

### 6. Is the wording right?

Please read these, and mark anything a non-statistician could misread:

> The test rejects equal conversion rates at α 0.05 (p: 0.0355). This is not the probability that B is better.

> Reference-tested preview; not a sequential or multiple-comparison method.

This appears above the results when two or more of them have a p-value:

> These are 2 tests, each read on its own. The more tests you run, the more likely it is that at least one rejects equality although the rates are the same. StatHarrier does not adjust for this. Decide before the experiment which test counts.

Then try the four examples on the page and read what each one says.

### 7. Should very small alpha values stay available for uneven splits?

The page accepts α from 0.0001 to 0.2. With 3,800 against 200 participants, a true 3% rate in both arms and a one-sided test, enumeration gives a false-positive rate of about 1.6 times α at 0.01, 3.0 times at 0.001 and 6.1 times at 0.0001. In the case we tried, the page showed its low-count caution. Please reproduce this, then say whether to keep the range, change the warnings or raise the minimum α.

## Check it yourself

Compare the page with your own software. These cases cover the ordinary, uneven and one-sided paths:

| Control | Variant | Alternative | z | p | 95% interval, percentage points |
|---|---|---|---:|---:|---|
| 100 / 1,000 | 130 / 1,000 | two-sided | 2.103 | 0.0355 | 0.20 to 5.81 |
| 500 / 5,000 | 600 / 5,000 | two-sided | 3.196 | 0.0014 | 0.77 to 3.23 |
| 100 / 1,000 | 124 / 1,000 | B > A | 1.702 | 0.0444 | −0.37 to 5.18 |
| 60 / 600 | 60 / 400 | two-sided | 2.384 | 0.0171 | 0.86 to 9.39 |

Already checked by engineers, not by a statistician: 4,000 random comparisons matched statsmodels 0.15.0, and reference values from SciPy 1.17.0 run in CI. To reproduce the figures on this page:

```
node tests/review-pack-figures.mjs
python tests/generate-sparse-exact.py
```

## Your answer

Please return your name or role, the commit you reviewed, an answer to each question, and anything that should stop a private beta. Your review covers the methods and wording at that commit. It does not approve a release.

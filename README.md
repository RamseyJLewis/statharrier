# StatHarrier

**Plan the experiment. Know what the result means.**

StatHarrier is a browser-based experiment statistics and planning tool for analysts, growth teams and experimentation practitioners. The goal is to make two-group conversion comparisons and test planning transparent, without treating a p-value as a verdict on a business decision.

Part of **Harrier CX** — independent tools for digital experience teams.

## Current state

The default branch contains the original standalone calculator (`index.html`, formerly Statsig Calc). It compares two conversion rates and illustrates projected significance under entered assumptions. It is a prototype, not a validated power calculator or stopping rule. Use synthetic counts only.

The newer [development preview](https://github.com/RamseyJLewis/statharrier/pull/8) is a separate draft, built around:

- Fixed-horizon binary conversion analysis, confidence intervals and absolute/relative lift.
- Sample-ratio diagnostics and approximate power, sample size and duration planning.
- Local report exports and explicit statistical assumptions.

The development preview is undergoing numerical and practitioner review; it is not a finished private beta. Sparse samples, early stopping, repeated observations and multiple comparisons can invalidate conclusions. Planning estimates are not guarantees.

## Tech stack

- **Legacy calculator:** HTML, CSS and vanilla JavaScript.
- **Development preview:** native browser ES modules and Node.js for builds and tests; independent SciPy reference fixtures (not a runtime requirement).
- **Quality checks:** Node's test runner, browser automation and GitHub Actions in the development branch.

No database, account service or external runtime API is required by the development preview.

## Explore locally

To inspect the original calculator, open `index.html` using synthetic inputs. The newer preview's reproducible build instructions and method notes are on the [development branch](https://github.com/RamseyJLewis/statharrier/tree/claude/project-thread-maf53b-firefox). Do not substitute either for an experiment design review.

Built by [Ramsey Lewis](https://ramseyjlewis.com).

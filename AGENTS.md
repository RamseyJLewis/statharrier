# Harrier CX design language (working brand)

Parent: **Harrier CX Systems**. Public brand: **Harrier CX**. TagHarrier stays the flagship and is maintained separately. Use the same design vocabulary in this repository; do not change the TagHarrier or personal-site repositories here. Names are provisional pending availability checks.

## Visual system (Harrier CX 0.2.0)
- Canonical system: Harrier CX portal `design/tokens.css`. Graphite #101820, inset #121e27, panel #1a2832, text #f1f5f9, secondary #c0cdd5, metadata #a9bac5. Bright actions use graphite text.
- Glacier #a5d8ef common wing emblem, product accent: Tag #8fb8cf, Stats #a5d8ef, Audience #a9d7bf, Ideate #dfbf88. Report surfaces use paper #f1f5f9 with graphite ink and secondary #405663. No cross-origin assets.
- IBM Plex/system sans and mono, tabular metrics, 5px corners, generous spacing, meaningful task labels, visible keyboard focus. Preserve mobile overflow protections and print limitations. Verify actual contrast and real-browser behavior; token contrast tests are not accessibility certification.

## Build and release workflow
Work from the roadmap branch or a small feature branch based on it. Preserve original prototype history and public MIT terms where already present; do not imply trademark registration. Add versioned synthetic fixtures, tests, documented limitations, and exact test outcomes. Review in draft PR before merge or deployment. No credentials, client data, hosted paid services, live target requests or account changes without separate approval. Never label mocked capabilities production-ready. Do not modify TagHarrier, combine codebases or share authentication secrets in this work.

## This repository
Read [ROADMAP.md](ROADMAP.md) before changing code; prioritize the next sprint's validation and safety gates. Keep all prototype and release limitations explicit.

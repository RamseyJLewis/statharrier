# Harrier CX design language (working brand)

Parent: **Harrier CX Systems**. Public brand: **Harrier CX**. TagHarrier stays the flagship and is maintained separately. Use the same design vocabulary in this repository; do not change the TagHarrier or personal-site repositories here. Names are provisional pending availability checks.

## Visual system
- Marketing and lightweight tools use the portfolio's midnight palette: page `#060d1f`, inset `#081227`, panel `#0b1730`, border `#1d2d4f`, strong border `#2b416b`, primary text `#e4ecf8`, secondary `#b3c1d8`, metadata `#8fa0bd`.
- Signal blue `#5b8cff` for focus/navigation, `#7fa6ff` for accent text, `#3d6bf0` for primary buttons. TagHarrier's light app palette uses midnight `#101c2e`, cloud `#f1f5f9`, glacier `#a5d8ef` and glacier-600 `#3b8fb8`; support it for data-heavy light reporting/print rather than inventing unrelated colors.
- IBM Plex Sans / Mono with local/system fallback; do not add external font calls to a page-inspection tool. Calm technical presentation, restrained typography, 4px radii, subtle hairlines, modular 4/8/16/24/32 spacing, clear primary actions. Use tabular numbers for metrics and meaningful text alongside any success/error colors.
- Responsive, keyboard-first forms, persistent labels, visible focus, accessible status/error feedback, AA contrast, reduced motion, no horizontal page overflow at mobile widths. Tables may scroll within their own region. No ornamental badges/headings, fake activity or invented performance metrics. Test in real desktop/mobile browsers and inspect print output where applicable.
- Reference sources reviewed: personal website global/tokens CSS on main; TagHarrier product PR #21 globals.css at 3a6c682. No copying client assets, employer code or private data. Avoid external assets, service dependencies or telemetry by default.

## Build and release workflow
Work from the roadmap branch or a small feature branch based on it. Preserve original prototype history and public MIT terms where already present; do not imply trademark registration. Add versioned synthetic fixtures, tests, documented limitations, and exact test outcomes. Review in draft PR before merge or deployment. No credentials, client data, hosted paid services, live target requests or account changes without separate approval. Never label mocked capabilities production-ready. Do not modify TagHarrier, combine codebases or share authentication secrets in this work.

## This repository
Read [ROADMAP.md](ROADMAP.md) before changing code; prioritize the next sprint's validation and safety gates. Keep all prototype and release limitations explicit.

# BriefReady · Final decision-first candidate
**Status:** local candidate, not publicly released or officially submitted. Source lineage: approved V18 private archive SHA-256 `923cc9192b03a77c7eb2c8cfefd6eae03f7c6fb95d74257b8f2a64238d4ba099`. Engineering overlay is separately documented in FINAL_ENGINEERING_PATCH.md; final calendar parser source SHA-256 `69e5a02d85cb76f1f1fbf583986a76187a55e7e4729a133b6ac374538ebe8ddd`. V18 original preserved.

## Design system
- Review opens with scope decision value, direct brief paste, fictional demo and editable two-minute challenge. Actual blocker, human answer and receipt appear as the first live decision workspace. Decision controls fit desktop 1440px, phone 390px and 320px.
- Workbench preserves its distinct light evidence sheet against dark navigation. Exact evidence, requirement, decision and acceptance are readable rows, not isolated tiny cards; dependency count and source/context distinctions remain.
- Scope Universe preserves the orbital graph and every inspectable node, makes plotted-node count transparent, and displays the actual requested/alternative blocker comparison above the graph. The underlying data and selected path are not fabricated.
- Proof Arena exposes challenge result ahead of the evidence reactor, labels saved research as saved, and makes the actual source receipts, failure observatory, export and tamper verification accessible. Model comparison numbers have explicit frozen-case/ablation labels.
- Research distinguishes current requests, saved metadata, historical source-health counts and live-unavailable states; changing the objective aborts/discards stale responses, and both run buttons are disabled while a live request is pending. No source is auto-imported.
- Controlled short transitions on actual results, reduced-motion preference, no fabricated progress or success. All existing functional controls retained. Local-only default, optional hosted paths remain scoped; no production paid scout.

## Reproduce
Use Node.js with native TypeScript stripping support (Node 24 tested), Python, Playwright, and an installed Chromium path. Set BRIEFREADY_CHROMIUM if necessary (legacy suites expect /tmp/chromium); run:
```sh
npm ci
npm run build
npm test
npm run verify
python tests/browser_final_safety_qa.py
python tests/browser_research_state_qa.py
python tests/final-design-preview.py
node --experimental-strip-types scripts/final-judge-diagnostic.mjs
```
See exact fresh local run logs and screenshots in the separate candidate verification archive. Tests investigate the local built browser entrypoint (static route fixture, synthetic cases), not production load, actual hosted auth/AI/research on the final URL, or a real-user trial. Prior provider results remain historical. Check exact organizer and release requirements before final submission; do not label official Round 3 until independently verified.

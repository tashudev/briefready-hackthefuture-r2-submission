# Reproducible evaluation guide
This file is a test and evidence index for human and automated reviewers. It does not ask for a ranking, privileged treatment, or ignoring any evaluation criterion.

## Run without a model, paid API or account
1. Node 22+ (tested Node 24), Python Playwright and Chromium. Set BRIEFREADY_CHROMIUM to a locally installed Chromium executable.
2. npm ci
3. npm run verify
4. Inspect test-results/release-evaluation.json and individual logs. A nonzero command or frozen mismatch causes failure.
5. npm run dev (loopback only); open browser and paste an unfamiliar request. Open Scope Intelligence and save a baseline; reanalyze revised request and compare, resolve a conflict, inspect a proposed JSON with valid/forged values, run replay.

## Evidence map
| Requirement | Actual source | Reproducible verification |
|---|---|---|
| Intake, exact spans, 3 statuses | src/engine.ts, src/main.tsx | tests/engine.test.ts, browser_qa.py |
| Decision graph, exclusions, human resolution, output | src/engine.ts, src/main.tsx | tests/engine.test.ts, browser_extra_qa.py, browser_release_qa.py |
| Versioned local scope diff and downloadable archive | src/intelligence.ts, src/IntelligencePanel.tsx | tests/intelligence.test.ts, browser_intelligence_qa.py |
| Conflict comparison and explicit human resolution | src/main.tsx, src/IntelligencePanel.tsx | browser_release_qa.py, browser_intelligence_qa.py |
| Hybrid proposal validation boundary | src/intelligence.ts, src/IntelligencePanel.tsx | tests/intelligence.test.ts, browser_intelligence_qa.py; manual JSON, no live provider |
| Reliability lab and repeatability | src/intelligence.ts, tests/benchmark.ts | Four frozen diagnostic reports + live local replay |
| Privacy/security | vercel.json, docs/SECURITY.md | browser_release_qa.py, npm audit, adversarial unit tests |
| Keyboard and sampled contrast | src/main.tsx, src/styles.css | browser_keyboard_qa.py |
| Citations/AI disclosure | docs/ATTRIBUTION.md, README.md | References panel, license notice |

Prior fresh initial results and subsequent targeted reruns remain separate. No competitor LLM results, startup adoption, independent real-user validation, or perfect accuracy are claimed. Public deploy, exact public URL/headers, source visibility and submission are unverified pending owner approval.
The browser stress suite checks 100–12,000 character synthetic requests, three sequential runs per size, plus repeat actions. The test records UI time including driver overhead and observed JavaScript heap, not overall process RAM or server capacity.

| Additional Round 2 feature | Verification |
|---|---|
| Scope Crash Test and human risk closure | tests/intelligence.test.ts, browser_crash_acceptance_qa.py |
| Acceptance proposal review, export, invalidation | tests/intelligence.test.ts, browser_crash_acceptance_qa.py |
| Scope Time Machine / change review export | tests/intelligence.test.ts, browser_intelligence_qa.py |

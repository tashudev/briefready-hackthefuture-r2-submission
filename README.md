# BriefReady | Evidence before agreement

HackTheFuture Round 2 source review candidate. BriefReady turns vague project requests into an editable, evidence-linked scope brief: distinguish confirmed, unclear and missing requirements; prioritize unanswered decisions; preserve exact source span receipts; and require explicit human answers before changing the readiness state.

Owner-approved release not yet issued. This is a separately sanitized source snapshot, not a submitted entry or an open-source license grant. Original implementation is AI-assisted (ChatGPT) under Harshit Shah's responsibility. Exact registration identity and eligibility are subject to the organizer's confirmation.

## Run and verify

Node 22+ with native TypeScript stripping (Node 24 tested).
```sh
npm ci
npm run build
npm test
node --experimental-strip-types --test tests/scope-debt.test.ts
npm run dev
```
Open the loopback URL; no account, API key, payment, real client data or GPU is needed for the core workflow. To run full browser verification, install Python Playwright and Chromium, point BRIEFREADY_CHROMIUM to your local executable (legacy harnesses may expect /tmp/chromium), then run npm run verify. This also contains a dependency audit and may need public network connectivity. Outputs go to test-results/. The previous README and original private logs are not part of this candidate.

## Reviewer journey

1. Paste a new fictional project request or open a clearly labelled sample.
2. Inspect exact receipts and prioritized unresolved decisions; answer explicitly or leave open.
3. Open the Workbench, Time Machine, Scope Universe, hybrid review or Proof Arena; hypothetical scenarios cannot silently confirm decisions.
4. Modify a material requirement and inspect invalidated dependencies, Scope Debt and acceptance conditions. A SHA-256 passport checks integrity, not signature, authorship, or agreement.
5. Export an editable brief; manual wording is kept separate from verified evidence. The local flow is browser-first; optional provider and cloud memory paths require separate setup and permission.

The working deployment is https://project-cwhoz.vercel.app/. The archive behind this mirror was matched to anonymous public HTML, JS and CSS fingerprints. The exact runtime code, dependency lock, API, test logic, configuration, research runtime and frozen fixtures are retained; two historical synthetic provider records have only their private session URL redacted. Historical docs explicitly describe the release state and tests at their original point in time and must not be mistaken for current live status. See docs/SOURCE-ARTIFACT-MAP.md for the matching evidence, docs/FINAL_FEATURE_MAP.md for concrete feature paths, docs/EVALUATOR_README.md for the test map and docs/FINAL_SCOPE_DEBT.md for the denominator definitions.

## Limitations and next round

English-first conservative deterministic gate, bounded extraction and synthetic tests, not an independent user study or security certification. A cross-clause numeric date format may remain unclear. Optional paid Adaption production inference is not enabled; live cloud authentication/isolation has not been certified. Local sessions disappear on reload; export when needed.

Three genuinely future milestones, not presented as implemented: (1) multi-source reconciliation with attribution/conflict review; (2) revision-bound multi-stakeholder agreement with explicit consent and invalidation; (3) delivery-evidence verifier mapping actual artifacts to approved acceptance criteria with replayable receipts.

Build provenance records the original personalized opening time (28 December 2026, 10:00 IST) and start at 10:01:29 IST (docs/BUILD_STARTED_UTC.txt). A later group notice moved the opening to 29 December; organizer clarification of eligibility is pending. No organizer acceptance or hackathon win is implied.

## Attribution and rights

Research inspiration and methods are described in docs/ATTRIBUTION.md, src/references.ts and docs/FINAL_SCOPE_DEBT.md. Referenced projects and institutions are not code authors, sponsors of this implementation, or endorsers. Third-party libraries and their notices remain in docs/THIRD_PARTY_LICENSES.txt and package-lock.json. Model reference metadata and model cards retain source attribution; no model weights are bundled. Original project rights and release licensing are for the owner to decide; this candidate grants no new license and omits all private handoff materials.

# Scope-limited security design & checks
| Risk | Control | Evidence |
|---|---|---|
| User-provided prompt injection | Input treated as text, no model/tool calls, instruction-like phrases flagged | Engine and Chromium test |
| Forged evidence / false confirmation | Field/schema/offset/full-clause exact quote checks, semantic confirmation independent of candidate adapter, reject unknown field | Focused tests; synthetic labelled audit |
| HTML/script injection | React text rendering, no innerHTML injection; CSP blocks external code and objects | Browser hostile markup fixture not executed |
| Private client data exposure | In-browser in-memory input, no storage, no external request | Browser localStorage/sessionStorage and request interception |
| Unbounded processing / repeated content | Input and answer caps; bounded queue; one-time clause index; duplicate receipts | 12k stress, repeated evidence test |
| Weak output trust | Copy/export preserves unresolved decisions and raw source; draft edits separately labelled | Actual export bytes/clipboard identical |
| Secrets and credential scope | No keys, account, third-party API or database | Source inspection and network test |
| Dev tooling vulnerabilities | Dependency audit, patched build tool, loopback-only dev preview, deploy static assets | Initial/final npm audit snapshots; build and tests |

No enterprise certification or formal security proof. Rendered Markdown in other tools may interpret user text; treat exported text as untrusted source. No public deployment verified yet. Static host header verification must follow an approved deployment. 


## Optional Adaption boundary (V3)
Default engine remains local; no credentials are shipped. Explicit opt-in permits bounded numbered clauses only. Treat external output as data; validate schema, allowed field, clause ID, duplicates and canonical source quote. Suggestions cannot mutate confirmed requirements. Server adapter has 18 s timeout, token ceiling, no tools, no raw logs and no-store response. In-memory quota is only a private experiment guard, not distributed spend control. Free plan does not promise the Builder no-training benefit; do not send confidential client input. No API key exists yet; local browser-to-workspace secure entry was inaccessible, so no key was created or exposed. Tests exercise actual external chat response replay and mocked transport, not actual app end-to-end inference. Production API availability, public-host security, rate limits and durable cost controls remain deployment gates.

## Local learned suggestion boundary (V4)
The local TF-IDF nearest-neighbor classifier uses only frozen synthetic training examples and runs in browser memory. It has no network, model tools, raw persistence or credential access; user input is not training data. It may return wrong categories, so every suggestion has the canonical original source clause, explicit review-only status and a human decision action. It never modifies the deterministic exact-evidence ledger or readiness. Domain eligibility and margin-based abstention reduced observed false suggestions; retain first failure results and report coverage separately from suggestion precision. No claims of formal semantic correctness or independent real-world model accuracy.

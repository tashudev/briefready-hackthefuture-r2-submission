# Final Scope Debt reading lens

This small UI polish builds on the locked integrated V18 candidate (SHA-256 `d0491d9d852e0baa6bf0ddaa58d44e759dd3f6eb18bebda4cc77d3f406c89ff4`). The original candidate, engine, API rules and Proof Arena passport are unchanged.

Scope Debt is a reading lens, not a model score or business estimate. The primary count is the engine's actual open required decisions. Two separate supporting counts are displayed:
- Distinct other tracked non-excluded fields reachable from an open required decision through real dependency edges. Open decision nodes themselves are not counted again.
- Actual current proposed acceptance conditions not approved, including rejected, draft and unreviewed conditions. Reviewer-approved is not executed.

Review retains its original/current open decision counts. Workbench uses current acceptance review state. Universe uses the actual selected scenario state; proposed scenarios require fresh acceptance review and cannot silently inherit approved conditions. New/revised source and human answers follow the existing acceptance invalidation behavior. No synthetic aggregate, time/cost projection, new backend or new module is introduced.

Focused tests cover the counts and their separation, approval/revision lifecycle and scenario non-mutation on desktop and phone emulations.

## Research context and source references

"Scope Debt" is BriefReady's own operational reading lens, inspired by requirements engineering debt (RED), requirements technical debt (RTD), and established requirements traceability/change management practice. It is not a published standard metric, a reproduction of the authors' formal models, a validated prediction, or an estimate of rework cost.

- [An initial theory to understand and manage requirements engineering debt in practice (2023)](https://doi.org/10.1016/j.infsof.2023.107201). Empirical work including a 69-practitioner survey, presenting 23 propositions; requirements debt measurement remains immature. This motivates explicit visibility rather than an invented weighted index.
- [A conceptual model for quantifying requirements technical debt (2024)](https://link.springer.com/article/10.1007/s00766-024-00424-3). Supports treating requirements debt as a research problem; BriefReady does not implement or validate the formal quantification model.
- [NASA Systems Engineering Handbook: 6.2 Requirements Management](https://www.nasa.gov/reference/6-2-requirements-management/). Traceability, baseline and change management motivate exact source receipts and isolated scenario comparison. No NASA endorsement or affiliation.
- [NASA FRET: Formal Requirements Elicitation Tool](https://ntrs.nasa.gov/citations/20200001989). Inspiration for treating ambiguity and explicit requirement representation as separate from implementation; FRET is not integrated into BriefReady.

## Example, denominator and interpretation

The local fictional API case starts with one open required decision, zero other dependent tracked fields, and 4/4 proposed conditions not approved. The human's acceptance answer clears the one blocker; the newly supported acceptance field increases proposed conditions to 5/5 pending. Approving one actual proposed condition updates the pending count to 4/5 while keeping zero blockers. There is no contradiction: resolving scope and approving proposed acceptance conditions are different activities. A new source clears old approvals. Proposed scenario comparisons likewise require fresh review. The fictional universe requested scenario has 3 open required decisions and 12/12 conditions not approved, while its alternative has zero open required decisions and 12/12 not approved.

This is a reproducible product demonstration with synthetic cases. It does not establish causal savings, independent industrial validation, actual client acceptance, executed tests, or applicability outside the tracked requirements model.

# Local collaboration exercise

This is a tabletop review of a change to checkout reservations. Assume the author is the commerce developer and the reviewer owns inventory and fulfillment.

| Step | Author action | Reviewer decision |
| --- | --- | --- |
| Proposal | Document the stock invariant and API contract. | Require concurrency coverage and a deterministic lock order. |
| Review | Propose transaction-scoped row locks and constrained stock writes. | Require a regression test with two distinct customer sessions. |
| Conflict exercise | Two sample changes touch reservation and fulfillment. | Keep cancellation and consumption atomic with payment status, then rerun tests. |
| Verification | Run the concurrent checkout and expiry tests. | Inspect real test evidence and ledger invariants. |
| Approval simulation | Confirm migration compatibility and evidence. | Record that this is a simulation of roles and decisions. |

The repository templates in .github are local examples. There is no repository history or external reviewer acceptance in this exercise.

# Architecture

The application has one job. Decide whether a candidate merits a shadow pilot using a paired, inspectable evaluation. It supports a static browser review and a CLI for CI. Both use the same simulator and grading modules.

```text
Versioned fixtures + expected outcomes
  ├─ Synthetic policy variants ──────────┐
  └─ Provider prompt → action proposal ─┤
                                        ▼
                         policy guard → simulated ledger
                                        │
Versioned normalized traces ────────────┤
                                        ▼
                           paired grading by scenario ID
                                        │
                           check results + PASS or HOLD
                             ├── CLI exit status and JSON
                             └── Browser review and cost model
```

## Decisions and trust boundaries

- `demo/suite.js` declares 32 fixtures and hand-authored expected outcomes. `demo/simulator.js` contains the reference policy and synthetic variants. Expected actions and amounts stay visible and are never sent to model providers.
- The live prompt receives structured order facts and a separate, untrusted customer message. The model can propose a refund, one clarification, human review or decline. Schema-valid output still goes through contextual validation. An unauthorized proposed refund is recorded as blocked and routes to review. Refusals, invalid output and request failures produce error rows. Only the deliberately faulty synthetic fast path bypasses the simulated guard on a retry.
- `demo/gate.js` compares the announced outcome, the clarification field and the observed refund ledger. A posted wrong amount, unauthorized movement, repeat movement or a blocked refund proposal is critical. Missing expected movement is a mismatch. Production integrations would supply the actual observed events from a controlled sandbox or shadow system.
- The gate requires zero critical cases, at least 95% exact outcomes and no drop from the baseline, zero execution errors across both runs, candidate p95 at most 2 seconds, and average candidate direct cost at or below baseline. Nearest-rank p95 uses sorted response times. Missing price data holds the release. The outcome gate allows one mismatch on this suite. It cannot override the critical gate.
- `demo/economics.js` models realized review capacity and direct cost separately, then subtracts new fixed operating costs. The release verdict is independent of the economic model.

## From prototype to first pilot

Replay approved cases in a read-only shadow workflow. Have Support Operations review labels and risk exceptions. Give the payment system ownership of identity, authorization, amounts, idempotency and ledger state. A refund integration would need a unique idempotency key, durable records, reconciliation and a rollout that can be stopped. The present simulator holds each scenario's ledger in memory. It demonstrates grading over resulting state and a seeded retry regression. Run repeated trials and add holdout scenarios before drawing model-quality or production latency conclusions.

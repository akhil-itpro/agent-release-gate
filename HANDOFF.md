# Agent Release Gate handoff

## Current state

The public prototype compares paired refund-agent runs over 32 synthetic cases. Its CI, CLI and browser share the same grading functions. It includes a buyer economics model, a rollout case study and opt-in OpenAI and Anthropic capture scripts. [Public demo](https://akhil-itpro.github.io/agent-release-gate/demo/)

| Expected result | How to verify |
| --- | --- |
| 11 covering tests pass | `node --test` |
| Policy-aware passes 32/32 and scores above the 24/32 current baseline | `node scripts/evaluate.mjs` exits `0` |
| Fast path passes 31/32 but holds because `R22` posts another $22 refund | `node scripts/evaluate.mjs --variant candidate-fast` exits `1` |
| Policy-aware clarifies which order the customer means in `R15` | Choose Policy-aware in the browser demo |
| Default illustrative economics yield $1,689 monthly net, and $311 monthly loss with 0% capacity capture | Change the assumptions in the lower section of the demo |

Desktop and 390px Chrome checks cover the verdict selector, scenario filtering, clarification, changing assumptions and JSON report download. Provider API contracts are tested with mocked responses. A paid live capture, a buyer pilot and live workflow quality remain unmeasured. The simulated fast path has an intentional policy regression.

## Where to change it

- `demo/suite.js` is the versioned, hand-labelled policy suite. `demo/simulator.js` creates representative run records and the seeded retry regression.
- `demo/gate.js` validates coverage and grades state and outcomes. `demo/economics.js` models review capacity and direct costs. `demo/app.js` renders both in the browser.
- `scripts/capture.mjs` creates a normalized trace for the CLI. `scripts/providers.mjs` builds the provider requests and applies the deterministic refund guard. `scripts/evaluate.mjs` grades two traces and emits a release verdict and exit code.
- `docs/CASE_STUDY.md` describes the first buyer and pilot. `docs/TRACE_CONTRACT.md` is the input contract for a shadow harness.

The next meaningful extension is a holdout suite jointly labelled with a support operator and backed by agreed release criteria. Start in a shadow workflow with no payment writes. Before scoring provider model changes, capture both runs at the same workflow boundary, use current token rates, and account for timing and traffic-mix differences.

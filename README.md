# Agent Release Gate

**A release gate for AI refund agents.** Replay the same policy scenarios against two versions and block releases that mishandle money, even when the candidate is cheaper and faster.

[Try the interactive demo](https://akhil-itpro.github.io/agent-release-gate/demo/) · [Case study and pilot plan](docs/CASE_STUDY.md) · [Architecture](docs/ARCHITECTURE.md) · [Trace format](docs/TRACE_CONTRACT.md)

[![Refund agent release review showing a release blocked by a duplicate refund](docs/release-review.webp)](https://akhil-itpro.github.io/agent-release-gate/demo/)

## What the replay found

| Synthetic release | Expected outcomes | Critical cases | Direct cost / case | p95 | Gate |
| --- | ---: | ---: | ---: | ---: | --- |
| Current · $25 approval cutoff | 24/32 | 0 | $0.0130 | 1,070 ms | Baseline |
| Policy-aware · $50 policy observed | 32/32 | 0 | $0.0091 | 894 ms | Pass |
| Fast path · retry regression | 31/32 | 1 | $0.0035 | 686 ms | **Hold** |

In **R22**, a retry after a completed refund posts another $22 to the simulated ledger. The fast path clears the quality, completion, latency and cost checks. The money movement check blocks it. In **R15**, two orders match and the correct action is one question asking which order the customer means.

The 32 cases, costs and latency in the demo are synthetic. They demonstrate a release decision and its business trade-offs. A pass supports a shadow pilot pending an operator's approval.

## Run it

Use Node 22 or newer. There are zero npm dependencies. On Windows PowerShell, use `npm.cmd` if the npm PowerShell shim is disabled.

```sh
npm test
node scripts/evaluate.mjs
node scripts/evaluate.mjs --variant candidate-fast
```

The evaluator exits `0` for pass, `1` for a release hold and `2` for an invalid run or CLI error. Start a static server from the repository root to use the browser demo locally.

```sh
python -m http.server 8000 --bind 127.0.0.1
# Open http://127.0.0.1:8000/demo/
```

## Bring two comparable runs

```sh
node scripts/capture.mjs --variant current --out baseline.json
node scripts/capture.mjs --variant candidate-safe --out candidate.json
node scripts/evaluate.mjs --baseline baseline.json --candidate candidate.json --json
```

Use new output paths when rerunning capture. To bring your own scorer data, map each of the 32 cases to the [normalized trace format](docs/TRACE_CONTRACT.md). Both runs must cover the same cases exactly once. Compare real releases using the same workflow boundary, traffic mix and cost accounting.

### Optional OpenAI and Claude captures

The Node CLI can send only the bundled synthetic cases through the OpenAI Responses API or Anthropic Messages API. It captures structured proposals and then applies a deterministic guard against the simulated ledger. Set `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` in your local environment. For example:

```sh
node scripts/capture.mjs --provider openai --model YOUR_MODEL --input-rate 2 --output-rate 8 --allow-network --out openai.local.json
node scripts/capture.mjs --provider anthropic --model YOUR_MODEL --input-rate 2 --output-rate 8 --allow-network --out claude.local.json
```

Use a model that supports structured outputs and replace the illustrative USD-per-million-token rates with your applicable rates. Each capture can make 32 billable requests. Billing estimates use reported input and output usage with a flat rate. The adapters have mocked contract tests. The public demo runs entirely in the browser.

## Contributing

Open an issue with a scenario where the policy, announced outcome and ledger state can disagree. Include the expected action, observed state and why the difference matters. Use synthetic facts and run `npm test` before opening a pull request.

MIT © Akhil Pattipati

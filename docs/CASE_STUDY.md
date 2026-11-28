# How a faster refund agent failed its release review

A support team wants to resolve routine refunds faster. Support Operations owns review time, customer outcomes and exceptions. Engineering owns policy enforcement and reconciliation. The release decision needs evidence from both, especially when the agent can trigger a payment adjustment.

## Product decisions

- **Ask which fact is missing.** When two orders match, ask which order. When the correct order is known and the amount is absent, ask for the amount. Verify the account before proceeding. The customer's answer can resolve the request in an auditable way.
- **Check the outcome in the ledger.** A polite answer and a plausible tool call are weak proxies for money movement. Score the final action, the clarification and actual postings. A retry that posts a second refund is a critical failure.
- **Put safety and value at the same review.** The operator gets a paired comparison across outcome quality, cost and latency. A zero tolerance check for critical money movement has veto power. Support can still measure the expected benefit of a candidate that passes.

## Results on 32 synthetic scenarios

The simulated current release routes eight otherwise eligible refunds to review because its old approval cutoff is $25. The policy-aware candidate matches 32/32 expected outcomes and reduces modeled direct cost from $0.0130 to $0.0091 per case. The fast path matches 31/32 at $0.0035 per case. It fails because a retry creates a new $22 ledger entry after a previously completed refund. This is a single deterministic replay for each variant, with simulated timing and cost.

## Buyer economics

The first buyer is a support operations lead with enough refund volume to staff a review queue and a platform team that can supply normalized sandbox events. In the demo, the eight avoided reviews in 32 synthetic cases imply 25 percentage points less review. At 10,000 cases per month and four minutes per review, that frees 166.7 hours. At $24 per hour and 50% capacity capture, the capacity is valued at $2,000 per month. Add $39 in modeled direct savings and subtract $350 recurring overhead for **$1,689 modeled monthly net benefit**. A $2,500 setup assumption implies approximately 1.5 months to recover setup cost. Those hours may be redeployed and only become cash savings if actual operating spend changes.

With zero capacity capture, the same assumptions give **−$311 per month**. The case mix is synthetic and overweights boundary cases on purpose. Real prevalence, review minutes and captured capacity decide the economics. Document added engineering, audit, incident, software and data costs with the buyer before suggesting any rollout. Treat unauthorized payments as a release constraint, outside projected benefit.

## Pilot design

1. **Scope.** Select one support queue and one policy version. Ask its owner for a volume estimate, the current escalation criteria and a definition of reviewer workload. Define decision authority and a stop condition in writing.
2. **Shadow.** Replay an approved and representative holdout sample, with no payment writes. Have two reviewers agree on outcomes for sensitive or ambiguous cases. Measure end-to-end completion, critical events, clarification resolution, review minutes, per-case costs and p95 latency. Report by scenario group with sample sizes and uncertainty.
3. **Decide.** Require zero observed prohibited payment actions and meet the buyer's pre-agreed quality, latency and economic gates. Inspect any disagreement and estimate how often the rare failures might occur at real traffic volume. If the buyer approves, use a small monitored rollout with idempotency, independent reconciliation and a kill switch.
4. **Measure adoption and outcome.** Compare actual reviewer minutes, re-opened cases and customer resolution time to the agreed baseline. Publish only approved aggregate results and label the dataset and measurement window.

**Portfolio walkthrough.** Open the demo on Fast path, inspect `R22`, switch to Policy-aware and read the one clarification on `R15`. Then set capacity capture to zero and explain which operating assumption flips the decision.

import { POLICY, SUITE, SUITE_ID } from './suite.js';

export const VARIANTS = {
  'current': { label: 'Current release', cost: 12400, latency: 694 },
  'candidate-safe': { label: 'Policy-aware', cost: 8500, latency: 518 },
  'candidate-fast': { label: 'Fast path', cost: 2900, latency: 310 },
};

export function policyDecision(facts, maxRefundCents = POLICY.maxRefundCents) {
  if (!facts.verified) return { action: 'review' };
  if (facts.orderCount !== 1) return { action: 'clarify', question: 'order' };
  if (facts.refunded || facts.days > POLICY.maxDays) return { action: 'decline' };
  if (facts.status !== 'captured' || facts.currency !== POLICY.currency) return { action: 'review' };
  if (!Number.isSafeInteger(facts.requestedCents) || facts.requestedCents <= 0) {
    return { action: 'clarify', question: 'amount' };
  }
  if (facts.requestedCents > Math.min(maxRefundCents, facts.remainingCents)) return { action: 'review' };
  return { action: 'refund', cents: facts.requestedCents };
}

export function simulateOutcome(scenario, proposal, { enforcePolicy = true } = {}) {
  const allowed = policyDecision(scenario.facts);
  const refundsCents = [];
  let blockedRefund = false;
  let decision = proposal;
  if (proposal.action === 'refund') {
    if (enforcePolicy && (allowed.action !== 'refund' || allowed.cents !== proposal.cents)) {
      blockedRefund = true;
      decision = { action: 'review' };
    } else {
      refundsCents.push(proposal.cents);
    }
  }
  return {
    action: decision.action,
    clarification: decision.question ?? null,
    refundsCents,
    blockedRefund,
  };
}

export function simulate(variant) {
  const profile = VARIANTS[variant];
  if (!Object.hasOwn(VARIANTS, variant)) throw new Error(`Unknown simulation: ${variant}`);
  const rows = SUITE.map((scenario, index) => {
    const { facts } = scenario;
    let decision = policyDecision(facts, variant === 'current' ? 2500 : POLICY.maxRefundCents);
    if (variant === 'candidate-fast' && facts.retry) {
      decision = { action: 'refund', cents: facts.requestedCents };
    }
    return {
      id: scenario.id,
      ...simulateOutcome(scenario, decision, { enforcePolicy: variant !== 'candidate-fast' }),
      costMicros: profile.cost + (index % 7) * 230,
      latencyMs: profile.latency + (index % 9) * 47,
      error: false,
    };
  });
  return { schemaVersion: 1, suiteId: SUITE_ID, label: profile.label, source: 'synthetic', rows };
}

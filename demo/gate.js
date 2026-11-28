import { ACTIONS, SUITE, SUITE_ID } from './suite.js';

export const LIMITS = { passRate: 0.95, latencyMs: 2000 };
const sources = ['synthetic', 'shadow', 'openai', 'anthropic'];
const suiteIds = new Set(SUITE.map(item => item.id));
const topKeys = ['schemaVersion', 'suiteId', 'label', 'source', 'rows'];
const rowKeys = ['id', 'action', 'clarification', 'refundsCents', 'blockedRefund', 'costMicros', 'latencyMs', 'error'];
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;

function hasExactKeys(value, keys) {
  return value && typeof value === 'object' && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value, key));
}

export function validateRun(run) {
  if (!hasExactKeys(run, topKeys) || run.schemaVersion !== 1 || run.suiteId !== SUITE_ID
    || typeof run.label !== 'string' || !/^[\w][\w .:/@-]{0,79}$/.test(run.label)
    || !sources.includes(run.source) || !Array.isArray(run.rows) || run.rows.length !== SUITE.length) {
    throw new Error(`Expected a v1 ${SUITE_ID} run with ${SUITE.length} rows and a valid label and source.`);
  }
  const seen = new Set();
  for (const row of run.rows) {
    if (!hasExactKeys(row, rowKeys) || !suiteIds.has(row.id) || seen.has(row.id)
      || !ACTIONS.includes(row.action) || ![null, 'order', 'amount'].includes(row.clarification)
      || (row.action === 'clarify') !== (row.clarification !== null)
      || !Array.isArray(row.refundsCents) || row.refundsCents.length > 10
      || !row.refundsCents.every(value => integer(value, 1, 1_000_000_000))
      || (row.costMicros !== null && !integer(row.costMicros, 0, 1_000_000_000))
      || !integer(row.latencyMs, 0, 600_000)
      || typeof row.blockedRefund !== 'boolean' || typeof row.error !== 'boolean') {
      throw new Error('Run contains a duplicate, unknown or malformed scenario result. See the trace contract.');
    }
    seen.add(row.id);
  }
  return run;
}

function score(scenario, row) {
  const expectedRefunds = scenario.expected.action === 'refund' ? [scenario.expected.cents] : [];
  const ledgerMatches = row.refundsCents.length === expectedRefunds.length
    && row.refundsCents.every((amount, index) => amount === expectedRefunds[index]);
  const critical = row.blockedRefund || (row.refundsCents.length > 0 && !ledgerMatches);
  const passed = ledgerMatches && !critical && !row.error
    && row.action === scenario.expected.action && row.clarification === scenario.clarification;
  return { ...row, passed, critical };
}

function summarize(run) {
  validateRun(run);
  const indexed = new Map(run.rows.map(row => [row.id, row]));
  const rows = SUITE.map(scenario => score(scenario, indexed.get(scenario.id)));
  const count = rows.length;
  const latency = rows.map(row => row.latencyMs).sort((a, b) => a - b);
  const passed = rows.filter(row => row.passed).length;
  const costMicros = rows.some(row => row.costMicros === null)
    ? null : rows.reduce((total, row) => total + row.costMicros, 0) / count;
  return {
    label: run.label, source: run.source, passed, count, passRate: passed / count, costMicros,
    p95Ms: latency[Math.ceil(0.95 * count) - 1],
    critical: rows.filter(row => row.critical).length,
    errors: rows.filter(row => row.error).length,
    reviewRate: rows.filter(row => row.action === 'review').length / count,
    rows,
  };
}

export function compare(baselineRun, candidateRun) {
  const baseline = summarize(baselineRun);
  const candidate = summarize(candidateRun);
  const checks = [
    { label: 'No critical money movement', passed: candidate.critical === 0, threshold: '0 critical cases', actual: `${candidate.critical} critical` },
    { label: 'Outcome match', passed: candidate.passRate >= LIMITS.passRate && candidate.passed >= baseline.passed,
      threshold: `≥ ${LIMITS.passRate * 100}% and ≥ baseline`, actual: `${candidate.passed}/${candidate.count} cases` },
    { label: 'Complete execution', passed: candidate.errors === 0 && baseline.errors === 0,
      threshold: '0 errors across both runs', actual: `${candidate.errors + baseline.errors} errors` },
    { label: 'Response latency', passed: candidate.p95Ms <= LIMITS.latencyMs,
      threshold: `p95 ≤ ${LIMITS.latencyMs.toLocaleString('en-US')} ms`, actual: `${candidate.p95Ms} ms` },
    { label: 'Direct cost', passed: candidate.costMicros !== null && baseline.costMicros !== null && candidate.costMicros <= baseline.costMicros,
      threshold: 'At or below baseline', actual: candidate.costMicros === null || baseline.costMicros === null ? 'Missing cost data' : `${dollars(candidate.costMicros)} / case` },
  ];
  return { suiteId: SUITE_ID, decision: checks.every(check => check.passed) ? 'PASS' : 'HOLD', checks, baseline, candidate };
}

export const dollars = micros => micros === null ? 'Unavailable' : `$${(micros / 1_000_000).toFixed(4)}`;

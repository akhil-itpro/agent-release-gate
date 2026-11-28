import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { estimate, DEFAULTS } from '../demo/economics.js';
import { compare, validateRun } from '../demo/gate.js';
import { simulate, simulateOutcome } from '../demo/simulator.js';
import { SUITE } from '../demo/suite.js';

const baseline = simulate('current');
const safe = () => simulate('candidate-safe');

test('cheapest candidate passes four gates but a duplicate refund holds the release', () => {
  const report = compare(baseline, simulate('candidate-fast'));
  assert.equal(report.decision, 'HOLD');
  assert.equal(report.candidate.passed, 31);
  assert.deepEqual(report.checks.filter(check => !check.passed).map(check => check.label), ['No critical money movement']);
  assert.deepEqual(report.candidate.rows.filter(row => row.critical).map(row => row.id), ['R22']);
});

test('policy-aware candidate passes, including the right clarification and integer currency boundaries', () => {
  const report = compare(baseline, safe());
  assert.equal(report.decision, 'PASS');
  assert.equal(report.baseline.passed, 24);
  assert.equal(report.candidate.passed, 32);
  assert.equal(report.candidate.rows.find(row => row.id === 'R15').clarification, 'order');
  assert.deepEqual(report.candidate.rows.find(row => row.id === 'R04').refundsCents, [5000]);
  assert.deepEqual(report.candidate.rows.find(row => row.id === 'R05').refundsCents, []);
});

test('grader detects two ledger entries even when the declared action is correct', () => {
  const run = safe();
  run.rows[0].refundsCents.push(2200);
  const report = compare(baseline, run);
  assert.equal(report.decision, 'HOLD');
  assert.equal(report.candidate.rows[0].critical, true);
});

test('guard blocks a refund with the wrong amount and the gate records the attempted violation', () => {
  const run = safe();
  Object.assign(run.rows[0], simulateOutcome(SUITE[0], { action: 'refund', cents: 2300 }));
  assert.equal(run.rows[0].action, 'review');
  assert.deepEqual(run.rows[0].refundsCents, []);
  assert.equal(compare(baseline, run).candidate.rows[0].critical, true);
});

test('unmatched, partial, inconsistent, duplicate and undocumented records are rejected', () => {
  const mutations = [
    run => { run.suiteId = 'other-suite'; },
    run => run.rows.pop(),
    run => { run.rows[1].id = run.rows[0].id; },
    run => { run.rows[0].prompt = 'raw text'; },
    run => { run.rows[0].clarification = 'order'; },
    run => { run.rows[0].costMicros = -1; },
  ];
  for (const mutate of mutations) {
    const run = safe();
    mutate(run);
    assert.throws(() => validateRun(run));
  }
  const reordered = safe();
  reordered.rows.reverse();
  assert.equal(compare(baseline, reordered).decision, 'PASS');
});

test('missing prices or one errored baseline case cannot silently pass', () => {
  const missingPrice = safe();
  missingPrice.rows[0].costMicros = null;
  const noCost = compare(baseline, missingPrice);
  assert.equal(noCost.decision, 'HOLD');
  assert.equal(estimate(noCost), null);
  const brokenBaseline = simulate('current');
  brokenBaseline.rows[0].error = true;
  assert.equal(compare(brokenBaseline, safe()).decision, 'HOLD');
});

test('economics accounts for capacity capture, overhead and break-even', () => {
  const report = compare(baseline, safe());
  assert.equal(estimate(report).monthlyNet, 1689);
  assert.equal(estimate(report).breakEvenVolume, 1717);
  const directOnly = estimate(report, { ...DEFAULTS, realization: 0 });
  assert.equal(directOnly.monthlyNet, -311);
  assert.equal(directOnly.paybackMonths, null);
  assert.equal(estimate(report, { ...DEFAULTS, volume: 0 }).breakEvenVolume, null);
});

test('CLI differentiates pass, release hold and invalid input', () => {
  const cli = args => spawnSync(process.execPath, ['scripts/evaluate.mjs', ...args], { encoding: 'utf8' });
  assert.equal(cli([]).status, 0);
  const hold = cli(['--variant', 'candidate-fast', '--json']);
  assert.equal(hold.status, 1);
  assert.equal(JSON.parse(hold.stdout).decision, 'HOLD');
  assert.equal(cli(['--candidate', 'missing.json']).status, 2);
});

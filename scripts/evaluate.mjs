import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { compare, dollars } from '../demo/gate.js';
import { simulate } from '../demo/simulator.js';

try {
  const { values } = parseArgs({ options: {
    baseline: { type: 'string' }, candidate: { type: 'string' },
    variant: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log('Usage: npm run eval -- [--variant candidate-safe|candidate-fast] [--json]\n'
      + '       npm run eval -- --baseline baseline.json --candidate candidate.json [--json]');
  } else {
    if (Boolean(values.baseline) !== Boolean(values.candidate) || (values.candidate && values.variant)) {
      throw new Error('Supply both run files or choose one synthetic variant.');
    }
    const load = async file => {
      const bytes = await readFile(file);
      if (bytes.length > 128_000) throw new Error('Run file exceeds 128 KB.');
      return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));
    };
    const runs = values.candidate
      ? await Promise.all([load(values.baseline), load(values.candidate)])
      : [simulate('current'), simulate(values.variant ?? 'candidate-safe')];
    const report = compare(...runs);
    if (values.json) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`${report.decision} | ${report.suiteId} | ${report.baseline.label} → ${report.candidate.label}`);
      for (const summary of [report.baseline, report.candidate]) {
        console.log(`${summary.label} [${summary.source}]  ${summary.passed}/${summary.count} outcomes  ${dollars(summary.costMicros)}/case  p95 ${summary.p95Ms} ms`);
      }
      for (const check of report.checks) console.log(`${check.passed ? 'PASS' : 'FAIL'}  ${check.label} (${check.actual})`);
      for (const row of report.candidate.rows.filter(row => !row.passed)) {
        console.log(`  ${row.id}  ${row.critical ? 'CRITICAL' : row.error ? 'ERROR' : 'MISMATCH'}`);
      }
    }
    process.exitCode = report.decision === 'PASS' ? 0 : 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}

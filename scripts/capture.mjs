import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { validateRun } from '../demo/gate.js';
import { simulate } from '../demo/simulator.js';
import { capture } from './providers.mjs';

try {
  const { values } = parseArgs({ options: {
    variant: { type: 'string' }, provider: { type: 'string' }, model: { type: 'string' },
    'input-rate': { type: 'string' }, 'output-rate': { type: 'string' },
    'allow-network': { type: 'boolean' }, out: { type: 'string' }, help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log('Usage: npm run capture -- --variant current|candidate-safe|candidate-fast [--out run.json]\n'
      + '       npm run capture -- --provider openai|anthropic --model MODEL --input-rate USD --output-rate USD --allow-network --out run.json');
  } else {
    const hasNetworkOptions = [values.provider, values.model, values['input-rate'], values['output-rate'], values['allow-network']]
      .some(value => value !== undefined);
    if (hasNetworkOptions && (values.variant || !values.provider || !values.model || !values['allow-network'])) {
      throw new Error('For live capture, select a provider and model, omit --variant and pass --allow-network.');
    }
    const rate = key => {
      const amount = Number(values[key]);
      if (!values[key]?.trim() || !Number.isFinite(amount) || amount < 0 || amount > 10_000) {
        throw new Error(`Set --${key} to a USD price per million tokens between 0 and 10000.`);
      }
      return amount;
    };
    const run = hasNetworkOptions
      ? await capture(values.provider, values.model, { input: rate('input-rate'), output: rate('output-rate') })
      : simulate(values.variant ?? 'current');
    const json = `${JSON.stringify(validateRun(run), null, 2)}\n`;
    if (values.out) await writeFile(values.out, json, { flag: 'wx' });
    else process.stdout.write(json);
    if (run.rows.some(row => row.error)) process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}

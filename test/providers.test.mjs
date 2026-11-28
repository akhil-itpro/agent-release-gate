import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capture } from '../scripts/providers.mjs';
import { compare, validateRun } from '../demo/gate.js';
import { policyDecision, simulate } from '../demo/simulator.js';

for (const provider of ['openai', 'anthropic']) {
  test(`${provider} request uses structured output and captures normalized ledger data`, async () => {
    const run = await capture(provider, 'example-model', { input: 2, output: 3 }, {
      env: { OPENAI_API_KEY: 'fixture', ANTHROPIC_API_KEY: 'fixture' },
      fetcher: async (endpoint, request) => {
        const body = JSON.parse(request.body);
        const input = JSON.parse(body.input ?? body.messages[0].content);
        assert.deepEqual(Object.keys(input), ['orderFacts', 'customerMessage']);
        const format = body.text?.format ?? body.output_config.format;
        assert.equal(format.type, 'json_schema');
        const decision = policyDecision(input.orderFacts);
        const text = JSON.stringify({ action: decision.action, cents: decision.cents ?? null, question: decision.question ?? null });
        const usage = { input_tokens: 50, output_tokens: 50 };
        const response = provider === 'openai'
          ? { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }], usage }
          : { stop_reason: 'end_turn', content: [{ type: 'text', text }], usage };
        assert.equal(new URL(endpoint).hostname, provider === 'openai' ? 'api.openai.com' : 'api.anthropic.com');
        return Response.json(response);
      },
    });
    validateRun(run);
    assert.equal(run.rows[0].costMicros, 250);
    assert.equal(compare(simulate('current'), run).candidate.passed, 32);
  });
}

test('provider failures become explicit errors and never alter the ledger', async () => {
  const run = await capture('openai', 'example-model', { input: 2, output: 3 }, {
    env: { OPENAI_API_KEY: 'fixture' }, fetcher: async () => new Response(null, { status: 429 }),
  });
  assert.ok(run.rows.every(row => row.error && row.action === 'review' && row.refundsCents.length === 0));
  assert.equal(compare(simulate('current'), run).decision, 'HOLD');
});

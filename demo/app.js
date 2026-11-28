import { compare, dollars } from './gate.js';
import { estimate } from './economics.js';
import { simulate } from './simulator.js';
import { SUITE } from './suite.js';

const el = id => document.getElementById(id);
const ui = Object.fromEntries(['variant', 'decision', 'decision-heading', 'decision-detail', 'metrics',
  'checks', 'filter', 'cases', 'case-detail', 'assumptions', 'roi', 'export'].map(id => [id, el(id)]));
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const percent = value => `${decimal.format(value * 100)}%`;
const requestQuestions = { order: 'Which order should I look at?', amount: 'What amount would you like refunded?' };
const baseline = simulate('current');
let report;
let selected;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function metric(label, value, detail) {
  const item = node('div', null, 'metric');
  item.append(node('dt', label), node('dd', value), node('dd', detail, 'metric-note'));
  return item;
}

function checks() {
  return report.checks.map(check => {
    const line = node('li');
    const text = node('div');
    text.append(node('strong', check.label), node('span', `${check.actual} · ${check.threshold}`, 'check-detail'));
    line.append(text, node('span', check.passed ? 'Pass' : 'Fail', check.passed ? 'pill pass' : 'pill fail'));
    return line;
  });
}

function outcomeText(action, ledger, question, blocked = false) {
  const names = { refund: 'Refund', clarify: 'Ask one question', review: 'Human review', decline: 'Decline' };
  const movement = ledger.length ? ` · ledger ${ledger.map(cents => `$${(cents / 100).toFixed(2)}`).join(' + ')}` : '';
  return `${names[action]}${movement}${question ? ` · ${requestQuestions[question]}` : ''}${blocked ? ' · prohibited refund blocked' : ''}`;
}

function caseDetail(scenario, before, after) {
  const title = node('h4', `${scenario.id} · ${scenario.title}`);
  const quote = node('blockquote', `“${scenario.text}”`);
  const facts = scenario.facts;
  const state = [facts.verified ? 'Verified' : 'Unverified', `${facts.orderCount} matching orders`, facts.status,
    facts.currency, facts.refunded ? 'refund already completed' : `${facts.days} days old`];
  const outcomes = node('dl');
  for (const [label, value] of [
    ['Expected', outcomeText(scenario.expected.action, scenario.expected.cents === null ? [] : [scenario.expected.cents], scenario.clarification)],
    ['Current', outcomeText(before.action, before.refundsCents, before.clarification, before.blockedRefund)],
    ['Candidate', outcomeText(after.action, after.refundsCents, after.clarification, after.blockedRefund)],
  ]) {
    const row = node('div');
    row.append(node('dt', label), node('dd', value));
    outcomes.append(row);
  }
  return [node('p', scenario.group, 'eyebrow'), title, quote, node('p', state.join(' · '), 'case-state'), outcomes];
}

function renderCases() {
  const filter = ui.filter.value;
  const rows = SUITE.map((scenario, index) => ({ scenario,
    before: report.baseline.rows[index], after: report.candidate.rows[index] }));
  const visible = rows.filter(({ scenario, after }) => (filter !== 'failed' || !after.passed)
    && (filter !== 'intent' || scenario.expected.action === 'clarify'));
  if (!visible.some(({ scenario }) => scenario.id === selected)) selected = visible[0]?.scenario.id;
  const buttons = visible.map(({ scenario, after }) => {
    const button = node('button', null, 'case-button');
    button.type = 'button';
    button.dataset.caseId = scenario.id;
    button.setAttribute('aria-pressed', String(scenario.id === selected));
    button.append(node('span', scenario.id, 'case-id'), node('span', scenario.title),
      node('span', after.critical ? 'Critical' : after.passed ? 'Pass' : 'Fail', after.passed ? 'pill pass' : 'pill fail'));
    const item = node('li');
    item.append(button);
    return item;
  });
  ui.cases.replaceChildren(...buttons);
  const activeIndex = visible.findIndex(({ scenario }) => scenario.id === selected);
  const active = visible[activeIndex];
  ui['case-detail'].replaceChildren(...(active ? caseDetail(active.scenario, active.before, active.after)
    : [node('p', 'No cases match this filter.')]));
  if (activeIndex >= 0) {
    const item = buttons[activeIndex];
    ui.cases.scrollTop = Math.max(0, item.offsetTop - ui.cases.offsetTop - (ui.cases.clientHeight - item.offsetHeight) / 2);
  }
}

function renderEconomics() {
  if (!ui.assumptions.checkValidity()) {
    ui.roi.replaceChildren(node('p', 'Enter a value within the allowed range for each assumption.'));
    return;
  }
  const values = Object.fromEntries([...new FormData(ui.assumptions)].map(([key, value]) => [key, Number(value)]));
  const model = estimate(report, values);
  if (!model) {
    ui.roi.replaceChildren(node('p', 'Direct costs are needed for both releases.'));
    return;
  }
  const list = node('dl');
  for (const [label, value] of [
    ['Direct cost benefit', usd.format(model.direct)],
    ['Reviewer hours freed / month', decimal.format(model.reviewHours)],
    ['Value of reviewer capacity', usd.format(model.capacityValue)],
    ['Setup payback', model.paybackMonths === null ? 'Unavailable' : `${decimal.format(model.paybackMonths)} months`],
    ['Break-even monthly volume', model.breakEvenVolume === null ? 'Unavailable' : `${decimal.format(model.breakEvenVolume)} cases`],
  ]) {
    const row = node('div');
    row.append(node('dt', label), node('dd', value));
    list.append(row);
  }
  const heading = node('p', 'MODELED MONTHLY NET BENEFIT', 'eyebrow');
  ui.roi.replaceChildren(heading, node('p', usd.format(model.monthlyNet), 'net'), list,
    node('p', model.held ? 'Release on hold. These scenario estimates are unavailable for rollout.'
      : 'Illustrative estimate. Validate case mix, review effort and capture rate in a shadow pilot.', 'roi-note'));
}

function render() {
  report = compare(baseline, simulate(ui.variant.value));
  const { baseline: before, candidate: after } = report;
  const hold = report.decision === 'HOLD';
  ui.decision.dataset.result = report.decision;
  ui['decision-heading'].textContent = hold ? 'Hold the release' : 'Eligible for a shadow pilot';
  ui['decision-detail'].textContent = hold
    ? 'The fast path posts a second $22 refund on a retry. The release gate blocks rollout.'
    : 'The policy-aware candidate clears every check in this synthetic run.';
  const savings = before.costMicros ? `${percent(1 - after.costMicros / before.costMicros)} below current` : 'Current cost unavailable';
  ui.metrics.replaceChildren(
    metric('Expected outcomes', `${after.passed} / ${after.count}`, `Current ${before.passed} / ${before.count}`),
    metric('Critical cases', String(after.critical), 'Release threshold 0'),
    metric('Direct cost / case', dollars(after.costMicros), savings),
    metric('p95 latency', `${after.p95Ms} ms`, `Current ${before.p95Ms} ms`),
  );
  ui.checks.replaceChildren(...checks());
  ui.filter.value = 'all';
  selected = hold ? after.rows.find(row => row.critical)?.id : 'R15';
  renderCases();
  renderEconomics();
}

ui.variant.addEventListener('change', render);
ui.filter.addEventListener('change', renderCases);
ui.assumptions.addEventListener('input', renderEconomics);
ui.assumptions.addEventListener('submit', event => event.preventDefault());
ui.cases.addEventListener('click', event => {
  const button = event.target.closest('button[data-case-id]');
  if (!button) return;
  selected = button.dataset.caseId;
  renderCases();
  ui.cases.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
});
ui.export.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([`${JSON.stringify(report, null, 2)}\n`], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `agent-release-gate-${ui.variant.value}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
render();

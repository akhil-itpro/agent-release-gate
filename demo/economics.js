export const DEFAULTS = {
  volume: 10000, reviewMinutes: 4, hourlyUsd: 24, realization: 50,
  fixedUsd: 350, setupUsd: 2500,
};

export function estimate(report, assumptions = DEFAULTS) {
  const { volume, reviewMinutes, hourlyUsd, realization, fixedUsd, setupUsd } = assumptions;
  if ([volume, reviewMinutes, hourlyUsd, realization, fixedUsd, setupUsd].some(value => !Number.isFinite(value) || value < 0)
    || realization > 100) throw new Error('Use non-negative numbers and a realization rate between 0 and 100.');
  const { baseline, candidate } = report;
  if (baseline.costMicros === null || candidate.costMicros === null) return null;
  const direct = volume * (baseline.costMicros - candidate.costMicros) / 1_000_000;
  const reviewHours = volume * (baseline.reviewRate - candidate.reviewRate) * reviewMinutes / 60;
  const capacityValue = reviewHours * hourlyUsd * (reviewHours > 0 ? realization / 100 : 1);
  const monthlyNet = direct + capacityValue - fixedUsd;
  const benefitPerCase = volume > 0 ? (direct + capacityValue) / volume : null;
  return {
    direct, reviewHours, capacityValue, monthlyNet,
    paybackMonths: monthlyNet > 0 ? setupUsd / monthlyNet : null,
    breakEvenVolume: benefitPerCase > 0 ? Math.ceil(fixedUsd / benefitPerCase) : null,
    held: report.decision === 'HOLD',
  };
}

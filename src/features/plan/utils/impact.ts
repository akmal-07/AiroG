import type { AqiFetchResult, CpcbBandKey, DayImpactSummary, DayPlan, Household, PlanItem } from '@/types';
import { computeItemImpact } from './impactRules';

export { computeItemImpact } from './impactRules';

export const METHOD_LINE = 'Impact is estimated from the AQI band and your household — not measured.';

export const EXPOSURE_SCORE_FLOOR = 5;
export const MITIGATION_CAP = 35;
export const MITIGATION_WEIGHTS = { High: 4, Medium: 2, Low: 0, Comfort: 0 } as const;
export const RISK_THRESHOLDS = { Moderate: 25, Elevated: 45, High: 65, Severe: 80 } as const;

/**
 * Computes a deterministic daily exposure score (0–100).
 * Lower is better. Strictly idempotent: identical inputs always produce the exact same score.
 *
 * Model:
 *  - Environmental Load: AQI scaled 0–60
 *  - Vulnerability Additions: Kids (+8), Elders (+8), Asthma (+14), Adults (+4) -> max 34
 *  - Mitigations Subtracted: Purifier (-12), High impact items (-4 each), Medium (-2 each)
 */
export function computeDailyExposureScore(
  aqi: number,
  category: CpcbBandKey,
  household: Household,
  items: readonly PlanItem[]
): number {
  const boundedAqi = Math.max(0, Math.min(500, aqi));
  const environmentalLoad = Math.round((boundedAqi / 500) * 60);

  let vulnerability = 0;
  if (household.children > 0) vulnerability += 8;
  if (household.elders > 0) vulnerability += 8;
  if (household.hasAsthma) vulnerability += 14;
  if (household.adults > 0) vulnerability += 4;

  let mitigations = 0;
  if (household.hasPurifier) mitigations += 12;

  const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');
  const actions = new Set<string>();
  for (const item of items) {
    const action = JSON.stringify([normalize(item.title), normalize(item.detail)]);
    if (actions.has(action)) continue;
    actions.add(action);
    const impact = item.computedImpact ?? computeItemImpact(item, category, household);
    mitigations += MITIGATION_WEIGHTS[impact.level];
  }

  const cappedMitigations = Math.min(MITIGATION_CAP, mitigations);

  const rawScore = environmentalLoad + vulnerability - cappedMitigations;
  return Math.max(EXPOSURE_SCORE_FLOOR, Math.min(100, Math.round(rawScore)));
}

/**
 * Derives a one-sentence plain-words day summary strictly from the AQI band and household context.
 * No AI decision.
 */
export function generateDayHeadline(
  category: CpcbBandKey,
  household: Household
): string {
  if (category === 'Very Poor' || category === 'Severe') {
    if (household.hasAsthma) {
      return household.hasPurifier
        ? 'Today is a high-risk smog day; sensitive airways should remain strictly indoors with mechanical filtration.'
        : 'On this high-risk smog day, stay indoors with windows closed during peak smog to protect sensitive airways.';
    }
    if (household.children > 0 && household.elders > 0) {
      return 'Today is a stay-indoors day for children and elders due to severe winter smog.';
    }
    if (household.children > 0) {
      return 'Today is a stay-indoors day for the kids.';
    }
    if (household.elders > 0) {
      return 'Today is a stay-indoors day for elderly family members.';
    }
    return 'Heavy winter smog today; keep outdoor exposure limited to essential activities when outdoor air is cleaner.';
  }

  if (category === 'Poor') {
    if (household.children > 0 || household.hasAsthma) {
      return 'Poor air quality today; limit outdoor exercise for children and sensitive individuals.';
    }
    return 'Poor air quality today; shift strenuous outdoor errands to the cleanest available forecast window.';
  }

  if (category === 'Moderate') {
    if (household.hasAsthma) {
      return 'Moderate air quality; keep rescue medication handy during evening outdoor periods.';
    }
    return 'Moderate air conditions today; normal daily activities are acceptable with mindful ventilation.';
  }

  if (category === 'Satisfactory') {
    return 'Satisfactory air quality today; outdoor routines and fresh ventilation are generally safe.';
  }

  return 'Air quality is clean and safe today for outdoor exercise and open ventilation.';
}

/**
 * Builds the complete DayImpactSummary bundle.
 */
export function generateDaySummary(
  aqi: number,
  category: CpcbBandKey,
  household: Household,
  items: readonly PlanItem[]
): DayImpactSummary {
  const exposureScore = computeDailyExposureScore(aqi, category, household, items);
  const headline = generateDayHeadline(category, household);

  let riskCategory: DayImpactSummary['riskCategory'] = 'Minimal';
  if (exposureScore >= RISK_THRESHOLDS.Severe) riskCategory = 'Severe';
  else if (exposureScore >= RISK_THRESHOLDS.High) riskCategory = 'High';
  else if (exposureScore >= RISK_THRESHOLDS.Elevated) riskCategory = 'Elevated';
  else if (exposureScore >= RISK_THRESHOLDS.Moderate) riskCategory = 'Moderate';

  return {
    exposureScore,
    headline,
    methodLine: METHOD_LINE,
    riskCategory,
  };
}

/** Decorates a plan for display while keeping the impact levels used in scoring. */
export function enrichDayPlan(plan: DayPlan, aqiResult: AqiFetchResult, household: Household): DayPlan {
  const { aqi, category } = aqiResult.reading;
  const seenLines = new Set<string>();
  const items = plan.items.map((item) => {
    const impact = computeItemImpact(item, category, household);
    let line = impact.line;
    if (seenLines.has(line)) {
      line = item.title.trim() + ': ' + impact.line;
      let occurrence = 2;
      while (seenLines.has(line)) {
        line = item.title.trim() + ' (' + occurrence++ + '): ' + impact.line;
      }
    }
    seenLines.add(line);
    return { ...item, computedImpact: { ...impact, line } };
  });
  return { ...plan, items, summary: generateDaySummary(aqi, category, household, items) };
}

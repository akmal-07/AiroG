import { describe, it, expect } from 'vitest';
import {
  computeDailyExposureScore,
  computeItemImpact,
  generateDayHeadline,
  generateDaySummary,
  METHOD_LINE,
  enrichDayPlan,
  EXPOSURE_SCORE_FLOOR,
  MITIGATION_CAP,
  MITIGATION_WEIGHTS,
  RISK_THRESHOLDS,
} from '../utils/impact';
import type { Household, PlanItem } from '@/types';

describe('Deterministic Impact Model', () => {
  const mockHousehold: Household = {
    adults: 2,
    children: 1,
    elders: 0,
    hasAsthma: false,
    hasPurifier: true,
  };
  const delhiHousehold: Household = { adults: 2, children: 2, elders: 1, hasAsthma: true, hasPurifier: false };

  const sampleItems: PlanItem[] = [
    {
      id: 'item-1',
      title: 'Run HEPA Air Purifier',
      detail: 'Keep running in bedroom and living area',
      impact: 'Reduces fine particles',
      category: 'indoor',
    },
    {
      id: 'item-2',
      title: 'Align Outdoor Chores to Best Window',
      detail: 'Shift tasks to 2:00 PM – 4:00 PM',
      impact: 'Avoids heavy smog peak',
      category: 'routine',
    },
    {
      id: 'item-3',
      title: 'Drink Herbal Tea',
      detail: 'Stay hydrated with warm water',
      impact: 'Throat hydration',
      category: 'indoor',
    },
  ];

  it('computes daily exposure score with strict idempotency (same inputs -> exact same score)', () => {
    const scoreA = computeDailyExposureScore(312, 'Very Poor', mockHousehold, sampleItems);
    const scoreB = computeDailyExposureScore(312, 'Very Poor', mockHousehold, sampleItems);

    expect(scoreA).toBe(scoreB);
    expect(scoreA).toBeGreaterThanOrEqual(0);
    expect(scoreA).toBeLessThanOrEqual(100);
  });

  it('keeps inhaler preparedness guidance without reducing modeled exposure', () => {
    const action: PlanItem = {
      id: 'inhaler',
      title: 'Keep rescue inhaler accessible',
      detail: 'Keep your prescribed rescue inhaler handy.',
      impact: '',
      category: 'indoor',
    };
    const computedImpact = computeItemImpact(action, 'Very Poor', delhiHousehold);
    expect(computedImpact.line).toContain('follow your asthma action plan');
    expect(computeDailyExposureScore(312, 'Very Poor', delhiHousehold, [])).toBe(71);
    expect(computeDailyExposureScore(312, 'Very Poor', delhiHousehold, [{ ...action, computedImpact }])).toBe(71);
  });

  it('mentions mechanical filtration only when the Delhi asthma household has a purifier', () => {
    const without = generateDaySummary(312, 'Very Poor', delhiHousehold, []);
    const withPurifier = generateDaySummary(312, 'Very Poor', { ...delhiHousehold, hasPurifier: true }, []);
    expect(without.headline).toContain('windows closed during peak smog');
    expect(without.headline).not.toContain('mechanical filtration');
    expect(withPurifier.headline).toContain('mechanical filtration');
  });

  it('produces transparent rule traces for air filtration and outdoor window avoidance', () => {
    const purifierImpact = computeItemImpact(sampleItems[0]!, 'Very Poor', mockHousehold);
    expect(purifierImpact.level).toBe('High');
    expect(purifierImpact.ruleTrace).toContain('HEPA');

    const windowImpact = computeItemImpact(sampleItems[1]!, 'Very Poor', mockHousehold);
    expect(windowImpact.level).toBe('High');
    expect(windowImpact.ruleTrace).toContain('ambient pollutant concentration');

    // Verify distinct, non-repeating impact copy across diverse plan actions
    const n95Mask = computeItemImpact(
      { id: 'item-m', title: 'Wear N95 Mask Outdoors', detail: 'Ensure tight seal over nose', impact: '', category: 'routine' },
      'Very Poor',
      mockHousehold
    );
    const asthmaInhaler = computeItemImpact(
      { id: 'item-a', title: 'Keep Asthma Inhalers Accessible', detail: 'Carry rescue spacer', impact: '', category: 'routine' },
      'Very Poor',
      { ...mockHousehold, hasAsthma: true }
    );
    expect(n95Mask.line).not.toBe(asthmaInhaler.line);
    expect(n95Mask.line).toContain('N95');
    expect(asthmaInhaler.line).toContain('inhaler');

    const windowSeal = computeItemImpact(
      { id: 'item-w', title: 'Keep Windows Tightly Shut', detail: 'Prevent ingress', impact: '', category: 'indoor' },
      'Very Poor',
      mockHousehold
    );
    const draftGuard = computeItemImpact(
      { id: 'item-d', title: 'Place Towel Under Door Draft', detail: 'Block ground gaps', impact: '', category: 'indoor' },
      'Very Poor',
      mockHousehold
    );
    expect(windowSeal.line).not.toBe(draftGuard.line);

    const wetMop = computeItemImpact(
      { id: 'item-mp', title: 'Wet Mop Floors Twice Daily', detail: 'Trap settled particles', impact: '', category: 'indoor' },
      'Very Poor',
      mockHousehold
    );
    const dampCloth = computeItemImpact(
      { id: 'item-dc', title: 'Wipe Sills with Damp Microfiber Cloth', detail: 'Lift surface film', impact: '', category: 'indoor' },
      'Very Poor',
      mockHousehold
    );
    expect(wetMop.line).not.toBe(dampCloth.line);
  });

  it('tags non-particulate actions strictly as Comfort without inventing exposure reductions', () => {
    const comfortImpact = computeItemImpact(sampleItems[2]!, 'Very Poor', mockHousehold);
    expect(comfortImpact.level).toBe('Comfort');
    expect(comfortImpact.line).toBe('Comfort, not exposure.');
    expect(comfortImpact.ruleTrace).toContain('Supportive wellness measure');
  });

  it('derives one-sentence day summary headline strictly from AQI band and household', () => {
    // Very Poor + kids
    const headlineKids = generateDayHeadline('Very Poor', mockHousehold);
    expect(headlineKids).toBe('Today is a stay-indoors day for the kids.');

    // Very Poor + asthma
    const headlineAsthma = generateDayHeadline('Very Poor', { ...mockHousehold, hasAsthma: true });
    expect(headlineAsthma).toContain('sensitive airways');

    // Moderate
    const headlineMod = generateDayHeadline('Moderate', mockHousehold);
    expect(headlineMod).toContain('Moderate air conditions');
  });

  it('includes the mandatory transparent methodology line', () => {
    const summary = generateDaySummary(312, 'Very Poor', mockHousehold, sampleItems);
    expect(summary.methodLine).toBe(METHOD_LINE);
    expect(summary.methodLine).toBe('Impact is estimated from the AQI band and your household — not measured.');
  });
});

const household: Household = { adults: 0, children: 0, elders: 0, hasAsthma: false, hasPurifier: false };
const item = (title: string, detail = 'Follow this action.'): PlanItem =>
  ({ id: title, title, detail, impact: '', category: 'indoor' });
const examples = [
  ['Strict Window Opening Schedule', 'Run the fan.', 'High', 'Timed window opening', 'lowest-AQI'],
  ['Kitchen Ventilation', 'Open windows briefly.', 'Medium', 'Kitchen ventilation', 'during cooking'],
  ['Exhaust Fan Usage During Cooking', 'Run the fan.', 'Medium', 'local exhaust', 'near the stove'],
  ['Indoor Plants', 'Open windows briefly.', 'Comfort', 'Supportive wellness', 'Comfort'],
] as const;

describe('action-specific impact and score boundaries', () => {
  it.each(examples)('matches the title %s with neutral or competing detail', (title, conflict, level, trace, copy) => {
    const neutral = computeItemImpact(item(title), 'Very Poor', household);
    expect(neutral).toMatchObject({ level, ruleTrace: expect.stringContaining(trace), line: expect.stringContaining(copy) });
    expect(computeItemImpact(item(title, conflict), 'Very Poor', household)).toEqual(neutral);
  });

  it('keeps five rendered impact lines distinct even when two actions share a rule', () => {
    const raw = [...examples.map(([title]) => item(title)), item('Houseplants')];
    const reading = { city: 'Delhi', aqi: 310, category: 'Very Poor', updatedAt: '' } as const;
    const bestWindow = { startHour: '2 pm', endHour: '3 pm', peakHour: '7 pm',
      windowText: '2–3 pm', averageAqi: 200, peakAqi: 400, category: 'Moderate', peakCategory: 'Very Poor' } as const;
    const plan = enrichDayPlan({
      city: 'Delhi', date: '', aqi: 310, items: raw, isFallback: false, planType: 'ai-generated',
    }, { reading, bestWindow, isDemo: false }, household);
    expect(new Set(plan.items.map((action) => action.computedImpact?.line)).size).toBe(5);
    expect(plan.items[4]?.computedImpact).toMatchObject({ level: 'Comfort', line: expect.stringContaining('Houseplants') });
    expect(plan.summary?.exposureScore).toBe(computeDailyExposureScore(310, 'Very Poor', household, raw));
  });

  it('applies weights once and honors the floor and mitigation cap', () => {
    const score = (aqi: number, actions: PlanItem[]) => computeDailyExposureScore(aqi, 'Very Poor', household, actions);
    const high = item('Wear N95');
    const medium = item('Kitchen Ventilation');
    const comfort = item('Indoor Plants');
    expect(EXPOSURE_SCORE_FLOOR).toBe(5);
    expect(MITIGATION_CAP).toBe(35);
    expect(MITIGATION_WEIGHTS).toMatchObject({ High: 4, Medium: 2, Comfort: 0 });
    expect([score(500, [high]), score(500, [medium]), score(500, [comfort])]).toEqual([56, 58, 60]);
    expect(score(500, Array.from({ length: 9 }, (_, index) => ({ ...high, detail: String(index) })))).toBe(25);
    expect(score(500, Array.from({ length: 8 }, (_, index) => ({ ...high, detail: String(index) })))).toBe(28);
    expect(score(0, [high])).toBe(5);
    const computed = computeItemImpact(high, 'Very Poor', household);
    expect(score(500, [{ ...high, computedImpact: computed }])).toBe(score(500, [high]));
  });

  it.each([
    [24, 'Minimal'], [25, 'Moderate'], [44, 'Moderate'], [45, 'Elevated'],
    [64, 'Elevated'], [65, 'High'], [79, 'High'], [80, 'Severe'],
  ] as const)('maps exact exposure score %i to %s', (score, expected) => {
    const vulnerable = { adults: 1, children: 1, elders: 1, hasAsthma: true, hasPurifier: false };
    const profile = score <= 60 ? household : vulnerable;
    const aqi = Math.round((score - (score <= 60 ? 0 : 34)) * 500 / 60);
    expect(RISK_THRESHOLDS).toEqual({ Moderate: 25, Elevated: 45, High: 65, Severe: 80 });
    expect(generateDaySummary(aqi, 'Very Poor', profile, [])).toMatchObject({ exposureScore: score, riskCategory: expected });
  });
});


it('matches a singular bus and its plural as shared transit', () => {
  for (const title of ['Take the bus', 'Use electric buses']) {
    expect(computeItemImpact(item(title), 'Poor', household)).toMatchObject({
      level: 'Medium', ruleTrace: expect.stringContaining('public transit'),
    });
  }
});

it('credits an identical action once regardless of its ID, spacing, or case', () => {
  const action = item('Wear N95', 'Before leaving');
  const duplicate = { ...action, id: 'duplicate', title: '  WEAR  N95  ', detail: 'BEFORE LEAVING' };
  const score = (items: PlanItem[]) => computeDailyExposureScore(500, 'Severe', household, items);
  expect(score([action, duplicate])).toBe(score([action]));
  expect(score([action, item('Use a range hood')])).toBeLessThan(score([action]));
});

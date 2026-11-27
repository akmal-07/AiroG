import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  PlanResponseSchema,
  clearPlanCache,
  fetchDayPlan,
} from '../api/plan';
import { generateRuleBasedPlan } from '../api/ruleBasedPlan';
import type { PlanRequestBody } from '@/types';

const mockRequest: PlanRequestBody = {
  city: 'Delhi',
  aqi: 312,
  pm25: 135.3,
  pm10: 275.0,
  category: 'Very Poor',
  bestWindow: {
    startHour: '2:00 PM',
    endHour: '4:00 PM',
    windowText: '2:00 PM – 4:00 PM',
    averageAqi: 235,
    category: 'Poor',
    peakHour: '8:00 PM',
    peakAqi: 368,
    peakCategory: 'Very Poor',
  },
  peak: {
    hour: '8:00 PM',
    aqi: 368,
  },
  household: {
    adults: 2,
    children: 2,
    elders: 1,
    hasAsthma: true,
    hasPurifier: true,
  },
};

describe('Deterministic Plan Fallback Engine', () => {
  beforeEach(() => {
    clearPlanCache();
    vi.restoreAllMocks();
  });

  it('generates 5 to 8 categorized items for Very Poor smog with vulnerable family members', () => {
    const plan = generateRuleBasedPlan(mockRequest);

    expect(plan.planType).toBe('standard plan');
    expect(plan.isFallback).toBe(true);
    expect(plan.items.length).toBeGreaterThanOrEqual(5);
    expect(plan.items.length).toBeLessThanOrEqual(8);

    const categories = new Set(plan.items.map((i) => i.category));
    expect(categories.has('routine')).toBe(true);
    expect(categories.has('indoor')).toBe(true);
    expect(categories.has('low_emission')).toBe(true);
  });

  it('schedules outdoor routines specifically inside the best window', () => {
    const plan = generateRuleBasedPlan(mockRequest);
    const outdoorItem = plan.items.find(
      (i) => i.title.toLowerCase().includes('outdoor') || i.category === 'routine'
    );

    expect(outdoorItem).toBeDefined();
    expect(outdoorItem?.detail).toContain('2:00 PM – 4:00 PM');
  });

  it('contains targeted protective items for children, elders, and asthma', () => {
    const plan = generateRuleBasedPlan(mockRequest);

    const childProtection = plan.items.some((i) =>
      i.title.toLowerCase().includes('children') || i.detail.toLowerCase().includes('children')
    );
    expect(childProtection).toBe(true);

    const asthmaProtection = plan.items.some((i) =>
      i.title.toLowerCase().includes('asthma') || i.detail.toLowerCase().includes('inhaler')
    );
    expect(asthmaProtection).toBe(true);

    const purifierProtection = plan.items.some((i) =>
      i.title.toLowerCase().includes('purifier') || i.detail.toLowerCase().includes('purifier')
    );
    expect(purifierProtection).toBe(true);
  });

  it('strictly adheres to plain words without decimal percentages in impact', () => {
    const plan = generateRuleBasedPlan(mockRequest);
    for (const item of plan.items) {
      expect(item.impact).not.toMatch(/\d+%/);
    }
  });
});

describe('Zod Schema Validation', () => {
  beforeEach(() => {
    clearPlanCache();
    vi.restoreAllMocks();
  });

  const validItems = ['routine', 'indoor', 'low_emission', 'routine', 'indoor'].map((category, index) => ({
    id: 'duplicate',
    title: ' Action ' + index + ' ',
    detail: ' Details ',
    impact: ' Reduces exposure ',
    category,
  }));

  it('trims five items and assigns deterministic IDs regardless of provider IDs', () => {
    const parsed = PlanResponseSchema.parse({ items: validItems });
    expect(parsed.items[0]).toEqual({
      id: 'action-1', title: 'Action 0', detail: 'Details', impact: 'Reduces exposure', category: 'routine',
    });
    expect(new Set(parsed.items.map((item) => item.id)).size).toBe(5);
    expect(parsed).toEqual(PlanResponseSchema.parse(parsed));
  });

  it.each([0, 1, 4, 6])('rejects %i items', (length) => {
    const items = Array.from({ length }, (_, index) => validItems[index % validItems.length]);
    expect(PlanResponseSchema.safeParse({ items }).success).toBe(false);
  });

  it.each([
    { category: 'routine' },
    { category: 'medical-intervention' },
    { title: '   ' },
    { detail: 'a'.repeat(301) },
  ])('rejects invalid contract fields %j', (override) => {
    const items = validItems.map((item) => item.category === 'low_emission' ? { ...item, ...override } : item);
    expect(PlanResponseSchema.safeParse({ items }).success).toBe(false);
  });

  it('verifies a realistic gemini-3.5-flash-lite response parses cleanly through fetchDayPlan as an AI-tailored plan', async () => {
    const realisticGeminiPayload = {
      items: [
        {
          id: 'gemini-1',
          title: 'Morning Window Seal',
          detail: 'Keep external windows shut during the early morning cold inversion.',
          impact: 'Prevents high particulate infiltration into the home.',
          category: 'routine',
        },
        {
          id: 'gemini-2',
          title: 'Afternoon Errand Run',
          detail: 'Schedule quick grocery trips between 1:00 PM and 3:00 PM.',
          impact: 'Takes advantage of the lower afternoon smog band.',
          category: 'routine',
        },
        {
          id: 'gemini-3',
          title: 'HEPA Purifier Scheduling',
          detail: 'Run the mechanical filter on auto mode in the living room.',
          impact: 'Continuously scrubs airborne particulates indoors.',
          category: 'indoor',
        },
        {
          id: 'gemini-4',
          title: 'Damp Mopping',
          detail: 'Wet mop floors rather than sweeping with a broom.',
          impact: 'Avoids resuspending settled dust.',
          category: 'indoor',
        },
        {
          id: 'gemini-5',
          title: 'Shared Transit Commute',
          detail: 'Take the metro instead of an open three-wheeler.',
          impact: 'Reduces direct roadway exhaust exposure.',
          category: 'low_emission',
        },
      ],
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => realisticGeminiPayload,
    });

    try {
      const plan = await fetchDayPlan(mockRequest);
      expect(plan.planType).toBe('ai-generated');
      expect(plan.isFallback).toBe(false);
      expect(plan.items).toHaveLength(5);
      expect(plan.items[0]?.title).toBe('Morning Window Seal');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('hits the 5-minute cache on repeated calls with zero additional network fetches and avoids caching fallback plans', async () => {
    let fetchCount = 0;
    const originalFetch = globalThis.fetch;

    globalThis.fetch = vi.fn().mockImplementation(() => {
      fetchCount++;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          items: validItems,
        }),
      });
    });

    try {
      // 1. Initial successful AI plan fetch
      const plan1 = await fetchDayPlan(mockRequest);
      expect(plan1.planType).toBe('ai-generated');
      expect(fetchCount).toBe(1);

      // 2. Second fetch with identical inputs should hit cache immediately with zero fetch calls
      const plan2 = await fetchDayPlan(mockRequest);
      expect(plan2.planType).toBe('ai-generated');
      expect(fetchCount).toBe(1); // Still 1! Cache hit!
      expect(plan2.items[0]?.title).toBe('Action 0');

      // 3. Fallback plans must NOT be cached
      clearPlanCache();
      globalThis.fetch = vi.fn().mockImplementation(() => {
        fetchCount++;
        return Promise.resolve({ ok: false, status: 500 });
      });

      const fallbackPlan1 = await fetchDayPlan(mockRequest);
      expect(fallbackPlan1.planType).toBe('standard plan');
      expect(fallbackPlan1.isFallback).toBe(true);
      const countAfterFallback1 = fetchCount;

      const fallbackPlan2 = await fetchDayPlan(mockRequest);
      expect(fallbackPlan2.planType).toBe('standard plan');
      expect(fallbackPlan2.isFallback).toBe(true);
      // A second call for failed response must attempt fetch again (not cached)
      expect(fetchCount).toBe(countAfterFallback1 + 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});


it('only names elders in an elders-only fallback and skips unavailable forecast timing', () => {
  const plan = generateRuleBasedPlan({
    ...mockRequest,
    household: { ...mockRequest.household, children: 0 },
    bestWindow: { ...mockRequest.bestWindow, windowText: 'Forecast window unavailable' },
    peak: { ...mockRequest.peak, hour: 'Unavailable' },
  });
  const vulnerable = plan.items.find((item) => item.id === 'rb-routine-vulnerable');
  expect(vulnerable?.detail).toContain('elders');
  expect(vulnerable?.detail).not.toMatch(/child|playtime/i);
  expect(plan.items.map((item) => item.detail).join(' ')).not.toMatch(/unavailable|\d:\d/i);
});

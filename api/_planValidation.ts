import { sanitizeQuery } from './_utils.js';

export const PLAN_CATEGORIES = ['routines', 'indoor hacks', 'greener alternatives'] as const;
const CPCB_CATEGORIES = new Set(['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very Poor', 'Severe']);

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function parsePlanRequest(raw: unknown) {
  const { city, aqi, pm25, pm10, category, bestWindow, peak, household } = record(raw) ?? {};
  const sanitizedCity = typeof city === 'string' ? sanitizeQuery(city).trim() : '';
  if (!sanitizedCity || !finite(aqi)
    || (pm25 !== undefined && (!finite(pm25) || pm25 < 0))
    || (pm10 !== undefined && (!finite(pm10) || pm10 < 0))) {
    return { error: 'Invalid request body. Missing or invalid required fields.' } as const;
  }

  const { windowText, averageAqi } = record(bestWindow) ?? {};
  const { hour, aqi: peakAqi } = record(peak) ?? {};
  const { adults, children, elders, hasAsthma, hasPurifier } = record(household) ?? {};
  if (!text(windowText) || !finite(averageAqi) || !text(hour) || !finite(peakAqi)
    || !finite(adults) || adults < 0 || !finite(children) || children < 0 || !finite(elders) || elders < 0
    || typeof hasAsthma !== 'boolean' || typeof hasPurifier !== 'boolean') {
    return { error: 'Invalid request body. Malformed household, bestWindow, or peak fields.' } as const;
  }

  const cleanCategory = typeof category === 'string' ? category.trim() : '';
  if (!CPCB_CATEGORIES.has(cleanCategory)) {
    return { error: 'Invalid or unrecognized CPCB air quality category.' } as const;
  }

  return {
    value: {
      sanitizedCity, aqi, pm25, pm10, cleanCategory,
      bestWindow: { windowText, averageAqi },
      peak: { hour, aqi: peakAqi },
      household: { adults, children, elders, hasAsthma, hasPurifier },
    },
  };
}

function first(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : undefined;
}

function isPlanItem(raw: unknown): boolean {
  const item = record(raw);
  return !!item && text(item.title) && text(item.detail) && text(item.impact) && text(item.category)
    && PLAN_CATEGORIES.some((category) => category === item.category)
    && (item.id === undefined || typeof item.id === 'string');
}

export function parseGeminiPlan(raw: unknown) {
  const candidate = record(first(record(raw)?.candidates));
  const part = record(first(record(candidate?.content)?.parts));
  if (!text(part?.text)) return { error: 'Empty response returned by AI provider.' } as const;

  try {
    const clean = part.text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
    const payload: unknown = JSON.parse(clean);
    const items: unknown = record(payload)?.items;
    if (Array.isArray(items) && items.length > 0 && items.every(isPlanItem)) {
      return { value: { items } };
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return { error: 'Invalid response returned by AI provider.' } as const;
}

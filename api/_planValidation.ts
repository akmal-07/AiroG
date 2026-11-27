import { sanitizeQuery } from './_utils.js';

import { PlanResponseSchema } from '../shared/aiPlan.js';
import { UNAVAILABLE_HOUR, UNAVAILABLE_WINDOW } from '../shared/forecastAvailability.js';
const time = /^(?:(?:0[1-9]|[12]\d|3[01])\/(?:0[1-9]|1[0-2]) )?(?:0?[1-9]|1[0-2]):[0-5]\d (?:am|pm)$/i;

function validWindow(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 40) return false;
  if (value === UNAVAILABLE_WINDOW) return true;
  const times = value.split(' – ');
  return times.length <= 2 && times.every((label) => time.test(label));
}

function validAqi(value: unknown): value is number {
  return finite(value) && value >= 0 && value <= 500;
}

function validCount(value: unknown): value is number {
  return finite(value) && Number.isInteger(value) && value >= 0 && value <= 20;
}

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
  if (!sanitizedCity || !validAqi(aqi)
    || (pm25 !== undefined && (!finite(pm25) || pm25 < 0))
    || (pm10 !== undefined && (!finite(pm10) || pm10 < 0))) {
    return { error: 'Invalid request body. Missing or invalid required fields.' } as const;
  }

  const { windowText, averageAqi } = record(bestWindow) ?? {};
  const { hour, aqi: peakAqi } = record(peak) ?? {};
  const { adults, children, elders, hasAsthma, hasPurifier } = record(household) ?? {};
  if (!validWindow(windowText) || !validAqi(averageAqi)
    || typeof hour !== 'string' || (hour !== UNAVAILABLE_HOUR && !time.test(hour)) || !validAqi(peakAqi)
    || !validCount(adults) || !validCount(children) || !validCount(elders)
    || typeof hasAsthma !== 'boolean' || typeof hasPurifier !== 'boolean') {
    return { error: 'Invalid request body. Malformed household, bestWindow, or peak fields.' } as const;
  }

  const cleanCategory = typeof category === 'string' ? category.trim() : '';
  const rounded = Math.round(aqi);
  const expectedCategory = rounded <= 50 ? 'Good' : rounded <= 100 ? 'Satisfactory'
    : rounded <= 200 ? 'Moderate' : rounded <= 300 ? 'Poor' : rounded <= 400 ? 'Very Poor' : 'Severe';
  if (cleanCategory !== expectedCategory) {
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

export function parseGeminiPlan(raw: unknown) {
  const candidate = record(first(record(raw)?.candidates));
  const part = record(first(record(candidate?.content)?.parts));
  if (!text(part?.text)) return { error: 'Empty response returned by AI provider.' } as const;

  try {
    const clean = part.text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
    const payload: unknown = JSON.parse(clean);
    const parsed = PlanResponseSchema.safeParse(payload);
    if (parsed.success) return { value: parsed.data };
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return { error: 'Invalid response returned by AI provider.' } as const;
}

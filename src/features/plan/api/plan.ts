import { PlanResponseSchema } from '../../../../shared/aiPlan.js';
import type { DayPlan, PlanItem, PlanRequestBody } from '@/types';

export { PlanResponseSchema };

/**
 * In-memory 5-minute plan cache to eliminate duplicate AI generation latency.
 * Capped at 30 entries (FIFO eviction).
 * ONLY caches successful AI-tailored plans (never caches fallback standard plans).
 */
interface CachedPlan {
  readonly plan: DayPlan;
  readonly timestamp: number;
}

const PLAN_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_ENTRIES = 30;
const planCache = new Map<string, CachedPlan>();

export function clearPlanCache(): void {
  planCache.clear();
}

export function createPlanCacheKey(req: PlanRequestBody): string {
  const { city, aqi, pm25, pm10, category, bestWindow, peak, household } = req;
  return JSON.stringify([
    city, aqi, pm25, pm10, category, bestWindow.windowText, bestWindow.averageAqi,
    peak.hour, peak.aqi, household.adults, household.children, household.elders,
    household.hasAsthma, household.hasPurifier,
  ]);
}

// Allow time for both server-side provider attempts and their backoff.
const CLIENT_PLAN_TIMEOUT_MS = 30_000;

/** null ends the attempt sequence; undefined means HTTP 200 with unusable content. */
async function requestPlan(req: PlanRequestBody, signal?: AbortSignal): Promise<PlanItem[] | null | undefined> {
  signal?.throwIfAborted();
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, CLIENT_PLAN_TIMEOUT_MS);
  signal?.addEventListener('abort', abort, { once: true });

  try {
    const response = await fetch('/api/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: controller.signal,
    });
    if (response.status !== 200) return null;

    try {
      const raw: unknown = await response.json();
      const parsed = PlanResponseSchema.safeParse(raw);
      return parsed.success ? parsed.data.items : undefined;
    } catch (error) {
      if (error instanceof SyntaxError) return undefined;
      throw error;
    }
  } catch {
    signal?.throwIfAborted();
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export async function fetchDayPlan(req: PlanRequestBody, signal?: AbortSignal): Promise<DayPlan> {
  signal?.throwIfAborted();
  const cacheKey = createPlanCacheKey(req);
  const cached = planCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < PLAN_CACHE_TTL_MS) return cached.plan;
  if (cached) planCache.delete(cacheKey);

  let items = await requestPlan(req, signal);
  if (items === undefined) items = await requestPlan(req, signal);
  signal?.throwIfAborted();

  if (!items) {
    const { generateRuleBasedPlan } = await import('./ruleBasedPlan');
    signal?.throwIfAborted();
    return generateRuleBasedPlan(req);
  }

  const plan: DayPlan = {
    date: new Date().toISOString().split('T')[0] ?? 'Today',
    city: req.city,
    aqi: req.aqi,
    items,
    planType: 'ai-generated',
    isFallback: false,
  };
  if (planCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = planCache.keys().next().value;
    if (oldestKey !== undefined) planCache.delete(oldestKey);
  }
  planCache.set(cacheKey, { plan, timestamp: Date.now() });
  return plan;
}

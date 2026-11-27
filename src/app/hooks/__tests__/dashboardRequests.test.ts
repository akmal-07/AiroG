import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AqiFetchResult, DayPlan, Household } from '@/types';
import { findBestOutdoorWindow } from '@/features/aqi/utils/forecastWindow';
import { createDashboardRequests, initialDashboardState } from '../dashboardRequests';

const household: Household = { adults: 2, children: 0, elders: 0, hasAsthma: false, hasPurifier: false };
const aqi = (city: string): AqiFetchResult => ({
  reading: { city, aqi: 80, category: 'Satisfactory', updatedAt: '2026-01-01T00:00:00Z' },
  bestWindow: findBestOutdoorWindow([], 80),
  isDemo: false,
});
const plan = (city: string): DayPlan => ({
  city, date: '2026-01-01', aqi: 80, items: [], isFallback: false, planType: 'ai-generated',
});

function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((success, failure) => { resolve = success; reject = failure; });
  return { promise, resolve, reject };
}

function setup() {
  let state = initialDashboardState(household);
  const fetchAqi = vi.fn(createDashboardRequestsArgument('fetchAqi'));
  const fetchPlan = vi.fn(createDashboardRequestsArgument('fetchPlan'));
  const persistHousehold = vi.fn();
  const requests = createDashboardRequests(state, {
    fetchAqi, fetchPlan, persistHousehold,
    enrichPlan: async (current) => current,
    publish: (updated) => { state = updated; },
  });
  return { requests, fetchAqi, fetchPlan, persistHousehold, state: () => state };
}

function createDashboardRequestsArgument<K extends 'fetchAqi' | 'fetchPlan'>(name: K): Parameters<typeof createDashboardRequests>[1][K] {
  const missing = () => { throw new Error('Set up ' + name + ' before starting a request'); };
  return missing;
}

describe('dashboard request lifecycle', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('uses the latest household while a city switch is in flight and publishes its finished plan', async () => {
    const { requests, fetchAqi, fetchPlan, state } = setup();
    fetchAqi.mockResolvedValueOnce(aqi('Delhi'));
    fetchPlan.mockResolvedValueOnce(plan('Delhi'));
    await requests.loadCity('Delhi');
    const city = pending<AqiFetchResult>();
    const nextPlan = pending<DayPlan>();
    const profile = { ...household, children: 2 };
    fetchAqi.mockReturnValueOnce(city.promise);
    fetchPlan.mockReturnValueOnce(nextPlan.promise);
    const loading = requests.loadCity('Mumbai');
    expect(state()).toMatchObject({ aqiResult: null, plan: null, loadingAqi: true });
    requests.changeHousehold(profile);
    await vi.advanceTimersByTimeAsync(350);
    expect(fetchPlan).toHaveBeenCalledTimes(1);
    city.resolve(aqi('Mumbai'));
    await loading;
    expect(fetchPlan).toHaveBeenLastCalledWith(aqi('Mumbai'), profile, expect.any(AbortSignal));
    expect(state()).toMatchObject({ activeCity: 'Mumbai', household: profile, loadingAqi: false, loadingPlan: true });
    expect(state().liveAnnouncement).toContain('Air quality updated for Mumbai');
    nextPlan.resolve(plan('Mumbai'));
    await nextPlan.promise;
    expect(state()).toMatchObject({
      plan: plan('Mumbai'), loadingAqi: false, loadingPlan: false, planError: null,
      liveAnnouncement: 'Personalized low-emission day plan ready for Mumbai.',
    });
  });

  it('debounces two household edits and sends only the latest profile', async () => {
    const { requests, fetchAqi, fetchPlan, persistHousehold, state } = setup();
    fetchAqi.mockResolvedValue(aqi('Delhi'));
    fetchPlan.mockResolvedValue(plan('Delhi'));
    await requests.loadCity('Delhi');
    requests.changeHousehold({ ...household, children: 1 });
    await vi.advanceTimersByTimeAsync(200);
    const latest = { ...household, children: 2 };
    requests.changeHousehold(latest);
    await vi.advanceTimersByTimeAsync(349);
    expect(fetchPlan).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchPlan).toHaveBeenCalledTimes(2);
    expect(fetchPlan).toHaveBeenLastCalledWith(aqi('Delhi'), latest, expect.any(AbortSignal));
    expect(persistHousehold).toHaveBeenLastCalledWith(latest);
    expect(state()).toMatchObject({ household: latest, loadingPlan: false });
  });

  it.each([true, false])('ignores stale AQI and plan completions (reject=%s)', async (reject) => {
    const { requests, fetchAqi, fetchPlan, state } = setup();
    const staleAqi = pending<AqiFetchResult>();
    const stalePlan = pending<DayPlan>();
    fetchAqi.mockReturnValueOnce(staleAqi.promise).mockResolvedValueOnce(aqi('Delhi')).mockResolvedValueOnce(aqi('Pune'));
    fetchPlan.mockReturnValueOnce(stalePlan.promise).mockResolvedValueOnce(plan('Pune'));
    const first = requests.loadCity('Mumbai');
    await requests.loadCity('Delhi');
    await requests.loadCity('Pune');
    expect(fetchAqi.mock.calls[0]?.[2].aborted).toBe(true);
    expect(fetchPlan.mock.calls[0]?.[2].aborted).toBe(true);
    const finished = state();
    if (reject) {
      staleAqi.reject(new Error('stale AQI'));
      stalePlan.reject(new Error('stale plan'));
    } else {
      staleAqi.resolve(aqi('Mumbai'));
      stalePlan.resolve(plan('Delhi'));
    }
    await first;
    await Promise.allSettled([stalePlan.promise]);
    expect(state()).toBe(finished);
    expect(state()).toMatchObject({ activeCity: 'Pune', plan: plan('Pune'), aqiError: null, planError: null });
  });

  it.each(['aqi', 'plan'] as const)('aborts pending %s on disposal and ignores its completion', async (phase) => {
    const { requests, fetchAqi, fetchPlan, state } = setup();
    const city = pending<AqiFetchResult>();
    const day = pending<DayPlan>();
    if (phase === 'aqi') fetchAqi.mockReturnValueOnce(city.promise);
    else fetchAqi.mockResolvedValueOnce(aqi('Delhi'));
    fetchPlan.mockReturnValueOnce(day.promise);
    const running = requests.loadCity('Delhi');
    if (phase === 'plan') await running;
    const before = state();
    requests.dispose();
    const active = phase === 'aqi' ? fetchAqi.mock.calls : fetchPlan.mock.calls;
    expect(active[0]?.[2].aborted).toBe(true);
    city.resolve(aqi('Delhi'));
    day.resolve(plan('Delhi'));
    await running;
    expect(state()).toBe(before);
  });

  it('retries the failed city with its coordinates, then retries the plan without fetching AQI again', async () => {
    const { requests, fetchAqi, fetchPlan, state } = setup();
    const coords = { lat: 18.5, lon: 73.8 };
    fetchAqi.mockRejectedValueOnce(new Error('City unavailable')).mockResolvedValueOnce(aqi('Pune'));
    fetchPlan.mockRejectedValueOnce(new Error('Plan unavailable')).mockResolvedValueOnce(plan('Pune'));
    await requests.loadCity('Pune', coords);
    expect(state()).toMatchObject({ aqiError: 'City unavailable', loadingAqi: false, loadingPlan: false, liveAnnouncement: '' });
    await requests.retryCity();
    expect(fetchAqi).toHaveBeenLastCalledWith('Pune', coords, expect.any(AbortSignal));
    expect(state()).toMatchObject({ aqiError: null, planError: 'Plan unavailable', liveAnnouncement: '' });
    await requests.refreshPlan();
    expect(fetchAqi).toHaveBeenCalledTimes(2);
    expect(fetchPlan).toHaveBeenCalledTimes(2);
    expect(state()).toMatchObject({ activeCity: 'Pune', plan: plan('Pune'), loadingPlan: false, planError: null });
    expect(state().liveAnnouncement).toContain('day plan ready for Pune');
  });

  it('marks a plan as updating during the household debounce and retains a refresh error', async () => {
    const { requests, fetchAqi, fetchPlan, state } = setup();
    fetchAqi.mockResolvedValue(aqi('Delhi'));
    fetchPlan.mockResolvedValueOnce(plan('Delhi')).mockRejectedValueOnce(new Error('Refresh unavailable'));
    await requests.loadCity('Delhi');
    requests.changeHousehold({ ...household, hasPurifier: true });
    expect(state()).toMatchObject({ loadingPlan: true, plan: plan('Delhi'), planError: null });
    await vi.advanceTimersByTimeAsync(350);
    expect(state()).toMatchObject({ loadingPlan: false, plan: plan('Delhi'), planError: 'Refresh unavailable' });
  });

});

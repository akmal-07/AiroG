import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { fetchAqiData } from '@/features/aqi/api/fetchAqi';
import { loadHousehold, saveHousehold } from '@/features/household/utils/storage';
import type { Coordinates } from '../../../shared/suggestion';
import { createDashboardRequests, DEFAULT_CITY, initialDashboardState } from './dashboardRequests';

export const POPULAR_CITIES = ['Delhi', 'Mumbai', 'Bengaluru', 'Kolkata', 'Chennai', 'Hyderabad', 'Tirupati'] as const;

export function sanitizeCityInput(input: string): string {
  return input.trim().replace(/[^\w\s,.-]/gi, '').slice(0, 60).trim();
}

export function useAirQualityDashboard() {
  const [cityInput, setCityInput] = useState(DEFAULT_CITY);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [state, setState] = useState(() => initialDashboardState(loadHousehold()));
  const [requests] = useState(() => createDashboardRequests(state, {
    fetchAqi: fetchAqiData,
    persistHousehold: saveHousehold,
    publish: setState,
    async fetchPlan(aqi, household, signal) {
      const [{ fetchDayPlan }, { enrichDayPlan }] = await Promise.all([
        import('@/features/plan/api/plan'),
        import('@/features/plan/utils/impact'),
      ]);
      const { reading, bestWindow } = aqi;
      const plan = await fetchDayPlan({
        city: reading.city,
        aqi: reading.aqi,
        pm25: reading.pm25,
        pm10: reading.pm10,
        category: reading.category,
        bestWindow,
        peak: { hour: bestWindow.peakHour, aqi: bestWindow.peakAqi },
        household,
      }, signal);
      return enrichDayPlan(plan, aqi, household);
    },
    async enrichPlan(plan, aqi, household) {
      const { enrichDayPlan } = await import('@/features/plan/utils/impact');
      return enrichDayPlan(plan, aqi, household);
    },
  }));

  useEffect(() => {
    void requests.loadCity(DEFAULT_CITY);
    return requests.dispose;
  }, [requests]);

  function handleCityInputChange(value: string) {
    setSearchError(null);
    setCityInput(value);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const city = sanitizeCityInput(cityInput);
    if (!city) {
      setSearchError('Please enter an Indian city or town name.');
      return;
    }
    setSearchError(null);
    void requests.loadCity(city);
  }

  function handleCitySelect(value: string, coordinates?: Coordinates) {
    const city = sanitizeCityInput(value);
    setSearchError(null);
    setCityInput(city);
    if (city) void requests.loadCity(city, coordinates);
  }

  return {
    ...state,
    cityInput,
    setCityInput: handleCityInputChange,
    searchError,
    daySummary: state.plan?.summary ?? null,
    handleSubmit,
    handleCitySelect,
    handleRetryAqi: requests.retryCity,
    handleRetryPlan: requests.refreshPlan,
    handleHouseholdChange: requests.changeHousehold,
  };
}

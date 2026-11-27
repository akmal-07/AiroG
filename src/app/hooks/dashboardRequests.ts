import { forecastAvailability } from '../../../shared/forecastAvailability.js';
import type { AqiFetchResult, DayPlan, Household } from '@/types';
import type { Coordinates } from '../../../shared/suggestion';

interface CityRequest {
  readonly name: string;
  readonly coordinates?: Coordinates;
}

export interface DashboardRequestState {
  readonly activeCity: string;
  readonly activeCoordinates?: Coordinates;
  readonly loadingAqi: boolean;
  readonly aqiError: string | null;
  readonly aqiResult: AqiFetchResult | null;
  readonly household: Household;
  readonly plan: DayPlan | null;
  readonly loadingPlan: boolean;
  readonly planError: string | null;
  readonly liveAnnouncement: string;
}

interface DashboardRequestDependencies {
  readonly fetchAqi: (city: string, coords: Coordinates | undefined, signal: AbortSignal) => Promise<AqiFetchResult>;
  readonly fetchPlan: (aqi: AqiFetchResult, household: Household, signal: AbortSignal) => Promise<DayPlan>;
  readonly enrichPlan: (plan: DayPlan, aqi: AqiFetchResult, household: Household) => Promise<DayPlan>;
  readonly persistHousehold: (household: Household) => void;
  readonly publish: (state: DashboardRequestState) => void;
}

export const DEFAULT_CITY = 'Delhi';
const HOUSEHOLD_DEBOUNCE_MS = 350;

export function initialDashboardState(household: Household): DashboardRequestState {
  return {
    activeCity: DEFAULT_CITY, loadingAqi: true, aqiError: null, aqiResult: null,
    household, plan: null, loadingPlan: false, planError: null, liveAnnouncement: 'Welcome to AiroG.',
  };
}

export function createDashboardRequests(initial: DashboardRequestState, deps: DashboardRequestDependencies) {
  let state = initial;
  let lastCity: CityRequest = { name: DEFAULT_CITY };
  // Each request owns a controller. Its identity also acts as its sequence token.
  let cityRequest: AbortController | undefined;
  let planRequest: AbortController | undefined;
  let householdTimer: ReturnType<typeof setTimeout> | undefined;
  let householdRevision = 0;

  function update(patch: Partial<DashboardRequestState>) {
    state = { ...state, ...patch };
    deps.publish(state);
  }

  function cancelPlan() {
    clearTimeout(householdTimer);
    planRequest?.abort();
    planRequest = undefined;
  }

  async function refreshPlan(announceProgress = true) {
    const { aqiResult, household } = state;
    if (!aqiResult) return;
    cancelPlan();
    const request = new AbortController();
    planRequest = request;
    update({
      loadingPlan: true,
      planError: null,
      ...(announceProgress && { liveAnnouncement: 'Drafting a day plan for ' + aqiResult.reading.city + '…' }),
    });

    try {
      const plan = await deps.fetchPlan(aqiResult, household, request.signal);
      if (planRequest !== request) return;
      update({
        plan,
        loadingPlan: false,
        liveAnnouncement: (plan.isFallback ? 'Standard' : 'Personalized low-emission') +
          ' day plan ready for ' + aqiResult.reading.city + '.',
      });
    } catch (error) {
      if (planRequest !== request) return;
      const message = error instanceof Error ? error.message : 'Unable to generate day plan.';
      update({ planError: message, loadingPlan: false, liveAnnouncement: '' });
    } finally {
      if (planRequest === request) planRequest = undefined;
    }
  }

  async function loadCity(name: string, coordinates?: Coordinates) {
    lastCity = { name, coordinates };
    cityRequest?.abort();
    cancelPlan();
    const request = new AbortController();
    cityRequest = request;
    update({
      activeCity: name, activeCoordinates: coordinates, aqiResult: null, aqiError: null, loadingAqi: true,
      plan: null, planError: null, loadingPlan: true,
      liveAnnouncement: `Fetching air quality data for ${name}...`,
    });

    try {
      const aqiResult = await deps.fetchAqi(name, coordinates, request.signal);
      if (cityRequest !== request) return;
      const { city, aqi, category } = aqiResult.reading;
      const { windowText, peakHour } = aqiResult.bestWindow;
      const forecast = forecastAvailability(windowText, peakHour);
      update({
        aqiResult, activeCity: city, loadingAqi: false,
        liveAnnouncement: `Air quality updated for ${city}. AQI is ${aqi}, ${category}.${forecast.window ? ' Best forecast window is ' + windowText + ' IST.' : ''}`,
      });
      void refreshPlan(false);
    } catch (error) {
      if (cityRequest !== request) return;
      const message = error instanceof Error ? error.message : 'Failed to retrieve air quality data.';
      update({ aqiError: message, loadingAqi: false, loadingPlan: false, liveAnnouncement: '' });
    } finally {
      if (cityRequest === request) cityRequest = undefined;
    }
  }

  function changeHousehold(household: Household) {
    const revision = ++householdRevision;
    cancelPlan();
    deps.persistHousehold(household);
    const { aqiResult, plan } = state;
    update({ household, ...(aqiResult && { loadingPlan: true, planError: null }) });
    if (!aqiResult) return;

    if (plan) {
      void deps.enrichPlan(plan, aqiResult, household).then((enriched) => {
        if (state.aqiResult === aqiResult && state.plan === plan && householdRevision === revision) {
          update({ plan: enriched });
        }
      }).catch(() => {
        // The debounced refresh reports any failure loading the impact module.
      });
    }

    householdTimer = setTimeout(() => void refreshPlan(), HOUSEHOLD_DEBOUNCE_MS);
  }

  function dispose() {
    cityRequest?.abort();
    cityRequest = undefined;
    cancelPlan();
    householdRevision++;
  }

  return {
    loadCity,
    refreshPlan,
    changeHousehold,
    retryCity: () => loadCity(lastCity.name, lastCity.coordinates),
    dispose,
  };
}

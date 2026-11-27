import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { App } from '@/app/App';
import { Footer } from '../Footer';
import { PlanSection } from '@/features/plan/components/PlanSection';
import { AqiStatusBanner } from '@/features/aqi/components/AqiStatusBanner';
import { findBestOutdoorWindow } from '@/features/aqi/utils/forecastWindow';
import type { DayImpactSummary, ForecastHour } from '@/types';

it('renders three labeled native radios in one theme group', () => {
  const html = renderToStaticMarkup(<Footer />);
  expect(html).toContain('role="radiogroup" aria-label="Color theme"');
  const inputs = html.match(/<input[^>]*type="radio"[^>]*>/g) ?? [];
  expect(inputs).toHaveLength(3);
  expect(inputs.filter((input) => input.includes('checked=""'))).toHaveLength(1);
  for (const mode of ['light', 'dark', 'auto']) {
    expect(inputs.find((input) => input.includes('id="theme-' + mode + '"'))).toContain('name="color-theme"');
    expect(html).toContain('<label for="theme-' + mode + '"');
  }
  expect(html).not.toContain('role="radio"');
});

it('renders the plan, its exposure summary, and its action at the correct heading levels', () => {
  const summary: DayImpactSummary = { exposureScore: 22, riskCategory: 'Minimal', headline: 'Daily outlook', methodLine: 'Estimated' };
  const reading = { city: 'Delhi', aqi: 80, category: 'Satisfactory', updatedAt: '' } as const;
  const html = renderToStaticMarkup(<PlanSection plan={{
    date: '', city: 'Delhi', aqi: 80, isFallback: true, planType: 'standard plan',
    items: [{ id: '1', title: 'Kitchen Ventilation', detail: 'Open the vent', impact: 'Clear particles', category: 'indoor' }],
  }} daySummary={summary} aqiResult={{ reading, isDemo: false, bestWindow: findBestOutdoorWindow([], 80) }}
  activeCity="Delhi" loadingPlan={false} planError={null} onRetryPlan={() => {}} />);
  expect(html.match(/<h[2-4]\b/g)).toEqual(['<h2', '<h3', '<h3', '<h4']);
  expect(html).toMatch(/<h2 tabindex="-1" id="plan-section-heading"/);
  expect(html).toMatch(/<h3 id="day-summary-heading"/);
});

it('names the requested city and uses a local alert for AQI errors', () => {
  const loading = renderToStaticMarkup(<AqiStatusBanner loadingAqi requestedCity="Mumbai" aqiError={null} onRetry={() => {}} />);
  expect(loading).toContain('Mumbai');
  expect(loading).not.toMatch(/aria-live|role="status"/);
  expect(renderToStaticMarkup(<AqiStatusBanner loadingAqi={false} requestedCity="Mumbai" aqiError="Unavailable" onRetry={() => {}} />))
    .toContain('role="alert"');
});

it('renders one polite region for dashboard progress and success', () => {
  const html = renderToStaticMarkup(<App />);
  expect(html.match(/aria-live="polite"/g)).toHaveLength(1);
  expect(html.match(/role="status"/g)).toHaveLength(1);
});


function renderPlan(forecast: ForecastHour[], loadingPlan = false, planError: string | null = null, isDemo = true) {
  const reading = { city: 'Mumbai', aqi: 110, category: 'Moderate', updatedAt: isDemo ? '2026-01-01' : '2026-01-01T02:00:00Z' } as const;
  const daySummary: DayImpactSummary = { exposureScore: 22, riskCategory: 'Minimal', headline: 'Outlook', methodLine: 'Estimated' };
  return renderToStaticMarkup(<PlanSection
    plan={{
      date: '', city: reading.city, aqi: reading.aqi, isFallback: true, planType: 'standard plan',
      items: [{ id: '1', title: 'Kitchen Ventilation', detail: 'Open the vent', impact: 'Clear particles', category: 'indoor' }],
    }}
    daySummary={daySummary} activeCity={reading.city}
    aqiResult={{ reading, isDemo, bestWindow: findBestOutdoorWindow(forecast, reading.aqi) }}
    loadingPlan={loadingPlan} planError={planError} onRetryPlan={() => {}}
  />);
}

it.each([
  { forecast: [] },
  { forecast: [{ time: '2026-01-01T02:00:00Z', aqi: 180 }] },
])(
  'shares demo provenance and marks unavailable window and peak for forecast %j',
  ({ forecast }) => {
    const html = renderPlan(forecast);
    const text = decodeURIComponent(html.match(/https:\/\/wa\.me\/\?text=([^"]+)/)?.[1] ?? '');
    expect(text).toContain('*Source:* Demo sample · 2026-01-01');
    expect(text).toContain('*AiroG Air Quality Report — Mumbai*');
    expect(text).toContain('*Best Outdoor Window:* Unavailable');
    expect(text).toContain('*Peak Smog:* Unavailable');
    expect(text).toContain('Open AiroG: https://airog.vercel.app');
    expect(html).not.toContain('Around Unavailable');
    expect(text).not.toContain('180 AQI');
  },
);

it('shares the provider observation time in IST for a live reading', () => {
  const html = renderPlan([], false, null, false);
  const text = decodeURIComponent(html.match(/https:\/\/wa\.me\/\?text=([^"]+)/)?.[1] ?? '');
  expect(text).toMatch(/Live · OpenWeatherMap \| Observed 01\/01 7:30 am IST/i);
});

it('suppresses sharing during the update and on a failed refresh', () => {
  const updating = renderPlan([], true);
  const failed = renderPlan([], false, 'Could not refresh');
  expect(updating).toContain('Updating tailored plan');
  expect(failed).toContain('The previous plan is shown below.');
  for (const html of [updating, failed]) {
    expect(html).toContain('Kitchen Ventilation');
    expect(html).not.toContain('https://wa.me/');
  }
});

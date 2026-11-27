import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { AqiFetchResult, ForecastHour } from '@/types';
import { AqiHeroCard } from '../components/AqiHeroCard';
import { findBestOutdoorWindow, formatTimeLabel } from '../utils/forecastWindow';

function render(forecast: ForecastHour[], fields: Partial<AqiFetchResult['reading']> = {}, isDemo = false) {
  const reading = { city: 'Delhi', aqi: 80, updatedAt: '2026-01-01T00:00:00Z', category: 'Satisfactory', ...fields, forecast } as const;
  return renderToStaticMarkup(<AqiHeroCard aqiResult={{ reading, isDemo, bestWindow: findBestOutdoorWindow(forecast, reading.aqi) }} />);
}

it('renders the city heading, live badge, zero reading and rounded pollutant', () => {
  const html = render([], { pm25: 0, pm10: 19.6 });
  expect(html).toMatch(/<h2[^>]*id="live-aqi-heading"[^>]*>Delhi<\/h2>/);
  expect(html).toContain('Live Data');
  expect(html).toContain('>0</span>');
  expect(html).toContain('>20</span>');
});

it('renders demo data and a placeholder for absent pollutants', () => {
  const html = render([], {}, true);
  expect(html).toContain('Demo Dataset');
  expect(html.match(/>—<\/span>/g)).toHaveLength(2);
  expect(formatTimeLabel('2:20 PM')).toBe('2:20 PM');
});

it.each(['UTC', 'America/New_York'])('renders IST on a %s host', (timeZone) => {
  vi.stubEnv('TZ', timeZone);
  try {
    const html = render([{ time: '2026-01-01T00:00:00Z', aqi: 75 }]);
    expect(html).toMatch(/Observed 5:30 am IST/i);
  } finally {
    vi.unstubAllEnvs();
  }
});

it('shows unavailable forecast without a fabricated window or peak', () => {
  const html = render([]);
  expect(html).toContain('Forecast window unavailable');
  expect(html).not.toMatch(/Around Unavailable|Lowest-AQI stretch|Safer for errands|Highest pollution peak/);
});

it('labels a single forecast reading without treating it as a window or peak', () => {
  const html = render([{ time: '2026-01-01T14:00:00+05:30', aqi: 75 }]);
  expect(html).toContain('Hourly Forecast');
  expect(html).toContain('Only forecast reading (~75 AQI).');
  expect(html).not.toMatch(/Lowest-AQI stretch|Highest pollution peak/);
});

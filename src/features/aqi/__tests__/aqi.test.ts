import { sanitizeCityInput } from '@/app/hooks/useAirQualityDashboard';
import { DEMO_AQI_DATA } from '../data/demo';
import { describe, it, expect, vi } from 'vitest';
import {
  calculateCpcbAqi,
  getAqiBand,
  findBestOutdoorWindow,
  CPCB_BANDS,
} from '../utils/aqi';
import { shouldFetchSuggestions } from '../components/CitySearchAutocomplete';
import type { ForecastHour } from '@/types';

describe('CPCB AQI Math & Breakpoints', () => {
  it('correctly calculates Delhi announcement example (PM2.5: 135.3 -> AQI 312 Very Poor)', () => {
    const aqi = calculateCpcbAqi(135.3, 275.0);
    expect(aqi).toBe(312);

    const band = getAqiBand(aqi);
    expect(band.key).toBe('Very Poor');
    expect(band.badgeText).toContain('text-rose');
  });

  it('determines all 6 CPCB bands accurately from standard breakpoints', () => {
    // Good (0-50)
    expect(getAqiBand(0).key).toBe('Good');
    expect(getAqiBand(50).key).toBe('Good');

    // Satisfactory (51-100)
    expect(getAqiBand(51).key).toBe('Satisfactory');
    expect(getAqiBand(100).key).toBe('Satisfactory');

    // Moderate (101-200)
    expect(getAqiBand(101).key).toBe('Moderate');
    expect(getAqiBand(200).key).toBe('Moderate');

    // Poor (201-300)
    expect(getAqiBand(201).key).toBe('Poor');
    expect(getAqiBand(300).key).toBe('Poor');

    // Very Poor (301-400)
    expect(getAqiBand(301).key).toBe('Very Poor');
    expect(getAqiBand(400).key).toBe('Very Poor');

    // Severe (401-500+)
    expect(getAqiBand(401).key).toBe('Severe');
    expect(getAqiBand(500).key).toBe('Severe');
    expect(getAqiBand(650).key).toBe('Severe');
  });

  it('calculates exact PM2.5 boundary breakpoints precisely', () => {
    expect(calculateCpcbAqi(30, 0)).toBe(50); // Good boundary
    expect(calculateCpcbAqi(60, 0)).toBe(100); // Satisfactory boundary
    expect(calculateCpcbAqi(90, 0)).toBe(200); // Moderate boundary
    expect(calculateCpcbAqi(120, 0)).toBe(300); // Poor boundary
    expect(calculateCpcbAqi(250, 0)).toBe(400); // Very Poor boundary
    expect(calculateCpcbAqi(380, 0)).toBe(500); // Severe boundary
  });

  it('calculates exact PM10 boundary breakpoints precisely', () => {
    expect(calculateCpcbAqi(0, 50)).toBe(50); // Good boundary
    expect(calculateCpcbAqi(0, 100)).toBe(100); // Satisfactory boundary
    expect(calculateCpcbAqi(0, 250)).toBe(200); // Moderate boundary
    expect(calculateCpcbAqi(0, 350)).toBe(300); // Poor boundary
    expect(calculateCpcbAqi(0, 430)).toBe(400); // Very Poor boundary
    expect(calculateCpcbAqi(0, 510)).toBe(500); // Severe boundary
  });

  it('determines the dominant pollutant by taking the max sub-index', () => {
    // PM2.5 is dominant: PM2.5 sub-index 300 vs PM10 sub-index 100
    expect(calculateCpcbAqi(120, 100)).toBe(300);

    // PM10 is dominant: PM10 sub-index 300 vs PM2.5 sub-index 100
    expect(calculateCpcbAqi(60, 350)).toBe(300);
  });

  it('handles zero, negative, and missing pollutant values safely', () => {
    expect(calculateCpcbAqi(0, 0)).toBe(0);
    expect(calculateCpcbAqi(-10, -5)).toBe(0);
    expect(calculateCpcbAqi(undefined, 100)).toBe(100);
    expect(calculateCpcbAqi(60, undefined)).toBe(100);
  });

  it('pairs color with text label across all CPCB bands', () => {
    for (const band of CPCB_BANDS) {
      expect(band.label).toBeTruthy();
      expect(band.badgeBg).toBeTruthy();
      expect(band.badgeText).toBeTruthy();
      expect(band.dotColor).toBeTruthy();
      expect(band.rangeText).toBeTruthy();
    }
  });

  it('evaluates shouldFetchSuggestions to prevent rogue dropdown triggering', () => {
    // Initial mount with value "Delhi" and isUserTyping = false -> false
    expect(shouldFetchSuggestions(false, 'Delhi')).toBe(false);
    // After selection isUserTyping = false -> false
    expect(shouldFetchSuggestions(false, 'Mumbai, Maharashtra')).toBe(false);
    // User typing with >= 2 characters -> true
    expect(shouldFetchSuggestions(true, 'De')).toBe(true);
    expect(shouldFetchSuggestions(true, 'Delhi')).toBe(true);
    // User typing with < 2 characters -> false
    expect(shouldFetchSuggestions(true, 'D')).toBe(false);
    expect(shouldFetchSuggestions(true, '  ')).toBe(false);
  });

  it.each([
    ['PM2.5', [30, 60, 90, 120, 250, 380]],
    ['PM10', [50, 100, 250, 350, 430, 510]],
  ] as const)('keeps fractional readings monotonic across every %s breakpoint', (pollutant, boundaries) => {
    for (const boundary of boundaries) {
      const values = [-0.5, 0, 0.25, 0.5, 0.75, 1].map((delta) => pollutant === 'PM2.5'
        ? calculateCpcbAqi(boundary + delta)
        : calculateCpcbAqi(undefined, boundary + delta));
      expect(values.every((value) => value > 0)).toBe(true);
      expect(values).toEqual([...values].sort((a, b) => a - b));
    }
    expect(calculateCpcbAqi(135.3, 275)).toBe(312);
  });
});

describe('Forecast & Best Window Detection', () => {
  it('skips gaps and labels the full interval across IST midnight', () => {
    const samples: ForecastHour[] = [
      { time: '2026-01-01T14:00:00+05:30', aqi: 20 },
      { time: '2026-01-01T23:00:00+05:30', aqi: 220 },
      { time: '2026-01-02T00:00:00+05:30', aqi: 200 },
      { time: '2026-01-02T03:00:00+05:30', aqi: 380 },
    ];
    const window = findBestOutdoorWindow([...samples].reverse());
    expect(window.windowText).toMatch(/^01\/01 11:00 pm – 02\/01 1:00 am$/i);
    expect(window.averageAqi).toBe(210);
    expect(window.peakHour).toMatch(/^02\/01 3:00 am$/i);
    expect(window.peakAqi).toBe(380);
    expect(findBestOutdoorWindow(samples.filter((_, i) => i !== 2), 80).windowText)
      .toBe('Forecast window unavailable');
  });

  it('handles empty forecast gracefully without inventing hardcoded numbers', () => {
    const fallbackWithAqi = findBestOutdoorWindow([], 250);
    expect(fallbackWithAqi.windowText).toBe('Forecast window unavailable');
    expect(fallbackWithAqi.startHour).toBe('Unavailable');
    expect(fallbackWithAqi.peakHour).toBe('Unavailable');
    expect(fallbackWithAqi.averageAqi).toBe(250);
    expect(fallbackWithAqi.peakAqi).toBe(250);
    expect(fallbackWithAqi.category).toBe('Poor');

    const defaultFallback = findBestOutdoorWindow([]);
    expect(defaultFallback.averageAqi).toBe(0);
    expect(defaultFallback.windowText).toBe('Forecast window unavailable');
    expect(defaultFallback.averageAqi).not.toBe(150);
    expect(defaultFallback.peakAqi).not.toBe(320);
  });
});

describe('AQI Fetcher, Coordinate Handling & Session Cache', () => {
  it('sanitizes city input whitespace and case', async () => {
    const { fetchAqiData } = await import('../api/fetchAqi');
    const result = await fetchAqiData('   mUmBAi   ');
    expect(result.reading.city.toLowerCase()).toBe('mumbai');
    expect(result.reading.aqi).toBeGreaterThan(0);
  });

  it('matches multi-part location suggestions using fallback prefix matching', async () => {
    const { fetchAqiData } = await import('../api/fetchAqi');
    // Autocomplete returns label "Tirupati, Andhra Pradesh, IN"
    const result = await fetchAqiData('Tirupati, Andhra Pradesh, IN');
    expect(result.reading.city).toBe('Tirupati');
    expect(result.reading.aqi).toBe(38);
  });

  it('uses explicit coordinates and separates same-label locations in the cache', async () => {
    const forecast = [{ time: '2026-01-01T00:00:00Z', aqi: 80 }];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ city: 'Delhi', aqi: 0, pm25: 0, forecast }))
      .mockResolvedValueOnce(Response.json({ city: 'Delhi', aqi: 98, forecast }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const { fetchAqiData } = await import('../api/fetchAqi');
      const india = { lat: 28.6, lon: 77.2 };
      const other = { lat: 42, lon: -74 };
      const first = await fetchAqiData('Delhi', india);
      expect(first.reading.aqi).toBe(0);
      expect((await fetchAqiData('Delhi', other)).reading.aqi).toBe(98);
      expect(await fetchAqiData('Delhi', india)).toBe(first);
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/aqi?city=Delhi&lat=28.6&lon=77.2',
        '/api/aqi?city=Delhi&lat=42&lon=-74',
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('throws user-friendly error for empty or whitespace-only input', async () => {
    const { fetchAqiData } = await import('../api/fetchAqi');
    await expect(fetchAqiData('')).rejects.toThrow('Please enter a valid city name.');
    await expect(fetchAqiData('    ')).rejects.toThrow('Please enter a valid city name.');
  });

  it('throws user-friendly error for completely unknown non-existent cities', async () => {
    const { fetchAqiData } = await import('../api/fetchAqi');
    await expect(fetchAqiData('NonExistentCityXYZ12345')).rejects.toThrow(
      /Air quality data is temporarily unavailable/
    );
  });
});


it('derives all ten current readings and all 63 forecast AQIs from their pollutants', () => {
  expect(DEMO_AQI_DATA).toHaveLength(10);
  let count = 0;
  for (const reading of DEMO_AQI_DATA) {
    const aqi = calculateCpcbAqi(reading.pm25, reading.pm10);
    expect(reading.aqi, reading.city).toBe(aqi);
    expect(reading.category).toBe(getAqiBand(aqi).key);
    expect(reading.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const hour of reading.forecast ?? []) {
      expect(hour.aqi, reading.city + ' ' + hour.time).toBe(calculateCpcbAqi(hour.pm25, hour.pm10));
      expect(hour.category).toBe(getAqiBand(hour.aqi).key);
      expect(Number.isFinite(Date.parse(hour.time))).toBe(true);
      count++;
    }
  }
  expect(count).toBe(63);
});

it('preserves meaningful Unicode city names and rejects input made only of punctuation or marks', () => {
  expect(sanitizeCityInput('  दिल्ली ✨  ')).toBe('दिल्ली');
  expect(sanitizeCityInput(' , . - ् ')).toBe('');
  expect(sanitizeCityInput('क'.repeat(61))).toHaveLength(60);
});

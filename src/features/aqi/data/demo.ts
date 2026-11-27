import { matchesCity } from '../utils/cityLocations';
import type { Coordinates } from '../../../../shared/suggestion.js';
import { calculateCpcbAqi } from '../../../../shared/cpcbAqi.js';
import type { AqiReading, ForecastHour } from '@/types';
import { getAqiBand } from '../utils/aqi';

const SAMPLE_DATE = '2026-01-01';

function createHourlyForecast(
  hours: readonly { readonly hour: number; readonly pm25: number; readonly pm10: number }[],
): ForecastHour[] {
  return hours.map(({ hour, pm25, pm10 }) => {
    const aqi = calculateCpcbAqi(pm25, pm10);
    const time = SAMPLE_DATE + 'T' + String(hour).padStart(2, '0') + ':00:00+05:30';
    return { time, pm25, pm10, aqi, category: getAqiBand(aqi).key };
  });
}

/**
 * Realistic curated AQI data and hourly forecasts for 10 Indian cities.
 * Delhi reflects a severe winter smog episode (AQI ~312 Very Poor) with evening peak and afternoon low.
 */
const samples: readonly Omit<AqiReading, 'aqi' | 'category' | 'updatedAt' | 'isDemo'>[] = [
  {
    city: 'Delhi',
    pm25: 135.3,
    pm10: 275.0,
    pollutants: {
      pm25: 135.3,
      pm10: 275.0,
      no2: 68.4,
      o3: 42.1,
      co: 2.1,
      so2: 18.5,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 165, pm10: 310 },
      { hour: 8, pm25: 180, pm10: 330 },
      { hour: 10, pm25: 140, pm10: 280 },
      { hour: 12, pm25: 110, pm10: 240 },
      { hour: 14, pm25: 98, pm10: 210 },
      { hour: 15, pm25: 104, pm10: 220 },
      { hour: 18, pm25: 138, pm10: 280 },
      { hour: 20, pm25: 190, pm10: 345 },
      { hour: 22, pm25: 175, pm10: 325 },
    ]),
  },
  {
    city: 'Mumbai',
    pm25: 48.0,
    pm10: 115.0,
    pollutants: {
      pm25: 48.0,
      pm10: 115.0,
      no2: 32.0,
      o3: 35.0,
      co: 1.1,
      so2: 12.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 40, pm10: 100 },
      { hour: 9, pm25: 58, pm10: 130 },
      { hour: 12, pm25: 50, pm10: 120 },
      { hour: 15, pm25: 38, pm10: 95 },
      { hour: 16, pm25: 48, pm10: 115 },
      { hour: 21, pm25: 53, pm10: 125 },
    ]),
  },
  {
    city: 'Bengaluru',
    pm25: 21.0,
    pm10: 58.0,
    pollutants: {
      pm25: 21.0,
      pm10: 58.0,
      no2: 18.0,
      o3: 28.0,
      co: 0.7,
      so2: 8.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 16, pm10: 45 },
      { hour: 9, pm25: 25, pm10: 68 },
      { hour: 12, pm25: 21, pm10: 58 },
      { hour: 13, pm25: 18, pm10: 50 },
      { hour: 18, pm25: 27, pm10: 72 },
      { hour: 21, pm25: 22, pm10: 60 },
    ]),
  },
  {
    city: 'Chennai',
    pm25: 23.5,
    pm10: 65.0,
    pollutants: {
      pm25: 23.5,
      pm10: 65.0,
      no2: 20.0,
      o3: 31.0,
      co: 0.8,
      so2: 9.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 19, pm10: 54 },
      { hour: 9, pm25: 28, pm10: 74 },
      { hour: 12, pm25: 24, pm10: 65 },
      { hour: 13, pm25: 20, pm10: 56 },
      { hour: 18, pm25: 30, pm10: 78 },
      { hour: 21, pm25: 23, pm10: 62 },
    ]),
  },
  {
    city: 'Kolkata',
    pm25: 98.0,
    pm10: 190.0,
    pollutants: {
      pm25: 98.0,
      pm10: 190.0,
      no2: 52.0,
      o3: 38.0,
      co: 1.6,
      so2: 15.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 108, pm10: 210 },
      { hour: 9, pm25: 114, pm10: 225 },
      { hour: 12, pm25: 90, pm10: 175 },
      { hour: 13, pm25: 75, pm10: 150 },
      { hour: 18, pm25: 102, pm10: 200 },
      { hour: 21, pm25: 116, pm10: 230 },
    ]),
  },
  {
    city: 'Hyderabad',
    pm25: 52.0,
    pm10: 122.0,
    pollutants: {
      pm25: 52.0,
      pm10: 122.0,
      no2: 34.0,
      o3: 36.0,
      co: 1.2,
      so2: 13.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 42, pm10: 105 },
      { hour: 9, pm25: 60, pm10: 135 },
      { hour: 12, pm25: 53, pm10: 124 },
      { hour: 13, pm25: 40, pm10: 100 },
      { hour: 18, pm25: 58, pm10: 132 },
      { hour: 21, pm25: 50, pm10: 120 },
    ]),
  },
  {
    city: 'Pune',
    pm25: 42.0,
    pm10: 95.0,
    pollutants: {
      pm25: 42.0,
      pm10: 95.0,
      no2: 26.0,
      o3: 32.0,
      co: 1.0,
      so2: 10.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 35, pm10: 85 },
      { hour: 9, pm25: 48, pm10: 115 },
      { hour: 12, pm25: 42, pm10: 95 },
      { hour: 13, pm25: 32, pm10: 80 },
      { hour: 18, pm25: 45, pm10: 105 },
      { hour: 21, pm25: 43, pm10: 100 },
    ]),
  },
  {
    city: 'Jaipur',
    pm25: 92.0,
    pm10: 180.0,
    pollutants: {
      pm25: 92.0,
      pm10: 180.0,
      no2: 44.0,
      o3: 39.0,
      co: 1.4,
      so2: 14.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 98, pm10: 195 },
      { hour: 9, pm25: 104, pm10: 205 },
      { hour: 12, pm25: 88, pm10: 170 },
      { hour: 13, pm25: 70, pm10: 145 },
      { hour: 18, pm25: 100, pm10: 195 },
      { hour: 21, pm25: 106, pm10: 210 },
    ]),
  },
  {
    city: 'Tirupati',
    pm25: 13.5,
    pm10: 38.0,
    pollutants: {
      pm25: 13.5,
      pm10: 38.0,
      no2: 12.0,
      o3: 24.0,
      co: 0.5,
      so2: 6.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 11, pm10: 30 },
      { hour: 9, pm25: 16, pm10: 45 },
      { hour: 12, pm25: 13, pm10: 38 },
      { hour: 13, pm25: 12, pm10: 34 },
      { hour: 18, pm25: 18, pm10: 48 },
      { hour: 21, pm25: 13, pm10: 36 },
    ]),
  },
  {
    city: 'Kakinada',
    pm25: 16.0,
    pm10: 48.0,
    pollutants: {
      pm25: 16.0,
      pm10: 48.0,
      no2: 15.0,
      o3: 26.0,
      co: 0.6,
      so2: 7.0,
    },
    forecast: createHourlyForecast([
      { hour: 6, pm25: 13, pm10: 40 },
      { hour: 9, pm25: 19, pm10: 54 },
      { hour: 12, pm25: 16, pm10: 48 },
      { hour: 13, pm25: 14, pm10: 42 },
      { hour: 18, pm25: 20, pm10: 58 },
      { hour: 21, pm25: 15, pm10: 44 },
    ]),
  },
];

export const DEMO_AQI_DATA: readonly AqiReading[] = samples.map((sample) => {
  const aqi = calculateCpcbAqi(sample.pm25, sample.pm10);
  return { ...sample, aqi, category: getAqiBand(aqi).key, updatedAt: SAMPLE_DATE, isDemo: true };
});

export function getDemoAqi(label: string, coords?: Coordinates): AqiReading | undefined {
  return DEMO_AQI_DATA.find((entry) => matchesCity(label, entry.city.toLowerCase(), coords));
}

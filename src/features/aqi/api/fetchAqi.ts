import type { AqiFetchResult, AqiReading, ForecastHour } from '@/types';
import type { Coordinates } from '../../../../shared/suggestion';
import { knownCity } from '../utils/cityLocations';
import { findBestOutdoorWindow, getAqiBand } from '../utils/aqi';

interface CacheEntry {
  readonly result: AqiFetchResult;
  readonly timestamp: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute session cache for instant (0ms) repeat switching
const MAX_CACHE_ENTRIES = 30;
const aqiCache = new Map<string, CacheEntry>();

interface ApiAqiResponse {
  readonly city: string;
  readonly aqi: number;
  readonly pm25?: number;
  readonly pm10?: number;
  readonly no2?: number;
  readonly o3?: number;
  readonly co?: number;
  readonly so2?: number;
  readonly updatedAt?: string;
  readonly forecast?: readonly ForecastHour[];
}

const validAqi = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 500;
const validTime = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
const validPollutant = (value: unknown): boolean =>
  value === undefined || (typeof value === 'number' && Number.isFinite(value) && value >= 0);

function isAqiResponse(value: unknown): value is ApiAqiResponse {
  if (!value || typeof value !== 'object') return false;
  const { city, aqi, pm25, pm10, no2, o3, co, so2, updatedAt } = value as Record<string, unknown>;
  return typeof city === 'string' && !!city.trim() && validAqi(aqi)
    && [pm25, pm10, no2, o3, co, so2].every(validPollutant)
    && (updatedAt === undefined || validTime(updatedAt));
}

function isForecastHour(value: unknown): value is ForecastHour {
  if (!value || typeof value !== 'object') return false;
  const { time, aqi, pm25, pm10 } = value as Record<string, unknown>;
  return validTime(time) && validAqi(aqi) && validPollutant(pm25) && validPollutant(pm10);
}

/**
 * Fetches AQI for a given city via the serverless proxy /api/aqi.
 * If the API is unavailable, network fails, or keys are missing, falls back to curated Indian demo data.
 * Throws a user-friendly error if the city is unknown to both live API and demo dataset.
 */
export async function fetchAqiData(
  city: string,
  coords?: Coordinates,
  signal?: AbortSignal
): Promise<AqiFetchResult> {
  signal?.throwIfAborted();
  const normalizedKey = city.trim().toLowerCase();
  if (!normalizedKey) {
    throw new Error('Please enter a valid city name.');
  }

  const targetCoords = coords ?? knownCity(normalizedKey);
  const cacheKey = targetCoords
    ? JSON.stringify([normalizedKey, targetCoords.lat, targetCoords.lon])
    : normalizedKey;

  const now = Date.now();
  for (const [key, entry] of aqiCache) {
    if (now - entry.timestamp >= CACHE_TTL_MS) aqiCache.delete(key);
  }
  const cached = aqiCache.get(cacheKey);
  if (cached) return cached.result;

  let notFound = false;
  // 2. Attempt live serverless API fetch
  try {
    let url = `/api/aqi?city=${encodeURIComponent(city.trim())}`;
    if (targetCoords) {
      url += `&lat=${targetCoords.lat}&lon=${targetCoords.lon}`;
    }

    const response = await fetch(url, { signal });

    notFound = response.status === 404;
    if (response.ok) {
      const data: unknown = await response.json();

      if (isAqiResponse(data)) {
        const computedAqi = data.aqi;
        const category = getAqiBand(computedAqi).key;
        const forecast = Array.isArray(data.forecast) ? data.forecast.slice(0, 24).filter(isForecastHour) : [];
        const bestWindow = findBestOutdoorWindow(forecast, computedAqi);

        const reading: AqiReading = {
          city: data.city,
          aqi: computedAqi,
          pm25: data.pm25,
          pm10: data.pm10,
          category,
          updatedAt: data.updatedAt ?? '',
          isDemo: false,
          pollutants: {
            pm25: data.pm25,
            pm10: data.pm10,
            no2: data.no2,
            o3: data.o3,
            co: data.co,
            so2: data.so2,
          },
          forecast,
        };

        const result: AqiFetchResult = {
          reading,
          bestWindow,
          isDemo: false,
        };

        signal?.throwIfAborted();
        if (forecast.length) {
          const oldest = aqiCache.keys().next().value;
          if (!aqiCache.has(cacheKey) && aqiCache.size >= MAX_CACHE_ENTRIES && oldest !== undefined) {
            aqiCache.delete(oldest);
          }
          aqiCache.set(cacheKey, { result, timestamp: Date.now() });
        }
        return result;
      }
    }
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof Error && error.name === 'AbortError') throw error;
    // Network or proxy failure: gracefully fall through to demo data
  }

  // 3. Fallback to curated Indian demo data (handles "Tirupati, Andhra Pradesh, IN" -> "Tirupati")
  signal?.throwIfAborted();
  const { getDemoAqi } = await import('../data/demo');
  signal?.throwIfAborted();
  const demoReading = getDemoAqi(normalizedKey, coords);
  if (demoReading) {
    return {
      reading: demoReading,
      bestWindow: findBestOutdoorWindow(demoReading.forecast ?? [], demoReading.aqi),
      isDemo: true,
    };
  }

  throw new Error(notFound
    ? 'Air quality data was not found for ' + city + '. Try another city.'
    : 'Air quality data is temporarily unavailable for ' + city + '. Please try again.');
}

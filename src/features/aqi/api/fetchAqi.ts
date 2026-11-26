import type { AqiFetchResult, AqiReading, ForecastHour } from '@/types';
import type { Coordinates } from '../../../../shared/suggestion';
import { calculateCpcbAqi, findBestOutdoorWindow, getAqiBand } from '../utils/aqi';

interface CacheEntry {
  readonly result: AqiFetchResult;
  readonly timestamp: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute session cache for instant (0ms) repeat switching
const aqiCache = new Map<string, CacheEntry>();

/** Known coordinates for popular cities to skip geocoding round-trips */
const KNOWN_COORDINATES: Record<string, { lat: number; lon: number }> = {
  delhi: { lat: 28.6139, lon: 77.209 },
  mumbai: { lat: 19.076, lon: 72.8777 },
  bengaluru: { lat: 12.9716, lon: 77.5946 },
  kolkata: { lat: 22.5726, lon: 88.3639 },
  chennai: { lat: 13.0827, lon: 80.2707 },
  hyderabad: { lat: 17.385, lon: 78.4867 },
  tirupati: { lat: 13.6288, lon: 79.4192 },
  indiranagar: { lat: 12.9784, lon: 77.6408 },
  pune: { lat: 18.5204, lon: 73.8567 },
  ahmedabad: { lat: 23.0225, lon: 72.5714 },
  jaipur: { lat: 26.9124, lon: 75.7873 },
  lucknow: { lat: 26.8467, lon: 80.9462 },
};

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
  readonly error?: string;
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

  const targetCoords = coords ?? KNOWN_COORDINATES[normalizedKey];
  const cacheKey = targetCoords
    ? JSON.stringify([normalizedKey, targetCoords.lat, targetCoords.lon])
    : normalizedKey;

  // 1. Check in-memory cache (instant 0ms on repeat)
  const cached = aqiCache.get(cacheKey);
  const now = Date.now();
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return cached.result;
  }

  // 2. Attempt live serverless API fetch
  try {
    let url = `/api/aqi?city=${encodeURIComponent(city.trim())}`;
    if (targetCoords) {
      url += `&lat=${targetCoords.lat}&lon=${targetCoords.lon}`;
    }

    const response = await fetch(url, { signal });

    if (response.ok) {
      const data = (await response.json()) as ApiAqiResponse;

      if (data && typeof data.city === 'string') {
        const computedAqi = typeof data.aqi === 'number' && data.aqi > 0
          ? data.aqi
          : calculateCpcbAqi(data.pm25, data.pm10);

        const category = getAqiBand(computedAqi).key;
        const forecast: readonly ForecastHour[] = Array.isArray(data.forecast) ? data.forecast : [];
        const bestWindow = findBestOutdoorWindow(forecast, computedAqi);

        const reading: AqiReading = {
          city: data.city,
          aqi: computedAqi,
          pm25: data.pm25,
          pm10: data.pm10,
          category,
          updatedAt: data.updatedAt || new Date().toISOString(),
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
        aqiCache.set(cacheKey, { result, timestamp: now });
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
  const cityNameOnly = city.split(',')[0]?.trim() || city;
  const demoReading = getDemoAqi(city) || getDemoAqi(cityNameOnly);
  if (demoReading) {
    const forecast = demoReading.forecast || [];
    const bestWindow = findBestOutdoorWindow(forecast);

    const result: AqiFetchResult = {
      reading: {
        ...demoReading,
        isDemo: true,
      },
      bestWindow,
      isDemo: true,
    };

    signal?.throwIfAborted();
    aqiCache.set(cacheKey, { result, timestamp: now });
    return result;
  }

  // 4. City not found in live API or demo data
  throw new Error(`Unable to find air quality data for "${city}". Please try Delhi, Mumbai, Bengaluru, or another major city.`);
}

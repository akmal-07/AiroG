import {
  type ApiRequest,
  type ApiResponse,
  ensureMethod,
  sendJson,
  sendError,
  getEnv,
  sanitizeQuery,
  fetchWithTimeout,
  TIMEOUT_GEO_MS,
  TIMEOUT_AQI_MS,
  CACHE_CONTROL_EDGE,
} from './_utils.js';

import { InvalidAqiResponse, parseGeocode, parsePollution, readProviderJson, validCoordinates } from './_aqiProvider.js';

const FORECAST_HOURS = 24;

/**
 * Serverless API handler: /api/aqi?city=<name>&lat=<lat>&lon=<lon>
 * Geocodes city (or skips if coordinates provided) and queries OpenWeather Air Pollution endpoints in parallel.
 * Returns computed CPCB AQI, pollutant components, and 24-hour forecast.
 */
export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!ensureMethod(req, res, ['GET'])) {
    return;
  }

  try {
    const host = req.headers.host ?? 'localhost';
    const parsedUrl = new URL(req.url ?? '/', `http://${host}`);
    const rawCity = parsedUrl.searchParams.get('city');

    if (!rawCity || !rawCity.trim()) {
      sendError(res, 400, 'Missing required query parameter "city".');
      return;
    }

    const city = sanitizeQuery(rawCity);
    if (!city) {
      sendError(res, 400, 'Invalid city name provided.');
      return;
    }

    const apiKey = getEnv('OPENWEATHER_API_KEY');
    if (!apiKey) {
      sendError(res, 500, 'OpenWeather API key is not configured on the server.');
      return;
    }

    // Check optional lat and lon query parameters to skip geocoding completely
    const rawLat = parsedUrl.searchParams.get('lat');
    const rawLon = parsedUrl.searchParams.get('lon');
    let lat: number | undefined;
    let lon: number | undefined;
    let name = city;

    if (rawLat && rawLon) {
      const parsedLat = Number(rawLat);
      const parsedLon = Number(rawLon);
      if (rawLat.trim() && rawLon.trim() && validCoordinates(parsedLat, parsedLon)) {
        lat = parsedLat;
        lon = parsedLon;
      }
    }

    if (lat === undefined || lon === undefined) {
      // 1. Geocode City
      const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
        city
      )}&limit=1&appid=${encodeURIComponent(apiKey)}`;
      const geoResponse = await fetchWithTimeout(geoUrl, {}, TIMEOUT_GEO_MS);

      if (!geoResponse.ok) {
        sendError(res, geoResponse.status, `Failed to geocode city "${city}".`);
        return;
      }

      const location = parseGeocode(await readProviderJson(geoResponse));
      if (!location) {
        sendError(res, 404, 'City "' + city + '" not found.');
        return;
      }

      ({ lat, lon, name } = location);
    }

    // 2. Fetch current pollution and forecast in parallel
    const currentUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${encodeURIComponent(apiKey)}`;
    const forecastUrl = `https://api.openweathermap.org/data/2.5/air_pollution/forecast?lat=${lat}&lon=${lon}&appid=${encodeURIComponent(apiKey)}`;

    const [currentRes, forecastRes] = await Promise.all([
      fetchWithTimeout(currentUrl, {}, TIMEOUT_AQI_MS),
      fetchWithTimeout(forecastUrl, {}, TIMEOUT_AQI_MS),
    ]);

    if (!currentRes.ok || !forecastRes.ok) {
      sendError(res, 502, 'Failed to fetch pollution data from OpenWeather.');
      return;
    }

    const [currentData, forecastData] = await Promise.all([
      readProviderJson(currentRes),
      readProviderJson(forecastRes),
    ]);

    const [currentItem] = parsePollution(currentData, 1);
    const forecast = parsePollution(forecastData, FORECAST_HOURS).map(({ time, aqi, pm25, pm10 }) =>
      ({ time, aqi, pm25, pm10 })
    );
    if (!currentItem || forecast.length === 0) {
      sendError(res, 502, 'Empty air pollution reading or forecast returned from provider.');
      return;
    }
    const { time: updatedAt, ...reading } = currentItem;

    sendJson(
      res,
      200,
      { city: name, ...reading, updatedAt, forecast },
      CACHE_CONTROL_EDGE
    );
  } catch (error) {
    if (error instanceof InvalidAqiResponse) {
      sendError(res, 502, 'Invalid response returned by pollution provider.');
    } else if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      sendError(res, 504, 'Upstream pollution provider timed out.');
    } else {
      sendError(res, 500, 'Internal Server Error');
    }
  }
}

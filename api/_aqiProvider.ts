import { calculateCpcbAqi } from '../shared/cpcbAqi.js';

export class InvalidAqiResponse extends Error {}

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new InvalidAqiResponse();
  return value as Record<string, unknown>;
}

export function validCoordinates(lat: unknown, lon: unknown): boolean {
  return typeof lat === 'number' && Number.isFinite(lat) && Math.abs(lat) <= 90
    && typeof lon === 'number' && Number.isFinite(lon) && Math.abs(lon) <= 180;
}

export async function readProviderJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) throw new InvalidAqiResponse();
    throw error;
  }
}

export function parseGeocode(raw: unknown, preferIndia: boolean) {
  if (!Array.isArray(raw)) throw new InvalidAqiResponse();
  if (raw.length === 0) return undefined;
  const indianMatch = preferIndia
    ? raw.find((candidate: unknown) =>
      candidate !== null && typeof candidate === 'object' && 'country' in candidate
      && candidate.country === 'IN')
    : undefined;
  const { name, lat, lon } = record(indianMatch ?? raw[0]);
  if (typeof name !== 'string' || !name.trim() || typeof lat !== 'number' || typeof lon !== 'number'
    || !validCoordinates(lat, lon)) throw new InvalidAqiResponse();
  return { name, lat, lon };
}

function pollutant(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new InvalidAqiResponse();
  return value;
}

function parsePollutionItem(raw: unknown) {
  const { dt, components } = record(raw);
  if (typeof dt !== 'number' || !Number.isFinite(dt) || Math.abs(dt) > 8.64e12) throw new InvalidAqiResponse();
  const fields = record(components);
  const pm25 = pollutant(fields['pm2_5']);
  const pm10 = pollutant(fields['pm10']);
  if (pm25 === undefined && pm10 === undefined) throw new InvalidAqiResponse();
  return {
    time: new Date(dt * 1000).toISOString(),
    aqi: calculateCpcbAqi(pm25, pm10),
    pm25,
    pm10,
    no2: pollutant(fields['no2']),
    o3: pollutant(fields['o3']),
    co: pollutant(fields['co']),
    so2: pollutant(fields['so2']),
  };
}

export function parsePollution(raw: unknown, limit: number) {
  const list = record(raw)['list'];
  if (!Array.isArray(list)) throw new InvalidAqiResponse();
  return list.slice(0, limit).map(parsePollutionItem);
}

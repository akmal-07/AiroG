import { UNAVAILABLE_HOUR, UNAVAILABLE_WINDOW } from '../../../../shared/forecastAvailability.js';
import type { ForecastHour, OutdoorWindowInfo } from '@/types';
import { getAqiBand } from './aqi';

/**
 * Formats a timestamp or time string into a 12-hour human time (e.g., "2:00 PM").
 */
export function formatTimeLabel(timeStr: string): string {
  if (/\d+:\d+\s+(?:AM|PM)/i.test(timeStr)) {
    return timeStr;
  }
  try {
    const date = new Date(timeStr);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }
  } catch {
    // Fail-safe fallback to raw string
  }
  return timeStr;
}

const HOUR_MS = 3_600_000;
const forecastDay = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit',
});

export function formatForecastTime(timestamp: number): string {
  return forecastDay.format(timestamp) + ' ' + formatTimeLabel(new Date(timestamp).toISOString());
}

/** Chooses two consecutive hourly slots and displays their full interval in IST. */
export function findBestOutdoorWindow(
  forecast: readonly ForecastHour[],
  currentAqi = 0,
): OutdoorWindowInfo {
  const hours = forecast.flatMap(({ time, aqi }) => {
    const timestamp = Date.parse(time);
    return Number.isFinite(timestamp) && Number.isFinite(aqi) ? [{ timestamp, aqi }] : [];
  }).sort((a, b) => a.timestamp - b.timestamp);

  let peak = hours[0];
  let best: { start: number; average: number } | undefined;
  for (const [index, hour] of hours.entries()) {
    if (!peak || hour.aqi > peak.aqi) peak = hour;
    const next = hours[index + 1];
    if (!next || next.timestamp - hour.timestamp !== HOUR_MS) continue;
    const average = (hour.aqi + next.aqi) / 2;
    if (!best || average < best.average) best = { start: hour.timestamp, average };
  }

  const single = hours.length === 1 && peak ? formatForecastTime(peak.timestamp) : undefined;
  const startHour = best ? formatForecastTime(best.start) : single ?? UNAVAILABLE_HOUR;
  const endHour = best ? formatForecastTime(best.start + 2 * HOUR_MS) : startHour;
  const averageAqi = Math.round(best?.average ?? (single ? peak?.aqi : undefined) ?? currentAqi);
  const peakAqi = Math.round(peak?.aqi ?? currentAqi);
  return {
    startHour, endHour,
    windowText: best ? startHour + ' – ' + endHour : single ?? UNAVAILABLE_WINDOW,
    averageAqi,
    category: getAqiBand(averageAqi).key,
    peakHour: peak ? formatForecastTime(peak.timestamp) : UNAVAILABLE_HOUR,
    peakAqi,
    peakCategory: getAqiBand(peakAqi).key,
  };
}

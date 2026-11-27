export const UNAVAILABLE_HOUR = 'Unavailable';
export const UNAVAILABLE_WINDOW = 'Forecast window unavailable';

export function forecastAvailability(windowText: string, peakHour: string) {
  const single = windowText !== UNAVAILABLE_WINDOW && !windowText.includes(' – ');
  return {
    single,
    window: windowText !== UNAVAILABLE_WINDOW && !single,
    peak: peakHour !== UNAVAILABLE_HOUR && !single,
  };
}

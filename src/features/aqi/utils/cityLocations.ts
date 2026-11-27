import type { Coordinates } from '../../../../shared/suggestion.js';

const knownCities: Readonly<Record<string, Coordinates & { state?: string }>> = {
  delhi: { state: 'delhi', lat: 28.6139, lon: 77.209 },
  mumbai: { state: 'maharashtra', lat: 19.076, lon: 72.8777 },
  bengaluru: { state: 'karnataka', lat: 12.9716, lon: 77.5946 },
  chennai: { state: 'tamil nadu', lat: 13.0827, lon: 80.2707 },
  kolkata: { state: 'west bengal', lat: 22.5726, lon: 88.3639 },
  hyderabad: { state: 'telangana', lat: 17.385, lon: 78.4867 },
  pune: { state: 'maharashtra', lat: 18.5204, lon: 73.8567 },
  jaipur: { state: 'rajasthan', lat: 26.9124, lon: 75.7873 },
  tirupati: { state: 'andhra pradesh', lat: 13.6288, lon: 79.4192 },
  kakinada: { state: 'andhra pradesh', lat: 16.9891, lon: 82.2475 },
  indiranagar: { lat: 12.9784, lon: 77.6408 },
  ahmedabad: { lat: 23.0225, lon: 72.5714 },
  lucknow: { lat: 26.8467, lon: 80.9462 },
};

export function knownCity(name: string) {
  return Object.hasOwn(knownCities, name) ? knownCities[name] : undefined;
}

export function matchesCity(label: string, name: string, coordinates?: Coordinates): boolean {
  const [city, ...regions] = label.toLowerCase().split(',').map((part) => part.trim());
  if (city !== name) return false;
  const location = knownCity(name);
  if (!location) return !coordinates && regions.length === 0;
  if (regions.some((region) => region !== location.state && region !== 'india' && region !== 'in')) return false;
  // Geocoders may identify slightly different centers for the same city.
  return !coordinates || (Math.abs(coordinates.lat - location.lat) <= 0.05
    && Math.abs(coordinates.lon - location.lon) <= 0.05);
}

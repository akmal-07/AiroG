import React from 'react';
import type { Coordinates } from '../../../../shared/suggestion';
import { matchesCity } from '../utils/cityLocations';
import { CitySearchAutocomplete } from './CitySearchAutocomplete';

export interface CitySearchBarProps {
  readonly cityInput: string;
  readonly activeCity: string;
  readonly activeCoordinates?: Coordinates;
  readonly loadingAqi: boolean;
  readonly popularCities: readonly string[];
  readonly searchError?: string | null;
  readonly onChangeCityInput: (value: string) => void;
  readonly onSelectCity: (cityName: string, coordinates?: Coordinates) => void;
  readonly onSubmit: (e: React.FormEvent) => void;
}

/**
 * Apple-grade city search bar with real-time geocoding autocomplete
 * and one-tap quick-selection pills for major Indian metropolitan areas.
 * Search controls stay focusable while requests run.
 */
export const CitySearchBar: React.FC<CitySearchBarProps> = ({
  cityInput,
  activeCity,
  activeCoordinates,
  loadingAqi,
  popularCities,
  searchError,
  onChangeCityInput,
  onSelectCity,
  onSubmit,
}) => {
  return (
    <section
      aria-labelledby="city-search-heading"
      aria-busy={loadingAqi}
      className="rounded-3xl border border-hairline bg-elevated p-5 sm:p-7 shadow-apple dark:shadow-none space-y-4 transition-colors"
    >
      <h2 id="city-search-heading" className="sr-only">
        City Selection
      </h2>

      <form onSubmit={(event) => {
        if (loadingAqi) event.preventDefault();
        else onSubmit(event);
      }} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <CitySearchAutocomplete
          value={cityInput}
          onChange={onChangeCityInput}
          onSelect={(city, coordinates) => {
            if (!loadingAqi) onSelectCity(city, coordinates);
          }}
          busy={loadingAqi}
          searchErrorId={searchError ? 'city-search-error' : undefined}
        />
        <button
          type="submit"
          aria-disabled={loadingAqi}
          className="inline-flex items-center justify-center rounded-2xl city-search-submit px-6 py-3 text-sm font-semibold text-white shadow-xs transition active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue aria-disabled:opacity-50"
        >
          {loadingAqi ? 'Checking...' : 'Check Air Quality'}
        </button>
      </form>

      {searchError && (
        <p id="city-search-error" role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400 pl-1">
          {searchError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-hairline">
        <span className="text-xs font-semibold text-label-secondary">Quick select:</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quick select cities">
          {popularCities.map((c) => {
            const isSelected = matchesCity(activeCity, c.toLowerCase(), activeCoordinates);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={isSelected}
                aria-disabled={loadingAqi}
                onClick={() => { if (!loadingAqi) onSelectCity(c); }}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition active:scale-95 focus-visible:outline-2 focus-visible:outline-accent-blue aria-disabled:opacity-50 aria-disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-label-primary text-canvas shadow-xs'
                    : 'bg-nested text-label-primary hover:opacity-80 border border-hairline'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

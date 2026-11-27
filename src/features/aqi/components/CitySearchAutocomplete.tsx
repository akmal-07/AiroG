import React, { useState } from 'react';

import type { Coordinates, SuggestionItem } from '../../../../shared/suggestion';
import { useCitySuggestions } from '../hooks/useCitySuggestions';

export { shouldFetchSuggestions } from '../hooks/useCitySuggestions';

interface CitySearchAutocompleteProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSelect: (cityName: string, coordinates: Coordinates) => void;
  readonly busy?: boolean;
  readonly searchErrorId?: string;
  readonly placeholder?: string;
}

export const CitySearchAutocomplete: React.FC<CitySearchAutocompleteProps> = ({
  value,
  onChange,
  onSelect,
  busy = false,
  searchErrorId,
  placeholder = 'Enter any Indian city (e.g., Delhi, Mumbai, Tirupati)...',
}) => {
  const [typedValue, setTypedValue] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const { suggestions, isLoading, dismiss } = useCitySuggestions(!busy && value === typedValue ? value.trim() : '');
  const close = () => {
    dismiss();
    setTypedValue('');
    setActiveIndex(-1);
  };

  const handleSelect = (item: SuggestionItem) => {
    close();
    onSelect(item.label, { lat: item.lat, lon: item.lon });
  };

  return (
    <CitySearchCombobox value={value} placeholder={placeholder} searchErrorId={searchErrorId}
      suggestions={suggestions} activeIndex={activeIndex} isLoading={isLoading}
      onChange={(text) => {
        setTypedValue(text);
        setActiveIndex(-1);
        onChange(text);
      }}
      onSelect={handleSelect} onDismiss={close} onHighlight={setActiveIndex} />
  );
};

export function comboboxKeyAction(key: string, optionCount: number, activeIndex: number) {
  if (key === 'Tab' || key === 'Escape') return { kind: 'dismiss' } as const;
  if (key === 'Enter' && activeIndex >= 0 && activeIndex < optionCount) {
    return { kind: 'select', index: activeIndex } as const;
  }
  if (optionCount && key === 'ArrowDown') {
    return { kind: 'highlight', index: (activeIndex + 1) % optionCount } as const;
  }
  if (optionCount && key === 'ArrowUp') {
    return { kind: 'highlight', index: activeIndex <= 0 ? optionCount - 1 : activeIndex - 1 } as const;
  }
  return { kind: 'native' } as const;
}

interface ComboboxProps {
  readonly value: string;
  readonly placeholder?: string;
  readonly searchErrorId?: string;
  readonly suggestions: readonly SuggestionItem[];
  readonly activeIndex: number;
  readonly isLoading: boolean;
  readonly onChange: (value: string) => void;
  readonly onSelect: (option: SuggestionItem) => void;
  readonly onDismiss: () => void;
  readonly onHighlight: (index: number) => void;
}

export function CitySearchCombobox({
  value, placeholder, searchErrorId, suggestions, activeIndex, isLoading,
  onChange, onSelect, onDismiss, onHighlight,
}: ComboboxProps) {
  const isOpen = suggestions.length > 0;
  const optionId = (index: number) => 'city-option-' + index;

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    const action = comboboxKeyAction(event.key, suggestions.length, activeIndex);
    if (action.kind === 'dismiss') {
      if (event.key === 'Escape' && (isOpen || isLoading)) event.preventDefault();
      onDismiss();
    } else if (action.kind === 'highlight') {
      event.preventDefault();
      onHighlight(action.index);
    } else if (action.kind === 'native' && event.key === 'Enter') {
      onDismiss();
    } else if (action.kind === 'select') {
      const option = suggestions[action.index];
      if (option) {
        event.preventDefault();
        onSelect(option);
      }
    }
  }

  return (
    <div className="relative flex-1">
      <label htmlFor="city-input" className="sr-only">Enter city name</label>
      {/* Input with WAI-ARIA Combobox Semantics */}
      <div className="relative">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-label-secondary"
          aria-hidden="true"
        >
          {isLoading ? (
            <svg className="h-4 w-4 animate-spin text-accent-blue" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeLinecap="round" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          )}
        </div>

        <input
          id="city-input"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={isOpen ? 'city-suggestions-listbox' : undefined}
          aria-activedescendant={suggestions[activeIndex] ? optionId(activeIndex) : undefined}
          aria-invalid={searchErrorId ? true : undefined}
          aria-describedby={searchErrorId}
          maxLength={60}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onDismiss}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-2xl border border-hairline bg-nested py-3 pl-11 pr-4 text-sm font-medium text-label-primary placeholder:text-label-secondary transition focus:border-accent-blue focus:bg-elevated"
        />
      </div>

      {/* Floating Apple-Style Suggestions Dropdown */}
      {isOpen && suggestions.length > 0 && (
        <ul
          id="city-suggestions-listbox"
          role="listbox"
          aria-label="City suggestions"
          className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-hairline bg-elevated backdrop-blur-md p-1.5 shadow-apple dark:shadow-none overflow-hidden transition-all duration-150"
        >
          {suggestions.map((item, index) => {
            const isSelected = index === activeIndex;
            const subtitle = item.state || item.country || '';

            return (
              <li
                key={`${item.name}-${index}`}
                id={optionId(index)}
                role="option"
                aria-selected={isSelected}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onSelect(item)}
                onMouseEnter={() => onHighlight(index)}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer select-none ${
                  isSelected ? 'bg-nested text-label-primary ring-2 ring-inset ring-accent-blue' : 'text-label-primary hover:bg-nested/70'
                }`}
              >
                <div className="flex flex-col truncate pr-2">
                  <span className="text-sm font-semibold tracking-tight text-label-primary truncate">{item.name}</span>
                  {subtitle && <span className="text-xs text-label-secondary truncate">{item.label}</span>}
                </div>
                {item.country === 'IN' && (
                  <span className="shrink-0 text-[10px] font-semibold text-label-secondary bg-nested px-1.5 py-0.5 rounded border border-hairline">IN</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

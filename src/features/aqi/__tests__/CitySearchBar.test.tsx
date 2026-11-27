import { findControl } from '@/components/__tests__/findControl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CitySearchBar } from '../components/CitySearchBar';
import { CitySearchCombobox, comboboxKeyAction } from '../components/CitySearchAutocomplete';
import { scheduleCitySuggestions } from '../hooks/useCitySuggestions';

const options = [
  { name: 'Delhi', label: 'Delhi, India', country: 'IN', lat: 28.6, lon: 77.2 },
  { name: 'Pune', label: 'Pune, Maharashtra', country: 'IN', lat: 18.5, lon: 73.8 },
];

describe('city search', () => {
  it('links the active descendant to an actual selected option only while open', () => {
    const render = (suggestions: typeof options, activeIndex: number) =>
      renderToStaticMarkup(<CitySearchCombobox value="De" suggestions={suggestions} activeIndex={activeIndex}
        isLoading={false} onChange={vi.fn()} onSelect={vi.fn()} onDismiss={vi.fn()} onHighlight={vi.fn()} />);
    expect(render(options, 1)).toContain('aria-controls="city-suggestions-listbox"');
    expect(render(options, 1)).toContain('id="city-suggestions-listbox" role="listbox"');
    expect(render(options, 1)).toContain('aria-activedescendant="city-option-1"');
    expect(render(options, 1)).toContain('id="city-option-1" role="option" aria-selected="true"');
    expect(render([], 1)).not.toMatch(/aria-controls|aria-activedescendant|role="listbox"/);
  });

  it('wraps arrow navigation and leaves unselected Enter to native form submission', () => {
    expect(comboboxKeyAction('ArrowDown', 2, -1)).toEqual({ kind: 'highlight', index: 0 });
    expect(comboboxKeyAction('ArrowDown', 2, 1)).toEqual({ kind: 'highlight', index: 0 });
    expect(comboboxKeyAction('ArrowUp', 2, 0)).toEqual({ kind: 'highlight', index: 1 });
    expect(comboboxKeyAction('Enter', 2, -1)).toEqual({ kind: 'native' });
    expect(comboboxKeyAction('Enter', 2, 1)).toEqual({ kind: 'select', index: 1 });
  });

  it.each(['Escape', 'Tab', 'Enter', 'blur'])('dismisses and ignores suggestions that settle after %s', async (event) => {
    vi.useFakeTimers();
    try {
      let signal: AbortSignal | null | undefined;
      let resolve!: (response: Response) => void;
      vi.stubGlobal('fetch', vi.fn((_url, init: RequestInit) => {
        signal = init.signal;
        return new Promise<Response>((done) => { resolve = done; });
      }));
      const publish = vi.fn();
      const dismiss = scheduleCitySuggestions('De', publish);
      const combobox = CitySearchCombobox({
        value: 'De', suggestions: [], activeIndex: -1, isLoading: true,
        onChange: vi.fn(), onSelect: vi.fn(), onDismiss: dismiss, onHighlight: vi.fn(),
      });
      const input = findControl(combobox, ({ id }) => id === 'city-input');
      expect(input?.onBlur).toBeTypeOf('function');
      expect(input?.onKeyDown).toBeTypeOf('function');
      await vi.advanceTimersByTimeAsync(250);
      const preventDefault = vi.fn();
      if (event === 'blur') input?.onBlur?.();
      else input?.onKeyDown?.({ key: event, nativeEvent: { isComposing: false }, preventDefault });
      if (event === 'Enter') expect(preventDefault).not.toHaveBeenCalled();
      expect(signal?.aborted).toBe(true);
      resolve(Response.json({ suggestions: options }));
      await vi.advanceTimersByTimeAsync(0);
      expect(publish.mock.calls).toEqual([[[], true]]);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('associates a blank-input error and keeps busy quick-city controls focusable', () => {
    const markup = renderToStaticMarkup(<CitySearchBar cityInput="" activeCity="Delhi" loadingAqi
      popularCities={['Delhi', 'Pune']} searchError="Please enter a city."
      onChangeCityInput={vi.fn()} onSelectCity={vi.fn()} onSubmit={vi.fn()} />);
    expect(markup).toContain('aria-invalid="true" aria-describedby="city-search-error"');
    expect(markup).toContain('id="city-search-error" role="alert"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('aria-pressed="true" aria-disabled="true"');
    expect(markup).toContain('aria-pressed="false" aria-disabled="true"');
    expect(markup).not.toMatch(/\sdisabled(?:=|\s|>)/);
  });

  it('keeps a quick city pressed when autocomplete returns a qualified label', () => {
    const html = renderToStaticMarkup(<CitySearchBar cityInput="Mumbai, Maharashtra" activeCity="Mumbai, Maharashtra"
      loadingAqi={false} popularCities={['Delhi', 'Mumbai']}
      onChangeCityInput={vi.fn()} onSelectCity={vi.fn()} onSubmit={vi.fn()} />);
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>Mumbai<\/button>/);
  });


  it('keeps the Delhi quick city unpressed for a same-name location outside India', () => {
    const html = renderToStaticMarkup(<CitySearchBar cityInput="Delhi" activeCity="Delhi"
      activeCoordinates={{ lat: 42, lon: -74 }} loadingAqi={false} popularCities={['Delhi']}
      onChangeCityInput={vi.fn()} onSelectCity={vi.fn()} onSubmit={vi.fn()} />);
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*>Delhi<\/button>/);
  });

});

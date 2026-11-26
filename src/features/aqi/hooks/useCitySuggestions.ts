import { useCallback, useEffect, useRef, useState } from 'react';
import type { SuggestionItem } from '../../../../shared/suggestion';

const SUGGESTION_DEBOUNCE_MS = 250;
const EMPTY: readonly SuggestionItem[] = [];

function isSuggestion(item: unknown): item is SuggestionItem {
  if (typeof item !== 'object' || item === null) return false;
  const { name, label, state, country, lat, lon } = item as Partial<SuggestionItem>;
  return typeof name === 'string' && typeof label === 'string' && typeof country === 'string'
    && (state === undefined || typeof state === 'string')
    && typeof lat === 'number' && Number.isFinite(lat) && Math.abs(lat) <= 90
    && typeof lon === 'number' && Number.isFinite(lon) && Math.abs(lon) <= 180;
}

export function shouldFetchSuggestions(isUserTyping: boolean, query: string): boolean {
  return isUserTyping && query.trim().length >= 2;
}

export function scheduleCitySuggestions(query: string, publish: (items: readonly SuggestionItem[], loading: boolean) => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const timer = setTimeout(async () => {
    publish(EMPTY, true);
    let items = EMPTY;
    try {
      const response = await fetch('/api/suggest?q=' + encodeURIComponent(query), { signal });
      if (response.ok) {
        const data: { suggestions?: unknown } | null = await response.json();
        if (Array.isArray(data?.suggestions)) items = data.suggestions.filter(isSuggestion);
      }
    } catch {
      // Free-text search stays available when suggestions fail.
    }
    if (!signal.aborted) publish(items, false);
  }, SUGGESTION_DEBOUNCE_MS);
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}

export function useCitySuggestions(query: string) {
  const [result, setResult] = useState({ query: '', items: EMPTY, loading: false });
  const cancel = useRef<(() => void) | undefined>();
  const dismiss = useCallback(() => {
    cancel.current?.();
    setResult({ query: '', items: EMPTY, loading: false });
  }, []);

  useEffect(() => {
    if (!shouldFetchSuggestions(true, query)) return;
    const stop = scheduleCitySuggestions(query, (items, loading) => setResult({ query, items, loading }));
    cancel.current = stop;
    return () => {
      stop();
      cancel.current = undefined;
    };
  }, [query]);

  return {
    suggestions: result.query === query ? result.items : EMPTY,
    isLoading: result.query === query && result.loading,
    dismiss,
  };
}

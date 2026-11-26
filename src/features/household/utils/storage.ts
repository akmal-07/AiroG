import type { Household, StorageStateV1 } from '@/types';

export const MIN_HOUSEHOLD_COUNT = 0;
export const MAX_HOUSEHOLD_COUNT = 20;

export const STORAGE_KEY = 'airog_v1';

export const DEFAULT_HOUSEHOLD: Household = {
  adults: 2,
  children: 1,
  elders: 0,
  hasAsthma: false,
  hasPurifier: false,
};

/**
 * Sanitizes and validates unknown object data into a strictly typed Household object.
 */
function sanitizeHousehold(raw: unknown): Household {
  if (typeof raw !== 'object' || raw === null) {
    return DEFAULT_HOUSEHOLD;
  }

  const obj = raw as Record<string, unknown>;

  const count = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) && value >= MIN_HOUSEHOLD_COUNT
      ? Math.min(MAX_HOUSEHOLD_COUNT, Math.floor(value))
      : fallback;
  const hasAsthma = typeof obj.hasAsthma === 'boolean' ? obj.hasAsthma : DEFAULT_HOUSEHOLD.hasAsthma;
  const hasPurifier = typeof obj.hasPurifier === 'boolean' ? obj.hasPurifier : DEFAULT_HOUSEHOLD.hasPurifier;

  return {
    adults: count(obj.adults, DEFAULT_HOUSEHOLD.adults),
    children: count(obj.children, DEFAULT_HOUSEHOLD.children),
    elders: count(obj.elders, DEFAULT_HOUSEHOLD.elders),
    hasAsthma,
    hasPurifier,
  };
}

/**
 * Loads the stored household profile from localStorage key `airog_v1`.
 * Returns DEFAULT_HOUSEHOLD if missing or invalid.
 */
export function loadHousehold(): Household {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_HOUSEHOLD;
    }

    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_HOUSEHOLD;
    }

    const state = parsed as Record<string, unknown>;
    // Version 1 check
    if (state.version === 1 && state.household) {
      return sanitizeHousehold(state.household);
    }

    // Direct fallback if household fields were saved at root
    return sanitizeHousehold(parsed);
  } catch {
    return DEFAULT_HOUSEHOLD;
  }
}

/**
 * Saves the household profile to localStorage under key `airog_v1` using version 1 schema.
 */
export function saveHousehold(household: Household): void {
  try {
    const state: StorageStateV1 = {
      version: 1,
      household: sanitizeHousehold(household),
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Fail gracefully without crashing
  }
}

import { afterEach, expect, it, vi } from 'vitest';
import { useTheme } from './useTheme';

const hooks = vi.hoisted(() => ({
  effect: vi.fn<(setup: () => (() => void) | undefined) => void>(),
  setState: vi.fn(),
}));

vi.mock('react', () => ({
  useState: (initialize: () => unknown) => [initialize(), hooks.setState],
  useCallback: (callback: unknown) => callback,
  useEffect: hooks.effect,
}));

function setup(saved: string | null) {
  const storage = { getItem: vi.fn(() => saved), setItem: vi.fn() };
  const root = { classList: { add: vi.fn(), remove: vi.fn() } };
  const media = {
    matches: false,
    addEventListener: vi.fn<(_event: string, listener: () => void) => void>(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', { matchMedia: vi.fn(() => media) });
  vi.stubGlobal('document', { documentElement: root });
  return { storage, root, media };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('restores the saved theme and persists a user selection', () => {
  const { storage, root } = setup('dark');
  const { theme, setTheme } = useTheme();
  expect(theme).toBe('dark');
  hooks.effect.mock.lastCall?.[0]();
  expect(root.classList.add).toHaveBeenCalledWith('dark');
  setTheme('light');
  expect(hooks.setState).toHaveBeenCalledWith('light');
  expect(storage.setItem).toHaveBeenCalledWith('airog_theme', 'light');
  expect(root.classList.remove).toHaveBeenCalledWith('dark');
});

it('tracks OS changes in auto mode and removes the exact registered listener', () => {
  const { media, root } = setup('invalid');
  expect(useTheme().theme).toBe('auto');
  const dispose = hooks.effect.mock.lastCall?.[0]();
  const listener = media.addEventListener.mock.lastCall?.[1];
  expect(listener).toBeTypeOf('function');
  expect(root.classList.remove).toHaveBeenCalledWith('dark');
  media.matches = true;
  listener?.();
  expect(root.classList.add).toHaveBeenCalledWith('dark');
  dispose?.();
  expect(media.removeEventListener).toHaveBeenCalledWith('change', listener);
});

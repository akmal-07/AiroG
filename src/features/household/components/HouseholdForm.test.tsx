import { expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { findControl } from '@/components/__tests__/findControl';
import { DEFAULT_HOUSEHOLD } from '../utils/storage';
import { HouseholdFormComponent } from './HouseholdForm';

it('disables only the stepper direction at each limit and sends the new count', () => {
  const household = { ...DEFAULT_HOUSEHOLD, adults: 0, children: 20 };
  const onHouseholdChange = vi.fn();
  const form = HouseholdFormComponent({ household, onHouseholdChange });
  const control = (label: string) => findControl(form, (props) => props['aria-label'] === label, true);
  expect(control('Decrease adult count')?.disabled).toBe(true);
  expect(control('Increase children count')?.disabled).toBe(true);
  expect(control('Increase adult count')?.disabled).toBe(false);
  control('Increase adult count')?.onClick?.();
  control('Decrease children count')?.onClick?.();
  expect(onHouseholdChange.mock.calls).toEqual([[{ ...household, adults: 1 }], [{ ...household, children: 19 }]]);
});

it('exposes switch state and updates only the selected household flag', () => {
  const household = { ...DEFAULT_HOUSEHOLD, hasAsthma: true };
  const onHouseholdChange = vi.fn();
  const form = HouseholdFormComponent({ household, onHouseholdChange });
  const html = renderToStaticMarkup(form);
  expect(html).toContain('role="switch" aria-checked="true" aria-labelledby="hasAsthma-label"');
  expect(html).toContain('role="switch" aria-checked="false" aria-labelledby="hasPurifier-label"');
  findControl(form, (props) => props['aria-labelledby'] === 'hasAsthma-label')?.onClick?.();
  findControl(form, (props) => props['aria-labelledby'] === 'hasPurifier-label')?.onClick?.();
  expect(onHouseholdChange.mock.calls).toEqual([
    [{ ...household, hasAsthma: false }],
    [{ ...household, hasPurifier: true }],
  ]);
});

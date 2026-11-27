import React from 'react';
import type { Household } from '@/types';
import { MIN_HOUSEHOLD_COUNT, MAX_HOUSEHOLD_COUNT } from '../utils/storage';

interface HouseholdFormProps {
  readonly household: Household;
  readonly onHouseholdChange: (household: Household) => void;
}

const COUNTS = [
  { field: 'adults', label: 'Adults', singular: 'adult', description: 'Ages 18–60' },
  { field: 'children', label: 'Children', singular: 'children', description: 'Under 18 years' },
  { field: 'elders', label: 'Elders', singular: 'elders', description: 'Ages 60+' },
] as const;

const SWITCHES = [
  { field: 'hasAsthma', label: 'Asthma / Sensitive Airways', description: 'Household member with asthma, COPD, or respiratory sensitivity.' },
  { field: 'hasPurifier', label: 'HEPA Air Purifier Available', description: 'Working indoor mechanical filtration in home.' },
] as const;

const stepButton = 'flex h-8 w-8 items-center justify-center rounded-full bg-elevated text-label-primary border border-hairline shadow-xs hover:bg-nested transition active:scale-95 focus-visible:outline-2 focus-visible:outline-accent-blue disabled:opacity-30';

function CountStepper({ config, value, onChange }: {
  config: typeof COUNTS[number];
  value: number;
  onChange: (value: number) => void;
}) {
  const { label, singular, description } = config;
  return (
    <div className="flex items-center justify-between rounded-2xl border border-hairline bg-nested p-4">
      <div>
        <span className="text-sm font-semibold tracking-tight text-label-primary">{label}</span>
        <p className="text-xs text-label-secondary">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onChange(value - 1)} disabled={value <= MIN_HOUSEHOLD_COUNT}
          aria-label={'Decrease ' + singular + ' count'} className={stepButton}>
          <span aria-hidden="true">−</span>
        </button>
        <span role="status" className="w-7 text-center text-base font-bold tabular-nums text-label-primary">
          <span className="sr-only">{label}: </span>{value}
        </span>
        <button type="button" onClick={() => onChange(value + 1)} disabled={value >= MAX_HOUSEHOLD_COUNT}
          aria-label={'Increase ' + singular + ' count'} className={stepButton}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}

export const HouseholdFormComponent: React.FC<HouseholdFormProps> = ({ household, onHouseholdChange }) => (
  <section aria-labelledby="household-form-heading"
    className="rounded-3xl border border-hairline bg-elevated p-6 sm:p-8 shadow-apple dark:shadow-none space-y-6 transition-colors">
    <div className="flex flex-col gap-1 border-b border-hairline pb-4">
      <h2 id="household-form-heading" className="text-lg font-bold tracking-tight text-label-primary">Household Profile</h2>
      <p className="text-xs sm:text-sm text-label-secondary">
        Personalize exposure recommendations and indoor protective measures for your family.
      </p>
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {COUNTS.map((config) => (
        <CountStepper key={config.field} config={config} value={household[config.field]}
          onChange={(value) => onHouseholdChange({ ...household, [config.field]: value })} />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-hairline">
      {SWITCHES.map(({ field, label, description }) => (
        <button key={field} type="button" role="switch" aria-checked={household[field]}
          aria-labelledby={field + '-label'} aria-describedby={field + '-description'}
          onClick={() => onHouseholdChange({ ...household, [field]: !household[field] })}
          className="flex cursor-pointer items-center justify-between rounded-2xl border border-hairline bg-nested p-4 text-left transition-all hover:bg-nested/80">
          <span className="pr-4">
            <span id={field + '-label'} className="text-sm font-semibold tracking-tight text-label-primary">{label}</span>
            <span id={field + '-description'} className="block text-xs text-label-secondary mt-0.5">{description}</span>
          </span>
          <span aria-hidden="true"
            className={'relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors ' +
              (household[field] ? 'bg-accent-blue' : 'bg-[#E5E5EA] dark:bg-[#39393D]')}>
            <span className={'inline-block h-6 w-6 transform rounded-full bg-white dark:bg-[#F5F5F7] shadow-sm transition ' +
              (household[field] ? 'translate-x-5' : 'translate-x-0')} />
          </span>
        </button>
      ))}
    </div>
  </section>
);

export const HouseholdForm = React.memo(HouseholdFormComponent);

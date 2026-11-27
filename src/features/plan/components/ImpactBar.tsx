import React from 'react';
import type { AqiFetchResult, DayImpactSummary, PlanItem } from '@/types';
import { forecastAvailability } from '../../../../shared/forecastAvailability.js';
import { formatForecastTime } from '@/features/aqi/utils/forecastWindow';
import { AqiBadge } from '@/features/aqi';

export interface ImpactBarProps {
  readonly summary: DayImpactSummary;
  readonly aqiResult: AqiFetchResult;
  readonly canShare: boolean;
  readonly items?: readonly PlanItem[];
}

export const ImpactBar: React.FC<ImpactBarProps> = ({ summary, aqiResult, canShare, items = [] }) => {
  const { reading: { city, aqi, category, updatedAt }, bestWindow, isDemo } = aqiResult;
  const forecast = forecastAvailability(bestWindow.windowText, bestWindow.peakHour);
  const windowLabel = forecast.window ? bestWindow.windowText + ' IST (~' + bestWindow.averageAqi + ' AQI)' : 'Unavailable';
  const peakLabel = forecast.peak ? bestWindow.peakHour + ' IST (~' + bestWindow.peakAqi + ' AQI)' : 'Unavailable';
  const riskColorMap = {
    Minimal: {
      badge: 'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700/50',
      bar: 'bg-emerald-500',
    },
    Moderate: {
      badge: 'bg-lime-50 text-lime-950 border-lime-300 dark:bg-lime-950/40 dark:text-lime-300 dark:border-lime-700/50',
      bar: 'bg-lime-500',
    },
    Elevated: {
      badge: 'bg-amber-50 text-amber-950 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-700/50',
      bar: 'bg-amber-500',
    },
    High: {
      badge: 'bg-orange-50 text-orange-950 border-orange-300 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-700/50',
      bar: 'bg-orange-500',
    },
    Severe: {
      badge: 'bg-rose-50 text-rose-950 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-700/50',
      bar: 'bg-rose-600',
    },
  }[summary.riskCategory];

  const source = isDemo ? 'Demo sample · ' + updatedAt : 'Live · OpenWeatherMap';
  const observed = !isDemo && updatedAt ? ' | Observed ' + formatForecastTime(Date.parse(updatedAt)) + ' IST' : '';
  const shareMessage = [
    '*AiroG Air Quality Report — ' + city + '*',
    '*Source:* ' + source + observed,
    '*PM-based AQI estimate (CPCB scale):* ' + Math.round(aqi) + ' (' + category + ')',
    '*Best Outdoor Window:* ' + windowLabel,
    '*Peak Smog:* ' + peakLabel,
    '*Estimated Exposure Score if the plan is followed:* ' + summary.exposureScore + '/100 (' + summary.riskCategory + ' risk)',
    '*Key Protective Actions:*',
    ...items.slice(0, 3).map((item, index) => (index + 1) + '. ' + item.title),
    'General guidance, not medical advice.',
    'Open AiroG: https://airog.vercel.app',
  ].join('\n');

  const whatsappUrl = 'https://wa.me/?text=' + encodeURIComponent(shareMessage);

  return (
    <section
      aria-labelledby="day-summary-heading"
      className="rounded-3xl border border-hairline bg-elevated p-6 sm:p-8 shadow-apple dark:shadow-none space-y-6 transition-colors"
    >
      <div className="flex flex-col gap-4 border-b border-hairline pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-label-primary text-canvas shadow-xs" aria-hidden="true">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </span>
            <h3 id="day-summary-heading" className="text-xs font-bold uppercase tracking-wider text-label-secondary">
              Household Exposure & Outlook
            </h3>
          </div>

          <div className="flex items-center gap-3">
            {/* Sleek neutral WhatsApp Share Button */}
            {canShare && <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share daily air quality report with family on WhatsApp"
              className="inline-flex items-center gap-2 rounded-full bg-nested hover:bg-nested/80 text-label-primary border border-hairline px-3.5 py-1.5 text-xs font-semibold shadow-xs transition active:scale-95 focus-visible:outline-2 focus-visible:outline-accent-blue"
            >
              <svg className="h-3.5 w-3.5 fill-current text-label-primary" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              <span>Share Plan</span>
            </a>}

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-label-secondary">Scale:</span>
              <AqiBadge aqi={aqi} bandKey={category} size="sm" />
            </div>
          </div>
        </div>

        {/* One-sentence day summary headline derived strictly from band + household */}
        <p className="text-base sm:text-lg font-semibold tracking-tight text-label-primary leading-snug">
          {summary.headline}
        </p>
      </div>

      {/* Exposure Score Section with generous p-5 padding */}
      <div className="rounded-2xl border border-hairline bg-nested p-5 sm:p-6 transition-all space-y-4">
        <div className="flex items-center justify-between text-xs text-label-secondary">
          <span className="font-semibold text-label-primary">Daily Exposure Score</span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${riskColorMap.badge}`}
            aria-label={`Risk category: ${summary.riskCategory}`}
          >
            {summary.riskCategory}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight text-label-primary">
            {summary.exposureScore}
          </span>
          <span className="text-sm font-medium text-label-secondary">/ 100</span>
        </div>

        {/* Accessible progress gauge bar */}
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-[#E5E5EA] dark:bg-[#39393D]"
          role="progressbar"
          aria-valuenow={summary.exposureScore}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Daily exposure score ${summary.exposureScore} out of 100 (${summary.riskCategory} risk)`}
        >
          <div
            className={`h-full transition-all duration-300 ${riskColorMap.bar}`}
            style={{ width: `${summary.exposureScore}%` }}
          />
        </div>
        <p className="text-xs text-label-secondary leading-relaxed">
          Estimated exposure if the plan is followed. Includes ambient AQI and household vulnerabilities.
        </p>

        {/* De-duplicated compact inline summary chips for Best Window and Peak Smog */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-hairline">
          <div className="flex items-center justify-between rounded-xl border border-hairline bg-elevated px-4 py-2.5 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-label-primary">Best Window</span>
            </div>
            <span className="text-xs font-semibold tabular-nums text-label-primary">
              {windowLabel}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-hairline bg-elevated px-4 py-2.5 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-rose-600 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-label-primary">Peak Smog</span>
            </div>
            <span className="text-xs font-semibold tabular-nums text-label-primary">
              {peakLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Uniform Clean Bottom Disclaimer Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 border-t border-hairline pt-4 text-xs text-label-secondary">
        <span className="font-medium text-label-primary">General guidance, not medical advice.</span>
        <span>{summary.methodLine}</span>
      </div>
    </section>
  );
};

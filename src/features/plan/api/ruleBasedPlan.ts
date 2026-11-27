import { forecastAvailability } from '../../../../shared/forecastAvailability.js';
import type { DayPlan, PlanItem, PlanRequestBody } from '@/types';

/**
 * Deterministically generates a sensible, rule-based day plan tailored to:
 * - CPCB AQI band
 * - Household demographics (kids, elders, asthma, air purifier)
 * - Best outdoor window and peak smog hour
 *
 * Labeled "standard plan" (not AI-generated). Zero AI hallucination.
 */
export function generateRuleBasedPlan(req: PlanRequestBody): DayPlan {
  const { city, aqi, category, bestWindow, peak, household } = req;
  const items: PlanItem[] = [];
  const forecast = forecastAvailability(bestWindow.windowText, peak.hour);

  const isSevereOrVeryPoor = category === 'Very Poor' || category === 'Severe';
  const isPoorOrWorse = isSevereOrVeryPoor || category === 'Poor';

  // 1. ROUTINES
  // Rule A: Outdoor Window Scheduling
  items.push({
    id: 'rb-routine-outdoor',
    title: forecast.window ? 'Align Outdoor Activity to Best Window' : 'Limit Outdoor Errands',
    detail: forecast.window
      ? 'Schedule essential errands during ' + bestWindow.windowText + ' IST, when AQI dips to around ' + bestWindow.averageAqi + '.'
      : 'Keep essential outdoor trips brief and check local conditions before leaving.',
    impact: 'Avoids heavy ambient particulate inhalation by shifting exertion to the day’s lowest pollution dip.',
    category: 'routine',
  });

  // Rule B: Window Ventilation Timing
  if (isPoorOrWorse) {
    items.push({
      id: 'rb-routine-windows',
      title: 'Keep Windows Sealed During Peak Smog',
      detail: forecast.peak
        ? 'Keep external doors and windows closed around the forecast peak at ' + peak.hour + ' IST.'
        : 'Keep external doors and windows closed while outdoor air quality is poor.',
      impact: 'Prevents toxic outdoor particulate plumes from penetrating and lingering in living quarters.',
      category: 'routine',
    });
  } else {
    items.push({
      id: 'rb-routine-windows-mod',
      title: 'Ventilate When Outdoor Air Is Cleaner',
      detail: forecast.window
        ? 'Open windows briefly during ' + bestWindow.windowText + ' IST to refresh indoor air.'
        : 'Check local air quality and open windows briefly when outdoor air is cleaner.',
      impact: 'Allows stale indoor air to flush out without introducing heavy roadway particulate matter.',
      category: 'routine',
    });
  }

  // Rule C: Vulnerable Members (Children & Elders)
  if (household.children > 0 || household.elders > 0) {
    const members = [
      ...(household.children > 0 ? ['children'] : []),
      ...(household.elders > 0 ? ['elders'] : []),
    ].join(' and ');
    items.push({
      id: 'rb-routine-vulnerable',
      title: 'Protect ' + members + ' indoors',
      detail: 'Keep ' + members + ' indoors when outdoor pollution is high.'
        + (household.children > 0 ? ' Move playtime indoors during these periods.' : ''),
      impact: 'Limits particle exposure for vulnerable family members.',
      category: 'routine',
    });
  }

  // 2. INDOOR HACKS
  // Rule D: Air Purifier vs Clean Room
  if (household.hasPurifier) {
    items.push({
      id: 'rb-indoor-purifier',
      title: 'Run HEPA Purifier on Continuous Auto/High',
      detail: `Place the purifier centrally in the family room during the day and move it to bedrooms overnight with doors and windows closed.`,
      impact: 'Continuously scrubs airborne microscopic particles, maintaining safe indoor air quality throughout the night.',
      category: 'indoor',
    });
  } else {
    items.push({
      id: 'rb-indoor-barrier',
      title: 'Create a Clean Isolation Rest Zone',
      detail: `Designate the least drafty bedroom as a family safe room; seal window gaps with damp towels or masking tape to minimize drafts.`,
      impact: 'Creates a low-infiltration resting sanctuary that reduces baseline particulate exposure during sleep.',
      category: 'indoor',
    });
  }

  // Rule E: Asthma Management
  if (household.hasAsthma) {
    items.push({
      id: 'rb-indoor-asthma',
      title: 'Prepare Rescue Medication and Masking',
      detail: `Keep prescribed rescue inhalers readily accessible at room temperature and wear a snug-fitting N95 mask if stepping out or opening external doors.`,
      impact: 'Prevents sudden bronchial spasms caused by cold, particulate-laden winter smog.',
      category: 'indoor',
    });
  } else {
    // Rule F: Wet Mopping (dust suppression)
    items.push({
      id: 'rb-indoor-mopping',
      title: 'Switch from Dry Sweeping to Wet Mopping',
      detail: `Clean tiled and hardwood floors using a damp microfiber mop instead of a traditional broom to avoid stirring settled dust back into breathing zones.`,
      impact: 'Prevents settled fine particles from being resuspended into the indoor air volume.',
      category: 'indoor',
    });
  }

  // 3. GREENER ALTERNATIVES
  // Rule G: Transport mode shift
  items.push({
    id: 'rb-green-transit',
    title: 'Choose Enclosed Metro or Shared Transit',
    detail: `Avoid open two-wheelers and auto-rickshaws along congested corridors; take the metro, an electric bus, or carpool with windows rolled up.`,
    impact: 'Protects commuters from direct vehicle exhaust plumes and cuts overall vehicular emissions.',
    category: 'low_emission',
  });

  // Rule H: Zero Domestic Burning
  items.push({
    id: 'rb-green-burning',
    title: 'Eliminate Indoor Smoke and Backyard Burning',
    detail: `Avoid burning garden leaves or waste, and refrain from lighting mosquito coils, agarbatti, or open flame room heaters today.`,
    impact: 'Prevents dangerous spikes of indoor carbon monoxide, volatile organics, and fine particulates.',
    category: 'low_emission',
  });

  const finalItems = items.slice(0, 8);

  return {
    date: new Date().toISOString().split('T')[0] ?? 'Today',
    city,
    aqi,
    items: finalItems,
    planType: 'standard plan',
    isFallback: true,
  };
}

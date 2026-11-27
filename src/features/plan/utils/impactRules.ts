import type { CpcbBandKey, Household, ItemImpact, PlanItem } from '@/types';

interface Rule {
  readonly match: RegExp;
  readonly trace: string;
  readonly line: string;
  readonly highSmogLine?: string;
  readonly level?: ItemImpact['level'];
  readonly kind?: 'purifier' | 'genericVentilation';
}

const rules: readonly Rule[] = [
  {
    match: /\b(?:exhaust\s+fans?|range\s+hoods?|extractor\s+fans?|kitchen\s+chimneys?)\b/,
    trace: 'Cooking particle capture with local exhaust',
    line: 'A fan or hood that vents outdoors removes cooking particles near the stove.',
    level: 'Medium',
  },
  {
    match: /\b(?:kitchen|cook(?:ing)?)\b.{0,25}\bventilat\w*|\bventilat\w*\s+(?:the\s+)?kitchen\b/,
    trace: 'Kitchen ventilation to disperse cooking emissions',
    line: 'Ventilating the kitchen during cooking helps clear particles before they spread indoors.',
    level: 'Medium',
  },
  {
    match: /\b(?:window\s+(?:opening|schedule|timing)|open(?:ing)?\s+(?:the\s+)?windows?|ventilat\w*\b.{0,30}\b(?:window|cleanest|timing))\b/,
    trace: 'Timed window opening around outdoor AQI',
    line: 'Open windows briefly when outdoor AQI is lowest to limit incoming particles.',
    highSmogLine: 'Keep windows closed through smog peaks and open them briefly during the lowest-AQI period.',
  },
  {
    match: /\b(?:draft\s*(?:guards?|stoppers?|seals?)|weatherstrip\w*|door\s+(?:gaps?|drafts?)|(?:towels?|drafts?)\s+under\s+(?:the\s+)?door)\b/,
    trace: 'Threshold draft sealing and infiltration barrier',
    line: 'Sealing gaps under exterior doors limits street dust entering at floor level.',
    level: 'Medium',
  },
  {
    match: /\b(?:seal\w*|shut|clos(?:e|ed|ing))\b.{0,25}\bwindows?\b|\bwindows?\b.{0,20}\b(?:seal\w*|shut|closed)\b/,
    trace: 'Physical boundary window sealing',
    line: 'Keeping windows sealed limits outdoor particles drifting indoors.',
    highSmogLine: 'Keeping windows sealed through smog peaks limits the entry of concentrated outdoor particles.',
  },
  {
    match: /\b(?:clean\s*room|sanctuary|isolated\s*room|isolation\s*rest\s*zone)\b/,
    trace: 'Passive infiltration barrier without mechanical purifier',
    line: 'A room with fewer drafts limits outdoor particles entering your resting area.',
    level: 'Medium',
  },
  {
    match: /\b(?:asthma|inhalers?|spacers?|bronchodilators?|rescue\s+(?:dose|medication))\b/,
    trace: 'Bronchial stabilization and acute airway symptom management',
    line: 'Keeping a prescribed rescue inhaler accessible makes it easier to follow your asthma action plan.',
    level: 'High',
  },
  {
    match: /\b(?:spare\s+(?:n95\s+)?masks?|(?:carry|pack)\s+(?:an?\s+)?(?:n95|kn95|ffp2|respirators?|masks?))\b/,
    trace: 'Backup respiratory protection',
    line: 'A spare respirator is available if the one you are wearing becomes damp or damaged.',
    level: 'High',
  },
  {
    match: /\b(?:n95|kn95|ffp2|respirators?|masks?|masking)\b/,
    trace: 'Personal respiratory barrier protection against fine particulates',
    line: 'A well-fitting N95 respirator filters fine airborne particles during outdoor activity.',
    level: 'High',
  },
  {
    match: /\b(?:indoor\s+plants?|houseplants?|hydrat\w*|herbal\s+tea|warm\s+water)\b/,
    trace: 'Supportive wellness measure without direct particulate mitigation',
    line: 'Comfort, not exposure.',
    level: 'Comfort',
  },
  {
    match: /\b(?:purifiers?|hepa|air\s*cleaners?)\b/,
    kind: 'purifier',
    trace: 'Mechanical HEPA indoor particulate filtration',
    line: 'Mechanical filtration captures circulating fine particles indoors.',
    highSmogLine: 'Continuous mechanical HEPA filtration captures circulating particles during smog peaks.',
  },
  {
    match: /\b(?:mop|mops|mopping|wash\s+(?:the\s+)?floors?|wet\s+cleaning)\b/,
    trace: 'Surface dust suppression without mechanical resuspension',
    line: 'Wet mopping traps settled dust on hard floors.',
    level: 'Medium',
  },
  {
    match: /\b(?:damp\s+wip\w*|wip(?:e|ing)\b.{0,25}\b(?:sills?|surfaces?|cloth)|microfiber)\b/,
    trace: 'Surface particulate removal with damp cloth',
    line: 'A damp cloth lifts particles from sills and other surfaces.',
    level: 'Medium',
  },
  {
    match: /\b(?:sweep(?:ing)?|brooms?|dry\s+dusting)\b/,
    trace: 'Avoidance of dry particulate resuspension',
    line: 'Avoiding dry sweeping keeps settled particles from returning to the air.',
    level: 'Medium',
  },
  {
    match: /\b(?:incense|agarbatti|dhoop)\b/,
    trace: 'Elimination of smoldering indoor aromatic combustion',
    line: 'Skipping incense and agarbatti removes a source of smoke indoors.',
    level: 'High',
  },
  {
    match: /\bmosquito\s+coils?\b/,
    trace: 'Elimination of smoldering insecticidal particulate emissions',
    line: 'Avoiding smoldering mosquito coils cuts smoke in sleeping rooms.',
    level: 'High',
  },
  {
    match: /\b(?:burn(?:ing)?\s+(?:leaves|waste|trash|biomass|garbage)|(?:open|backyard|waste|biomass)\s+burning)\b/,
    trace: 'Elimination of open waste and biomass combustion emissions',
    line: 'Avoiding outdoor waste and leaf burning prevents nearby spikes in soot.',
    level: 'High',
  },
  {
    match: /\b(?:indoor\s+smoke|smoking|tobacco|chulha)\b/,
    trace: 'Elimination of supplementary indoor combustion emissions',
    line: 'Reducing indoor smoke lowers the buildup of fine particles in living areas.',
    level: 'High',
  },
  {
    match: /\b(?:metro|trains?|rail|subway)\b/,
    trace: 'Commuter micro-environment exposure reduction',
    line: 'Enclosed rail travel reduces direct exposure to roadside exhaust.',
    level: 'Medium',
  },
  {
    match: /\b(?:carpool\w*|cabs?|taxi|ride\s*share)\b/,
    trace: 'Commuter cabin air filtration and ride sharing',
    line: 'Sharing an enclosed vehicle limits direct exposure to traffic fumes and reduces separate trips.',
    level: 'Medium',
  },
  {
    match: /\b(?:bus(?:es)?|public\s+transport|shared\s+transit)\b/,
    trace: 'Commuter public transit exposure reduction',
    line: 'Taking shared transit reduces emissions per passenger.',
    level: 'Medium',
  },
  {
    match: /\b(?:two[- ]wheelers?|scooters?|motorcycles?|cycling)\b/,
    trace: 'Avoidance of open-air vehicular exhaust plumes',
    line: 'Reducing time on open two-wheelers limits direct exposure to road exhaust.',
  },
  {
    match: /\b(?:children|child|kids?|infants?|toddlers?|recess|school\s+sports|playground)\b/,
    trace: 'Exposure avoidance for developing pediatric airways',
    line: 'Changing children’s outdoor routines limits their exposure to particles.',
    highSmogLine: 'Moving children’s outdoor activities inside during smog peaks limits exposure.',
  },
  {
    match: /\b(?:elders?|elderly|seniors?|grandparents?|cardiovascular)\b/,
    trace: 'Cardiovascular and respiratory protection for elderly members',
    line: 'Reducing outdoor exertion during polluted periods limits exposure for older adults.',
  },
  {
    match: /\b(?:jog(?:ging)?|workouts?|exercis\w*|outdoor\s+run(?:s|ning)?|go\s+(?:for\s+a\s+run|running))\b/,
    trace: 'Exposure avoidance during physical exertion and sensitive hours',
    line: 'Moving strenuous exercise away from pollution peaks reduces inhalation of airborne particles.',
  },
  {
    match: /\b(?:grocer\w*|shopping|market\s+trips?)\b/,
    trace: 'Temporal avoidance of peak ambient pollutant concentration',
    line: 'Doing the shopping during the lowest-AQI stretch limits exposure on the trip.',
  },
  {
    match: /\b(?:best\s+(?:outdoor\s+)?window|errands?|outdoor\s+(?:chores?|tasks?|activit\w*|exposure|time|trips?)|walk(?:s|ing)?)\b/,
    trace: 'Temporal avoidance of peak ambient pollutant concentration',
    line: 'Shifting outdoor activity to the lowest-AQI stretch limits time in heavier smog.',
  },
  {
    match: /\b(?:ventilat\w*|airing|fresh\s+air)\b/,
    kind: 'genericVentilation',
    trace: 'Physical boundary ventilation management',
    line: 'Brief ventilation when outdoor air is cleaner helps clear indoor particles.',
  },
  {
    match: /\b(?:commut\w*|vehicle\s+trips?)\b/,
    trace: 'Commute timing and route exposure reduction',
    line: 'Changing commute time or route can limit exposure to traffic pollution.',
    level: 'Medium',
  },
];

const comfort: ItemImpact = {
  level: 'Comfort',
  line: 'Comfort, not exposure.',
  ruleTrace: 'Rule: Supportive wellness measure without direct particulate mitigation',
};

export function computeItemImpact(item: PlanItem, category: CpcbBandKey, household: Household): ItemImpact {
  const title = item.title.toLowerCase();
  const titleRule = rules.find((rule) => rule.match.test(title));
  // A generic ventilation title can describe either room airing or cooking.
  const rule = !titleRule || titleRule.kind === 'genericVentilation'
    ? rules.find((candidate) => candidate.match.test(item.detail.toLowerCase())) ?? titleRule
    : titleRule;
  if (!rule || rule.level === 'Comfort') return comfort;

  if (!household.hasPurifier && rule.kind === 'purifier') {
    return {
      level: 'Medium',
      line: 'A working fan-filter assembly or local air cleaner can capture recirculating dust.',
      ruleTrace: 'Rule: Mechanical particle capture without dedicated purifier',
    };
  }

  const highSmog = category === 'Poor' || category === 'Very Poor' || category === 'Severe';
  return {
    level: rule.level ?? (highSmog ? 'High' : 'Medium'),
    line: (highSmog && rule.highSmogLine) || rule.line,
    ruleTrace: 'Rule: ' + rule.trace,
  };
}

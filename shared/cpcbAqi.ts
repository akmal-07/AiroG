interface Breakpoint {
  readonly bLo: number;
  readonly bHi: number;
  readonly iLo: number;
  readonly iHi: number;
}

const PM25_BREAKPOINTS: readonly Breakpoint[] = [
  { bLo: 0, bHi: 30, iLo: 0, iHi: 50 },
  { bLo: 31, bHi: 60, iLo: 51, iHi: 100 },
  { bLo: 61, bHi: 90, iLo: 101, iHi: 200 },
  { bLo: 91, bHi: 120, iLo: 201, iHi: 300 },
  { bLo: 121, bHi: 250, iLo: 301, iHi: 400 },
  { bLo: 251, bHi: 380, iLo: 401, iHi: 500 },
];

const PM10_BREAKPOINTS: readonly Breakpoint[] = [
  { bLo: 0, bHi: 50, iLo: 0, iHi: 50 },
  { bLo: 51, bHi: 100, iLo: 51, iHi: 100 },
  { bLo: 101, bHi: 250, iLo: 101, iHi: 200 },
  { bLo: 251, bHi: 350, iLo: 201, iHi: 300 },
  { bLo: 351, bHi: 430, iLo: 301, iHi: 400 },
  { bLo: 431, bHi: 510, iLo: 401, iHi: 500 },
];

function calculateSubIndex(concentration: number | undefined, breakpoints: readonly Breakpoint[]): number {
  if (concentration === undefined || !Number.isFinite(concentration) || concentration < 0) return 0;
  let previous: Breakpoint | undefined;
  for (const band of breakpoints) {
    if (concentration <= band.bHi) {
      // Bridge adjacent integer ranges without rounding readings inside a band.
      const low = previous && concentration < band.bLo ? previous : undefined;
      const fromConcentration = low?.bHi ?? band.bLo;
      const fromIndex = low?.iHi ?? band.iLo;
      const toConcentration = low ? band.bLo : band.bHi;
      const toIndex = low ? band.iLo : band.iHi;
      const slope = (toIndex - fromIndex) / (toConcentration - fromConcentration);
      return Math.round(slope * (concentration - fromConcentration) + fromIndex);
    }
    previous = band;
  }
  return 500;
}

export function calculateCpcbAqi(pm25?: number, pm10?: number): number {
  return Math.max(calculateSubIndex(pm25, PM25_BREAKPOINTS), calculateSubIndex(pm10, PM10_BREAKPOINTS));
}

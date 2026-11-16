export type CrystallizationSolute =
  | 'copper_sulfate'
  | 'benzoic_acid'
  | 'potassium_nitrate'
  | 'potassium_alum';

export type CoolingMode = 'none' | 'slow_bench' | 'ice_bath';

export type FiltrationStatus = 'idle' | 'filtering' | 'filtered';

export interface SoluteProfile {
  id: CrystallizationSolute;
  name: string;
  formula: string;
  crystalHabit: string;
  crystalColorHex: string;
  crystalThreeColor: number;
  solutionColorHex: string;
  solutionThreeColor: number;
  crudeMassDefaultG: number;
  initialPurityPct: number;
  contaminantName: string;
  contaminantType: 'insoluble_grit' | 'soluble_salt';
  meltingPointPureC: number;
  description: string;
  solubilityCurve: (tempC: number) => number; // g / 100 mL
}

export interface CrystallizationState {
  solute: CrystallizationSolute;
  crudeMassG: number;
  solventVolumeMl: number;
  temperatureC: number;
  minTempReachedC: number;
  burnerIntensity: 'off' | 'low' | 'high'; // 0W, 350W, 750W
  isIceBathMounted: boolean;
  coolingMode: CoolingMode;
  hasSeedCrystal: boolean;
  dissolvedSoluteG: number;
  undissolvedSoluteG: number;
  crystallizedMassG: number;
  growthProgress: number; // 0.0 to 1.0
  isHotFiltered: boolean;
  hotFilterLossG: number;
  filtrationStatus: FiltrationStatus;
  filtrateVolumeMl: number;
  collectedCrystalMassG: number;
  hasColdWash: boolean;
  isWeighedOnWatchGlass: boolean;
  protocolStep: number; // 1: Dissolve, 2: Hot Filter, 3: Cool & Nucleate, 4: Vacuum Filter, 5: Weigh & Audit
  integrityScore: number;
}

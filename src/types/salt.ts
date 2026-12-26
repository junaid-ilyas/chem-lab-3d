export type CationType =
  | 'Cu2+'
  | 'Fe3+'
  | 'Al3+'
  | 'Zn2+'
  | 'Ca2+'
  | 'Ba2+'
  | 'Na+'
  | 'K+'
  | 'NH4+'
  | 'none';

export type AnionType =
  | 'SO4_2-'
  | 'Cl-'
  | 'NO3-'
  | 'CO3_2-'
  | 'none';

export type ReagentType =
  | 'NaOH'
  | 'NH4OH'
  | 'Dil_HCl'
  | 'Dil_H2SO4'
  | 'BaCl2'
  | 'AgNO3'
  | 'BrownRing';

export type ReagentAdditionMode = 'dropwise' | 'excess';

export type BunsenAirMode = 'safety' | 'oxidizing' | 'off';

export interface FlameEmissionProfile {
  cation: CationType;
  wavelengthNm: number;
  label: string;
  colorName: string;
  flameHex: string;
  flameThreeColor: number;
  coreHex: string;
  coreThreeColor?: number;
  description: string;
}

export interface PrecipitateInfo {
  formula: string;
  name: string;
  colorHex: string;
  threeColor: number;
  texture: 'gelatinous' | 'curdy' | 'dense' | 'granular' | 'none';
  dissolvesInExcess: boolean;
  excessProductFormula?: string;
  excessProductColorHex?: string;
  excessProductName?: string;
}

export interface TestTubeState {
  id: number;
  label: string;
  cation: CationType;
  anion: AnionType;
  saltName: string;
  fluidVolumeMl: number;
  fluidColorHex: string;
  fluidThreeColor: number;
  hasPrecipitate: boolean;
  precipitate: PrecipitateInfo | null; // Derived primary precipitate for UI compatibility
  precipitates?: PrecipitateInfo[]; // Full multi-precipitate solid phase list
  reagentCounts?: Partial<Record<ReagentType, number>>; // Cumulative aliquot counts per reagent
  hasEffervescence?: boolean;
  effervescenceGas?: string;
  carbonateConsumed?: boolean;
  addedReagents: Array<{ reagent: ReagentType; mode: ReagentAdditionMode }>;
  isFlameActive: boolean;
  hasFlameTested?: boolean;
  temperatureC: number;
}

export interface StateVerificationItem {
  id: string;
  label: string;
  status: 'ok' | 'pnd' | 'err';
  tag: string;
}

export interface SaltAnalysisState {
  activeSaltCode: string;
  activeCation: CationType;
  activeAnion: AnionType;
  activeTubeIndex: number;
  tubes: TestTubeState[];
  bunsenMode: BunsenAirMode;
  airVaneAngleDeg: number; // 0 = closed (safety yellow), 90 = open (roaring blue)
  isFlameTestRunning: boolean;
  isDropperActive: boolean;
  dropperReagent: ReagentType | null;
  reagentMode: ReagentAdditionMode;
  protocolStep: number;
  verificationLedger: StateVerificationItem[];
  integrityScore: number;
  spectroscopyWavelengthNm: number;
  flameLabel: string;
  lastReactionNote?: string;
  wandCoatedCation?: CationType | null;
  wandCoatedColor?: string | null;
  wandCoatedTubeIndex?: number | null;
  wandState?: 'resting' | 'dragging' | 'dipped' | 'in_flame';
}

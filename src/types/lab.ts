export type ExperimentType = 'titration' | 'salt' | 'crystallization' | 'distillation';

export type FlowMode = 'CLOSED' | 'DROPWISE' | 'STREAM';

export type AcidType =
  | 'hydrochloric_acid'
  | 'acetic_acid'
  | 'strong'
  | 'weak'
  | 'diprotic'
  | 'triprotic'
  | 'redox_oxalate';

export interface AcidProfile {
  id: AcidType;
  name: string;
  formula: string;
  molarity: number;
  volume: number;
  type: 'strong' | 'weak' | 'diprotic' | 'triprotic' | 'redox_oxalate';
  pKa?: number;
  pKaValues?: number[];
  initialPh: number;
  equivalencePh: number;
  description: string;
}

export type IndicatorType =
  | 'phenolphthalein'
  | 'bromothymol_blue'
  | 'methyl_orange'
  | 'starch'
  | 'kmno4';

export interface IndicatorProfile {
  id: IndicatorType;
  name: string;
  pKa: number;
  phRange: [number, number];
  acidColorHex: string;
  baseColorHex: string;
  endpointColorHex: string;
  acidLabel: string;
  baseLabel: string;
  endpointLabel: string;
  description: string;
  isRedoxOnly?: boolean;
  suitability: Record<AcidType, {
    status: 'optimal' | 'acceptable' | 'error';
    note: string;
    expectedEndpointVolume: number;
  }>;
}

export type LabMode = 'guided' | 'unknown_challenge';

export interface TitrationState {
  acidType: AcidType;
  acidVolume: number; // mL (e.g. 25.0)
  acidConcentration: number; // M (0.100 M)
  baseConcentration: number; // M (0.100 M NaOH)
  buretteInitialVolume: number; // mL (50.0)
  dispensedVolume: number; // cumulative mL dispensed into flask (0 to 100.0 mL across refills)
  columnDispensedMl?: number; // current 50.0 mL burette column reading (0 to 50.0 mL)
  buretteRefillCount?: number; // number of times the 50.0 mL burette has been refilled
  flowMode: FlowMode;
  isStirring: boolean;
  stirrerSpeed: number; // RPM
  indicator: IndicatorType;
  hasIndicator: boolean;
  stopcockAngle: number; // degrees
  dropsInFlight: Array<{ id: number; y: number; speed: number }>;
  hasHangingHalfDrop?: boolean;
  usedHalfDropTechnique?: boolean;
  viewingAngle?: number; // degrees [-5.0, +5.0]
  isEyeLevelAligned?: boolean;
  labMode?: LabMode;
  activeUnknownId?: 'sample_a' | 'sample_b' | 'sample_c';
  isUnknownSubmitted?: boolean;
}

export interface VerificationItem {
  id: string;
  label: string;
  status: 'OK' | 'PND' | 'WARN';
  verified: boolean;
}

export interface AIReportData {
  grade: string;
  score: number;
  summary: string;
  stoichiometry: string;
  indicatorMechanism: string;
  techniqueFeedback: string;
  safetyNotes: string;
}

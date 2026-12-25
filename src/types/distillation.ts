export type BinaryMixtureId =
  | 'acetone_water'
  | 'methanol_water'
  | 'ethanol_water'
  | 'hexane_toluene';

export type DistillationApparatusMode = 'simple' | 'fractional';

export type ReceiverCutId = 'forerun' | 'heart' | 'tail';

export type UnknownDistillationId = 'unknown_d1' | 'unknown_d2' | 'unknown_d3';

export interface AntoineCoefficients {
  A: number;
  B: number;
  C: number;
}

export interface ComponentProperties {
  name: string;
  formula: string;
  bpC: number;
  molarMass: number;
  densityGPerMl: number;
  refractiveIndex20: number;
  antoine: AntoineCoefficients;
}

export interface BinaryMixtureProfile {
  id: BinaryMixtureId;
  name: string;
  shortLabel: string;
  volatile: ComponentProperties;
  lessVolatile: ComponentProperties;
  /** Margules binary interaction parameters A12, A21 for non-ideal / azeotrope VLE */
  margulesA12: number;
  margulesA21: number;
  hasAzeotrope: boolean;
  azeotropeMoleFrac?: number;
  azeotropeTempC?: number;
  potTintHex: string;
  potThreeColor: number;
  distillateTintHex: string;
  distillateThreeColor: number;
  description: string;
}

export interface ReceiverCutData {
  id: ReceiverCutId;
  label: string;
  volumeMl: number;
  volatileMoleFrac: number;
  volatileMoles?: number;
  lessVolatileMoles?: number;
  refractiveIndex: number;
  avgHeadTempC: number;
}

export interface DistillationHistoryPoint {
  distilledMl: number;
  potTempC: number;
  headTempC: number;
  vaporMoleFrac: number;
  potMoleFrac: number;
  activeCut: ReceiverCutId;
}

export interface DistillationVerificationItem {
  id: string;
  label: string;
  status: 'ok' | 'pnd' | 'err';
  tag: string;
}

export interface DistillationState {
  mixtureId: BinaryMixtureId;
  apparatusMode: DistillationApparatusMode;
  refluxRatio: number; // 0.5 to 10.0 (default 3.0) for finite-reflux fractional column
  heaterPowerPct: number; // 0 to 100
  isCondenserWaterOn: boolean;
  hasBoilingChips: boolean;
  activeReceiver: ReceiverCutId;

  // Dynamic thermodynamic state
  initialChargeMl: number;
  initialVolatileMoleFrac: number;
  potVolumeMl: number;
  potVolatileMoleFrac: number;
  potVolatileMoles?: number;
  potLessVolatileMoles?: number;
  potTempC: number;
  headTempC: number;
  vaporFrontProgress: number; // 0 = in pot, 1 = reaching thermometer & condenser
  condensateFlowRateMlPerSec: number;
  totalDistilledMl: number;
  instantVaporMoleFrac: number;
  instantRefractiveIndex: number;
  uncondensedVaporLossMl: number;
  bumpingEvents: number;
  isBoiling: boolean;
  isDrySafeStop: boolean;

  receivers: Record<ReceiverCutId, ReceiverCutData>;
  history: DistillationHistoryPoint[];
  protocolStep: 1 | 2 | 3 | 4 | 5;
  integrityScore: number;
  lastTelemetryNote: string;
}

export interface DistillationEvaluationResult {
  score: number;
  grade: string;
  passed: boolean;
  systemCorrect: boolean;
  compositionErrorPct: number;
  compositionPoints: number;
  separationPoints: number;
  heartPurityPct: number;
  heartVolumeMl: number;
  feedback: string;
  techniqueAudit: string;
  trueMixtureName: string;
  trueInitialVolatilePct: number;
}

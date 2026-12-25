import { z } from 'zod';
import {
  AntoineCoefficients,
  BinaryMixtureId,
  BinaryMixtureProfile,
  DistillationApparatusMode,
  DistillationState,
  DistillationVerificationItem,
  ReceiverCutId,
} from '../types/distillation';

/**
 * Zod Boundary Validation Schemas (Phase 2 Security & Stability Guardrails)
 */
export const HeaterPowerSchema = z.number().finite().min(0).max(100);
export const MIN_REFLUX_RATIO = 0.5;
export const MAX_REFLUX_RATIO = 10.0;
export const DEFAULT_REFLUX_RATIO = 3.0;
export const RefluxRatioSchema = z.number().finite().min(MIN_REFLUX_RATIO).max(MAX_REFLUX_RATIO);
export const MixtureIdSchema = z.enum([
  'acetone_water',
  'methanol_water',
  'ethanol_water',
  'hexane_toluene',
]);
export const ApparatusModeSchema = z.enum(['simple', 'fractional']);
export const ReceiverCutSchema = z.enum(['forerun', 'heart', 'tail']);

export const UnknownDistillationSubmissionSchema = z.object({
  guessedMixtureId: MixtureIdSchema,
  guessedInitialVolatilePct: z.number().finite().min(1).max(99),
});

/**
 * Defends CSV / TXT export cells against spreadsheet formula injection (=, +, -, @, \t, \r)
 */
export function sanitizeExportCell(raw: string | number): string {
  const str = String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Binary Mixture Thermodynamic Catalog (Antoine Constants in °C, mmHg)
 */
export const BINARY_MIXTURES: Record<BinaryMixtureId, BinaryMixtureProfile> = {
  acetone_water: {
    id: 'acetone_water',
    name: 'Acetone – Water',
    shortLabel: 'Me₂CO / H₂O',
    volatile: {
      name: 'Acetone',
      formula: '(CH₃)₂CO',
      bpC: 56.05,
      molarMass: 58.08,
      densityGPerMl: 0.7845,
      refractiveIndex20: 1.3588,
      antoine: { A: 7.11714, B: 1210.595, C: 229.664 },
    },
    lessVolatile: {
      name: 'Water',
      formula: 'H₂O',
      bpC: 100.0,
      molarMass: 18.015,
      densityGPerMl: 0.9982,
      refractiveIndex20: 1.3330,
      antoine: { A: 8.07131, B: 1730.63, C: 233.426 },
    },
    margulesA12: 1.45,
    margulesA21: 1.15,
    hasAzeotrope: false,
    potTintHex: '#bae6fd',
    potThreeColor: 0xbae6fd,
    distillateTintHex: '#e0f2fe',
    distillateThreeColor: 0xe0f2fe,
    description:
      'Wide boiling-point gap (ΔT = 44.0 °C). Cleanly separates even by simple distillation, with sharp plateau transition near 56 °C → 100 °C.',
  },
  methanol_water: {
    id: 'methanol_water',
    name: 'Methanol – Water',
    shortLabel: 'MeOH / H₂O',
    volatile: {
      name: 'Methanol',
      formula: 'CH₃OH',
      bpC: 64.7,
      molarMass: 32.04,
      densityGPerMl: 0.7918,
      refractiveIndex20: 1.3284,
      antoine: { A: 8.08097, B: 1582.271, C: 239.726 },
    },
    lessVolatile: {
      name: 'Water',
      formula: 'H₂O',
      bpC: 100.0,
      molarMass: 18.015,
      densityGPerMl: 0.9982,
      refractiveIndex20: 1.3330,
      antoine: { A: 8.07131, B: 1730.63, C: 233.426 },
    },
    margulesA12: 0.58,
    margulesA21: 0.46,
    hasAzeotrope: false,
    potTintHex: '#cffafe',
    potThreeColor: 0xcffafe,
    distillateTintHex: '#ecfeff',
    distillateThreeColor: 0xecfeff,
    description:
      'Zeotropic aqueous alcohol system (ΔT = 35.3 °C). Fractional Vigreux stages sharpen the 64.7 °C methanol plateau and raise heart-cut purity.',
  },
  ethanol_water: {
    id: 'ethanol_water',
    name: 'Ethanol – Water (Azeotrope)',
    shortLabel: 'EtOH / H₂O',
    volatile: {
      name: 'Ethanol',
      formula: 'C₂H₅OH',
      bpC: 78.37,
      molarMass: 46.07,
      densityGPerMl: 0.7893,
      refractiveIndex20: 1.3611,
      antoine: { A: 8.1122, B: 1592.864, C: 226.184 },
    },
    lessVolatile: {
      name: 'Water',
      formula: 'H₂O',
      bpC: 100.0,
      molarMass: 18.015,
      densityGPerMl: 0.9982,
      refractiveIndex20: 1.3330,
      antoine: { A: 8.07131, B: 1730.63, C: 233.426 },
    },
    // Calibrated 3-suffix Margules parameters reproducing min-boiling azeotrope at x1 = 0.8940, T = 78.150 °C
    margulesA12: 1.4634,
    margulesA21: 0.9369,
    hasAzeotrope: true,
    azeotropeMoleFrac: 0.894,
    azeotropeTempC: 78.15,
    potTintHex: '#ddd6fe',
    potThreeColor: 0xddd6fe,
    distillateTintHex: '#ede9fe',
    distillateThreeColor: 0xede9fe,
    description:
      'Classic minimum-boiling azeotrope at 89.4 mol% (95.6 wt%) EtOH (78.15 °C). Fractional stages converge toward the azeotropic ceiling, never 100% pure ethanol.',
  },
  hexane_toluene: {
    id: 'hexane_toluene',
    name: 'n-Hexane – Toluene',
    shortLabel: 'C₆H₁₄ / PhMe',
    volatile: {
      name: 'n-Hexane',
      formula: 'C₆H₁₄',
      bpC: 68.73,
      molarMass: 86.18,
      densityGPerMl: 0.6594,
      refractiveIndex20: 1.3749,
      antoine: { A: 6.87776, B: 1171.53, C: 224.366 },
    },
    lessVolatile: {
      name: 'Toluene',
      formula: 'C₇H₈',
      bpC: 110.62,
      molarMass: 92.14,
      densityGPerMl: 0.8669,
      refractiveIndex20: 1.4969,
      antoine: { A: 6.95464, B: 1344.8, C: 219.482 },
    },
    margulesA12: 0.12,
    margulesA21: 0.14,
    hasAzeotrope: false,
    potTintHex: '#fef3c7',
    potThreeColor: 0xfef3c7,
    distillateTintHex: '#fef9c3',
    distillateThreeColor: 0xfef9c3,
    description:
      'Near-ideal aromatic/aliphatic hydrocarbon mixture (ΔT = 41.9 °C) with strong refractive index contrast (1.3749 vs. 1.4969) for Abbe verification.',
  },
};

export const AMBIENT_TEMP_C = 22.0;
export const ATM_PRESSURE_MMHG = 760.0;

/**
 * Pure-component saturation vapor pressure (mmHg) via Antoine equation
 */
export function antoineVaporPressureMmHg(coeff: AntoineCoefficients, tempC: number): number {
  const clampedT = Math.max(-10, Math.min(200, tempC));
  const denom = Math.max(20, clampedT + coeff.C);
  const log10P = coeff.A - coeff.B / denom;
  return Math.pow(10, log10P);
}

/**
 * 2-suffix / 3-suffix Margules activity coefficients for non-ideal VLE
 */
export function computeActivityCoefficients(
  mixture: BinaryMixtureProfile,
  x1: number
): { gamma1: number; gamma2: number } {
  const xc1 = Math.max(0, Math.min(1, x1));
  const xc2 = 1 - xc1;
  const { margulesA12: A12, margulesA21: A21 } = mixture;

  const lnGamma1 = xc2 * xc2 * (A12 + 2 * (A21 - A12) * xc1);
  const lnGamma2 = xc1 * xc1 * (A21 + 2 * (A12 - A21) * xc2);

  return {
    gamma1: Math.exp(lnGamma1),
    gamma2: Math.exp(lnGamma2),
  };
}

/**
 * Computes bubble point temperature (°C) and equilibrium vapor mole fraction (y1)
 * for a liquid mole fraction x1 at 760 mmHg.
 */
export function solveSingleStageVle(
  mixtureId: BinaryMixtureId,
  x1: number
): { bubbleTempC: number; y1: number } {
  const mixture = BINARY_MIXTURES[mixtureId];
  const xc1 = Math.max(0, Math.min(1, x1));

  if (xc1 <= 0.0001) {
    return { bubbleTempC: mixture.lessVolatile.bpC, y1: 0 };
  }
  if (xc1 >= 0.9999) {
    return { bubbleTempC: mixture.volatile.bpC, y1: 1 };
  }

  const { gamma1, gamma2 } = computeActivityCoefficients(mixture, xc1);

  const evalPressure = (T: number) => {
    const p1 = antoineVaporPressureMmHg(mixture.volatile.antoine, T);
    const p2 = antoineVaporPressureMmHg(mixture.lessVolatile.antoine, T);
    return xc1 * gamma1 * p1 + (1 - xc1) * gamma2 * p2;
  };

  let low = Math.min(mixture.volatile.bpC, mixture.lessVolatile.bpC) - 8;
  let high = Math.max(mixture.volatile.bpC, mixture.lessVolatile.bpC) + 8;

  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (low + high);
    if (evalPressure(mid) < ATM_PRESSURE_MMHG) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const bubbleTempC = 0.5 * (low + high);
  const p1 = antoineVaporPressureMmHg(mixture.volatile.antoine, bubbleTempC);
  const p2 = antoineVaporPressureMmHg(mixture.lessVolatile.antoine, bubbleTempC);
  const partial1 = xc1 * gamma1 * p1;
  const partial2 = (1 - xc1) * gamma2 * p2;
  const totalP = Math.max(1e-6, partial1 + partial2);
  const y1 = Math.max(0, Math.min(1, partial1 / totalP));

  return { bubbleTempC, y1 };
}

/**
 * Multi-stage McCabe-Thiele rectifying VLE solver (simple = 1 equilibrium stage;
 * fractional Vigreux = 5 stages stepped along the finite-reflux operating line
 * y_{n+1} = (R/(R+1)) * x_n + (1/(R+1)) * x_D).
 * Returns overhead vapor composition and overhead condensing head temperature (dew point of overhead vapor).
 */
export function solveOverheadStageVle(
  mixtureId: BinaryMixtureId,
  potX1: number,
  apparatusMode: DistillationApparatusMode,
  refluxRatio = DEFAULT_REFLUX_RATIO
): { potBubbleTempC: number; headTempC: number; overheadY1: number } {
  const stageCount = apparatusMode === 'fractional' ? 5 : 1;
  const firstStage = solveSingleStageVle(mixtureId, potX1);

  if (stageCount === 1) {
    // On stage 1, vapor y1 is in equilibrium with potX1 at T = firstStage.bubbleTempC,
    // which is identically the dew point (condensation temperature) of vapor y1.
    return {
      potBubbleTempC: firstStage.bubbleTempC,
      headTempC: firstStage.bubbleTempC,
      overheadY1: firstStage.y1,
    };
  }

  const R = Math.max(MIN_REFLUX_RATIO, Math.min(MAX_REFLUX_RATIO, Number.isFinite(refluxRatio) ? refluxRatio : DEFAULT_REFLUX_RATIO));

  // Total-reflux upper bound (R -> infinity) over all rectifying stages
  let totalRefluxY = firstStage.y1;
  let totalRefluxHeadTemp = firstStage.bubbleTempC;
  for (let s = 1; s < stageCount; s++) {
    const next = solveSingleStageVle(mixtureId, totalRefluxY);
    totalRefluxY = next.y1;
    totalRefluxHeadTemp = next.bubbleTempC;
  }

  if (Math.abs(totalRefluxY - firstStage.y1) < 1e-6) {
    return {
      potBubbleTempC: firstStage.bubbleTempC,
      headTempC: totalRefluxHeadTemp,
      overheadY1: totalRefluxY,
    };
  }

  // Step stages upward from the pot using the McCabe-Thiele rectifying operating line:
  // y_{n+1} = (R/(R+1)) * x_n + (1/(R+1)) * x_D  =>  x_n = ((R+1) * y_{n+1} - x_D) / R
  const stepRectifyingStages = (xD: number): { overheadY1: number; headTempC: number } => {
    let y = firstStage.y1;
    let headTempC = firstStage.bubbleTempC;
    for (let s = 1; s < stageCount; s++) {
      const rawNextX = ((R + 1) * y - xD) / R;
      const minX = Math.min(potX1, y);
      const maxX = Math.max(potX1, y);
      const nextX = Math.max(0, Math.min(1, Math.max(minX, Math.min(maxX, rawNextX))));
      const next = solveSingleStageVle(mixtureId, nextX);
      y = next.y1;
      headTempC = next.bubbleTempC;
    }
    return { overheadY1: y, headTempC };
  };

  // Converge x_D = overheadY1(x_D) via bracketed damped fixed-point iteration
  let lo = Math.min(firstStage.y1, totalRefluxY);
  let hi = Math.max(firstStage.y1, totalRefluxY);
  let xD = 0.5 * (lo + hi);
  let converged = stepRectifyingStages(xD);

  for (let iter = 0; iter < 20; iter++) {
    converged = stepRectifyingStages(xD);
    const err = converged.overheadY1 - xD;
    if (Math.abs(err) < 1e-4) {
      break;
    }
    if (err > 0) {
      lo = xD;
    } else {
      hi = xD;
    }
    const damped = xD + 0.45 * err;
    xD = damped > lo && damped < hi ? damped : 0.5 * (lo + hi);
  }

  return {
    potBubbleTempC: firstStage.bubbleTempC,
    headTempC: converged.headTempC,
    overheadY1: converged.overheadY1,
  };
}

/**
 * Computes mixture molar volume V_m(x1) = x1 * (M1 / rho1) + (1 - x1) * (M2 / rho2) in mL/mol.
 */
export function computeMixtureMolarVolume(
  mixtureId: BinaryMixtureId,
  volatileMoleFrac: number
): number {
  const m = BINARY_MIXTURES[mixtureId];
  const x = Math.max(0, Math.min(1, volatileMoleFrac));
  const vm1 = m.volatile.molarMass / m.volatile.densityGPerMl;
  const vm2 = m.lessVolatile.molarMass / m.lessVolatile.densityGPerMl;
  return Math.max(1e-6, x * vm1 + (1 - x) * vm2);
}

/**
 * Computes mixture refractive index (n_D^20) via Lorentz-Lorenz / linear volume approximation
 */
export function computeRefractiveIndex(mixtureId: BinaryMixtureId, volatileMoleFrac: number): number {
  const m = BINARY_MIXTURES[mixtureId];
  const x = Math.max(0, Math.min(1, volatileMoleFrac));
  const v1 = (x * m.volatile.molarMass) / m.volatile.densityGPerMl;
  const v2 = ((1 - x) * m.lessVolatile.molarMass) / m.lessVolatile.densityGPerMl;
  const totalV = Math.max(1e-6, v1 + v2);
  const phi1 = v1 / totalV;
  return Number(
    (phi1 * m.volatile.refractiveIndex20 + (1 - phi1) * m.lessVolatile.refractiveIndex20).toFixed(4)
  );
}

/**
 * Generates T-x-y phase diagram curves (Bubble T(x) and Dew T(y)) for SVG plotting
 */
export function generateTxyCurveData(mixtureId: BinaryMixtureId): Array<{
  x: number;
  y: number;
  tempC: number;
}> {
  const pts: Array<{ x: number; y: number; tempC: number }> = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const x = i / steps;
    const { bubbleTempC, y1 } = solveSingleStageVle(mixtureId, x);
    pts.push({ x, y: y1, tempC: bubbleTempC });
  }
  return pts;
}

/**
 * Dynamic Protocol Verification Ledger
 */
export function buildDistillationLedger(state: DistillationState): DistillationVerificationItem[] {
  const potStage = solveSingleStageVle(state.mixtureId, state.potVolatileMoleFrac);
  const reachedBoiling = state.potTempC >= potStage.bubbleTempC - 0.8;
  const condenserReady = state.isCondenserWaterOn;
  const hasHeartCut = state.receivers.heart.volumeMl >= 5.0;
  const noBumping = state.bumpingEvents === 0 && state.hasBoilingChips;

  return [
    {
      id: 'chips',
      label: 'Boiling chips (anti-bumping)',
      status: state.hasBoilingChips ? 'ok' : state.bumpingEvents > 0 ? 'err' : 'pnd',
      tag: state.hasBoilingChips ? 'CHARGED' : state.bumpingEvents > 0 ? 'BUMPING' : 'PENDING',
    },
    {
      id: 'condenser',
      label: 'Liebig condenser water',
      status: condenserReady ? 'ok' : state.uncondensedVaporLossMl > 0.3 ? 'err' : 'pnd',
      tag: condenserReady ? 'FLOW ON' : state.uncondensedVaporLossMl > 0.3 ? 'VAPOR LOSS' : 'OFF',
    },
    {
      id: 'boiling',
      label: 'Vapor-liquid equilibrium',
      status: reachedBoiling ? 'ok' : 'pnd',
      tag: reachedBoiling ? `${state.potTempC.toFixed(1)}°C` : `${state.potTempC.toFixed(1)}°C`,
    },
    {
      id: 'heart',
      label: 'Heart fraction isolated',
      status: hasHeartCut ? 'ok' : 'pnd',
      tag: `${state.receivers.heart.volumeMl.toFixed(1)} mL`,
    },
    {
      id: 'safety',
      label: 'Thermal heel & anti-dry cutoff',
      status: state.isDrySafeStop ? 'ok' : noBumping ? 'ok' : 'pnd',
      tag: state.isDrySafeStop ? 'HEEL SAFE' : `${state.potVolumeMl.toFixed(0)} mL POT`,
    },
  ];
}

/**
 * Creates a clean initial DistillationState
 */
export function createInitialDistillationState(
  mixtureId: BinaryMixtureId = 'acetone_water',
  apparatusMode: DistillationApparatusMode = 'fractional',
  initialVolatileMoleFrac = 0.5,
  initialChargeMl = 50.0,
  refluxRatio = DEFAULT_REFLUX_RATIO
): DistillationState {
  const nInit = computeRefractiveIndex(mixtureId, initialVolatileMoleFrac);
  const clampedReflux = Math.max(
    MIN_REFLUX_RATIO,
    Math.min(MAX_REFLUX_RATIO, Number.isFinite(refluxRatio) ? refluxRatio : DEFAULT_REFLUX_RATIO)
  );
  const initMolarVol = computeMixtureMolarVolume(mixtureId, initialVolatileMoleFrac);
  const initTotalMoles = initialChargeMl / initMolarVol;
  const potVolatileMoles = initTotalMoles * initialVolatileMoleFrac;
  const potLessVolatileMoles = initTotalMoles * (1 - initialVolatileMoleFrac);

  return {
    mixtureId,
    apparatusMode,
    refluxRatio: clampedReflux,
    heaterPowerPct: 0,
    isCondenserWaterOn: false,
    hasBoilingChips: false,
    activeReceiver: 'forerun',
    initialChargeMl,
    initialVolatileMoleFrac,
    potVolumeMl: initialChargeMl,
    potVolatileMoleFrac: initialVolatileMoleFrac,
    potVolatileMoles,
    potLessVolatileMoles,
    potTempC: AMBIENT_TEMP_C,
    headTempC: AMBIENT_TEMP_C,
    vaporFrontProgress: 0,
    condensateFlowRateMlPerSec: 0,
    totalDistilledMl: 0,
    instantVaporMoleFrac: initialVolatileMoleFrac,
    instantRefractiveIndex: nInit,
    uncondensedVaporLossMl: 0,
    bumpingEvents: 0,
    isBoiling: false,
    isDrySafeStop: false,
    receivers: {
      forerun: {
        id: 'forerun',
        label: 'Cut 1 · Fore-run',
        volumeMl: 0,
        volatileMoleFrac: 0,
        refractiveIndex: nInit,
        avgHeadTempC: AMBIENT_TEMP_C,
      },
      heart: {
        id: 'heart',
        label: 'Cut 2 · Heart',
        volumeMl: 0,
        volatileMoleFrac: 0,
        refractiveIndex: nInit,
        avgHeadTempC: AMBIENT_TEMP_C,
      },
      tail: {
        id: 'tail',
        label: 'Cut 3 · Tailings',
        volumeMl: 0,
        volatileMoleFrac: 0,
        refractiveIndex: nInit,
        avgHeadTempC: AMBIENT_TEMP_C,
      },
    },
    history: [
      {
        distilledMl: 0,
        potTempC: AMBIENT_TEMP_C,
        headTempC: AMBIENT_TEMP_C,
        vaporMoleFrac: initialVolatileMoleFrac,
        potMoleFrac: initialVolatileMoleFrac,
        activeCut: 'forerun',
      },
    ],
    protocolStep: 1,
    integrityScore: 100,
    lastTelemetryNote:
      'Charge 50.0 mL mixture in round-bottom flask. Add boiling chips & turn on condenser cooling before heating.',
  };
}

export const INITIAL_DISTILLATION_STATE: DistillationState = createInitialDistillationState();

const BUMPING_COOLDOWN_SECONDS = 8.0;
const bumpingCooldownByState = new WeakMap<DistillationState, number>();

/**
 * Advances thermal & Rayleigh batch distillation physics by dtSeconds (clamped <= 0.25s)
 */
export function advanceDistillationPhysics(
  prev: DistillationState,
  dtSeconds: number
): DistillationState {
  const dt = Math.max(0.01, Math.min(0.25, dtSeconds));

  // Dry-boil safety interlock: stop distillation once <= 6.0 mL pot heel remains
  if (prev.potVolumeMl <= 6.0 && prev.heaterPowerPct > 0) {
    return {
      ...prev,
      heaterPowerPct: 0,
      isBoiling: false,
      isDrySafeStop: true,
      condensateFlowRateMlPerSec: 0,
      protocolStep: 5,
      lastTelemetryNote:
        'Thermal safety interlock engaged at 6.0 mL pot heel to prevent dry-flask overheating.',
    };
  }

  const effectiveReflux = prev.refluxRatio ?? DEFAULT_REFLUX_RATIO;
  const vle = solveOverheadStageVle(
    prev.mixtureId,
    prev.potVolatileMoleFrac,
    prev.apparatusMode,
    effectiveReflux
  );
  const potBp = vle.potBubbleTempC;

  // Thermal energy balance: mantle wattage vs convective heat loss
  const maxEquilibriumTemp = AMBIENT_TEMP_C + (prev.heaterPowerPct / 100) * 105; // 100% power can push to 127 °C
  let nextPotTemp = prev.potTempC;

  if (prev.heaterPowerPct > 0 && !prev.isDrySafeStop) {
    const heatRate = (prev.heaterPowerPct / 100) * 14.5; // °C/s max climb
    if (nextPotTemp < potBp) {
      const targetBeforeBoil = Math.min(potBp, maxEquilibriumTemp);
      if (nextPotTemp < targetBeforeBoil) {
        nextPotTemp = Math.min(targetBeforeBoil, nextPotTemp + heatRate * dt);
      } else {
        nextPotTemp = Math.max(targetBeforeBoil, nextPotTemp - 2.4 * dt);
      }
    } else {
      // Boiling clamps pot temperature cleanly at instantaneous bubble point T_bp(x_pot)
      nextPotTemp = nextPotTemp + (potBp - nextPotTemp) * Math.min(1, dt * 4);
    }
  } else {
    // Cooling down toward ambient
    nextPotTemp = Math.max(AMBIENT_TEMP_C, nextPotTemp - 3.5 * dt);
  }

  const isBoiling = prev.heaterPowerPct >= 25 && nextPotTemp >= potBp - 0.5 && !prev.isDrySafeStop;

  // Check boiling chips bumping hazard (recurs on cooldown if boiling continues without chips)
  let nextBumping = prev.bumpingEvents;
  let nextIntegrity = prev.integrityScore;
  let nextNote = prev.lastTelemetryNote;
  let nextBumpingCooldown = 0;

  if (isBoiling && !prev.hasBoilingChips) {
    const prevCooldown = bumpingCooldownByState.has(prev)
      ? (bumpingCooldownByState.get(prev) ?? 0)
      : prev.bumpingEvents === 0
        ? 0
        : BUMPING_COOLDOWN_SECONDS;
    const remaining = prevCooldown - dt;
    if (remaining <= 0) {
      nextBumping += 1;
      const penalty = prev.bumpingEvents === 0 ? 12 : 6;
      nextIntegrity = Math.max(20, nextIntegrity - penalty);
      nextNote =
        'CAUTION: Superheated bumping detected! Add boiling chips immediately for smooth ebullition.';
      nextBumpingCooldown = BUMPING_COOLDOWN_SECONDS;
    } else {
      nextBumpingCooldown = remaining;
    }
  }

  // Vapor front climbs up the neck/Vigreux column when boiling
  const columnDelayFactor = prev.apparatusMode === 'fractional' ? 0.34 : 0.62;
  let nextVaporFront = prev.vaporFrontProgress;
  if (isBoiling) {
    nextVaporFront = Math.min(1, nextVaporFront + columnDelayFactor * dt);
  } else {
    nextVaporFront = Math.max(0, nextVaporFront - 0.3 * dt);
  }

  // Head thermometer lags pot temperature until vapor bathes the bulb (vaporFront > 0.72)
  const targetHeadTemp =
    nextVaporFront > 0.72
      ? vle.headTempC
      : AMBIENT_TEMP_C + (vle.headTempC - AMBIENT_TEMP_C) * Math.max(0, nextVaporFront * 0.45);
  const nextHeadTemp = prev.headTempC + (targetHeadTemp - prev.headTempC) * Math.min(1, dt * 2.8);

  // Distillation rate (mL/s scaled for smooth interactive lab pacing)
  let flowRate = 0;
  if (isBoiling && nextVaporFront >= 0.85) {
    const excessPowerFactor = Math.max(0.15, (prev.heaterPowerPct - 20) / 80);
    const refluxTakeoffFactor =
      prev.apparatusMode === 'fractional' ? 1 / (1 + 0.18 * effectiveReflux) : 1;
    flowRate = 0.72 * refluxTakeoffFactor * excessPowerFactor;
  }

  const dV = Math.min(Math.max(0, prev.potVolumeMl - 6.0), flowRate * dt);

  const mix = BINARY_MIXTURES[prev.mixtureId];
  const vm1 = mix.volatile.molarMass / mix.volatile.densityGPerMl;
  const vm2 = mix.lessVolatile.molarMass / mix.lessVolatile.densityGPerMl;

  // Recover exact pot component moles (falling back to potVolumeMl/potVolatileMoleFrac if overridden externally)
  const fallbackTotalMoles =
    prev.potVolumeMl / computeMixtureMolarVolume(prev.mixtureId, prev.potVolatileMoleFrac);
  let nextPotN1 = prev.potVolatileMoles ?? fallbackTotalMoles * prev.potVolatileMoleFrac;
  let nextPotN2 = prev.potLessVolatileMoles ?? fallbackTotalMoles * (1 - prev.potVolatileMoleFrac);
  const impliedPotVol = nextPotN1 * vm1 + nextPotN2 * vm2;
  if (Math.abs(impliedPotVol - prev.potVolumeMl) > 1e-4) {
    nextPotN1 = fallbackTotalMoles * prev.potVolatileMoleFrac;
    nextPotN2 = fallbackTotalMoles * (1 - prev.potVolatileMoleFrac);
  }

  let nextPotVol = prev.potVolumeMl;
  let nextPotX = prev.potVolatileMoleFrac;
  let nextTotalDistilled = prev.totalDistilledMl;
  let nextVaporLoss = prev.uncondensedVaporLossMl;
  const nextReceivers = {
    forerun: { ...prev.receivers.forerun },
    heart: { ...prev.receivers.heart },
    tail: { ...prev.receivers.tail },
  };

  if (dV > 0.00001) {
    // Exact component-mole Rayleigh balance: subtract dN1 = y1*dN, dN2 = (1-y1)*dN from pot moles
    const y1 = Math.max(0, Math.min(1, vle.overheadY1));
    const overheadMolarVol = Math.max(1e-6, y1 * vm1 + (1 - y1) * vm2);
    const rawDn = dV / overheadMolarVol;
    let dN1 = Math.min(nextPotN1, rawDn * y1);
    let dN2 = Math.min(nextPotN2, rawDn * (1 - y1));
    const actualDn = dN1 + dN2;
    const actualDv = dN1 * vm1 + dN2 * vm2;
    const actualY1 = actualDn > 1e-12 ? dN1 / actualDn : y1;

    nextPotN1 = Math.max(0, nextPotN1 - dN1);
    nextPotN2 = Math.max(0, nextPotN2 - dN2);
    const nextPotTotalN = nextPotN1 + nextPotN2;
    nextPotX = nextPotTotalN > 1e-12 ? nextPotN1 / nextPotTotalN : 0;
    nextPotVol = Math.max(0, nextPotN1 * vm1 + nextPotN2 * vm2);

    if (prev.isCondenserWaterOn) {
      // Condensed liquid enters the currently selected cow-adapter receiver flask with exact mole accounting
      const cut: ReceiverCutId = prev.activeReceiver;
      const curCut = nextReceivers[cut];
      const curCutFallbackN =
        curCut.volumeMl > 0
          ? curCut.volumeMl / computeMixtureMolarVolume(prev.mixtureId, curCut.volatileMoleFrac)
          : 0;
      const curCutN1 = curCut.volatileMoles ?? curCutFallbackN * curCut.volatileMoleFrac;
      const curCutN2 = curCut.lessVolatileMoles ?? curCutFallbackN * (1 - curCut.volatileMoleFrac);
      const newCutN1 = curCutN1 + dN1;
      const newCutN2 = curCutN2 + dN2;
      const totalCutMoles = Math.max(1e-12, newCutN1 + newCutN2);
      const newVol = newCutN1 * vm1 + newCutN2 * vm2;
      const newCutX = newCutN1 / totalCutMoles;
      const newCutTemp =
        (curCut.avgHeadTempC * (curCutN1 + curCutN2) + nextHeadTemp * actualDn) / totalCutMoles;
      nextReceivers[cut] = {
        ...curCut,
        volumeMl: newVol,
        volatileMoleFrac: newCutX,
        volatileMoles: newCutN1,
        lessVolatileMoles: newCutN2,
        refractiveIndex: computeRefractiveIndex(prev.mixtureId, newCutX),
        avgHeadTempC: newCutTemp,
      };
      nextTotalDistilled += actualDv;
    } else {
      // Uncondensed vapor escapes through vacuum vent if cooling water is OFF
      nextVaporLoss += actualDv;
      if (Math.floor(nextVaporLoss * 2) > Math.floor(prev.uncondensedVaporLossMl * 2)) {
        nextIntegrity = Math.max(30, nextIntegrity - 3);
        nextNote =
          'ALERT: Condenser water is OFF! Uncondensed vapor escaping—open cooling valve immediately.';
      }
    }
    void actualY1;
  }

  const nextRefIndex = computeRefractiveIndex(prev.mixtureId, vle.overheadY1);

  // Append telemetry history point every >= 0.6 mL distilled
  const lastHist = prev.history[prev.history.length - 1];
  const nextHistory =
    nextTotalDistilled - (lastHist?.distilledMl ?? 0) >= 0.6
      ? [
          ...prev.history,
          {
            distilledMl: Number(nextTotalDistilled.toFixed(2)),
            potTempC: Number(nextPotTemp.toFixed(2)),
            headTempC: Number(nextHeadTemp.toFixed(2)),
            vaporMoleFrac: Number(vle.overheadY1.toFixed(4)),
            potMoleFrac: Number(nextPotX.toFixed(4)),
            activeCut: prev.activeReceiver,
          },
        ]
      : prev.history;

  // Protocol step progression
  let nextStep: 1 | 2 | 3 | 4 | 5 = 1;
  if (prev.hasBoilingChips && prev.isCondenserWaterOn) nextStep = 2;
  if (isBoiling && nextVaporFront >= 0.75) nextStep = 3;
  if (nextReceivers.heart.volumeMl >= 2.0 || nextTotalDistilled >= 6.0) nextStep = 4;
  if (nextTotalDistilled >= 22.0 || nextPotVol <= 6.2) nextStep = 5;

  const nextState: DistillationState = {
    ...prev,
    potVolumeMl: nextPotVol,
    potVolatileMoleFrac: nextPotX,
    potVolatileMoles: nextPotN1,
    potLessVolatileMoles: nextPotN2,
    potTempC: nextPotTemp,
    headTempC: nextHeadTemp,
    vaporFrontProgress: nextVaporFront,
    condensateFlowRateMlPerSec: prev.isCondenserWaterOn ? flowRate : 0,
    totalDistilledMl: nextTotalDistilled,
    instantVaporMoleFrac: vle.overheadY1,
    instantRefractiveIndex: nextRefIndex,
    uncondensedVaporLossMl: nextVaporLoss,
    bumpingEvents: nextBumping,
    isBoiling,
    receivers: nextReceivers,
    history: nextHistory,
    protocolStep: nextStep,
    integrityScore: nextIntegrity,
    lastTelemetryNote: nextNote,
  };

  if (nextBumpingCooldown > 0) {
    bumpingCooldownByState.set(nextState, nextBumpingCooldown);
  }

  return nextState;
}

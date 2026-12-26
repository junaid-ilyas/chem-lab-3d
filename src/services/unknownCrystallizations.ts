import { CrystallizationSolute, CrystallizationState } from '../types/crystallization';
import {
  SOLUTE_PROFILES,
  calculateTheoreticalYield,
  evaluateCrystallizationPurity,
} from './crystallizationChemistry';

export type UnknownCrystallizationId = 'cryst_x1' | 'cryst_x2' | 'cryst_x3';

export interface UnknownCrystallizationDefinition {
  id: UnknownCrystallizationId;
  code: string;
  displayName: string;
  subtitle: string;
  description: string;
  badgeColor: string;
  trueSolute: CrystallizationSolute;
  crudeMassG: number;
  initialSolventMl: number;
  initialPurityPct: number;
  diagnosticCues: string[];
}

export const UNKNOWN_CRYSTALLIZATIONS: Record<
  UnknownCrystallizationId,
  UnknownCrystallizationDefinition
> = {
  cryst_x1: {
    id: 'cryst_x1',
    code: 'CRYST-X1',
    displayName: 'Unknown Crude Solid X1',
    subtitle: 'Blue-Tinted Industrial Salt Batch',
    description:
      'Crude azure crystalline material mixed with fine insoluble grit. Dissolve in minimal boiling water, perform hot gravity filtration, cool carefully, and isolate pure crystals to identify the compound.',
    badgeColor: 'bg-sky-900/60 text-sky-300 border-sky-500/50',
    trueSolute: 'copper_sulfate',
    crudeMassG: 32.0,
    initialSolventMl: 28.0,
    initialPurityPct: 82.5,
    diagnosticCues: [
      'Deep blue aqueous solution and triclinic prismatic crystal habit',
      'Requires hot gravity filtration to remove insoluble silica grit',
      'Dehydration / thermal transition near 110.0 °C',
    ],
  },
  cryst_x2: {
    id: 'cryst_x2',
    code: 'CRYST-X2',
    displayName: 'Unknown Crude Solid X2',
    subtitle: 'White Granular Crude Salt Mixture',
    description:
      'Colorless-to-white crude inorganic salt contaminated with a soluble halide impurity. Exhibits an exceptionally steep aqueous solubility gradient upon cooling.',
    badgeColor: 'bg-slate-800/80 text-slate-200 border-slate-500/50',
    trueSolute: 'potassium_nitrate',
    crudeMassG: 30.0,
    initialSolventMl: 28.0,
    initialPurityPct: 80.0,
    diagnosticCues: [
      'Colorless orthorhombic prism clusters',
      'Soluble NaCl contaminant remains in mother liquor upon cooling',
      'High melting point (~334.0 °C) and steep solubility curve',
    ],
  },
  cryst_x3: {
    id: 'cryst_x3',
    code: 'CRYST-X3',
    displayName: 'Unknown Crude Solid X3',
    subtitle: 'Off-White Crude Organic Solid',
    description:
      'Light-colored aromatic organic crude solid containing dark insoluble particulates. Sparingly soluble in cold water but dissolves cleanly near boiling.',
    badgeColor: 'bg-amber-900/60 text-amber-300 border-amber-500/50',
    trueSolute: 'benzoic_acid',
    crudeMassG: 5.0,
    initialSolventMl: 55.0,
    initialPurityPct: 84.0,
    diagnosticCues: [
      'Fine white acicular (needle-like) crystals',
      'Requires hot gravity filtration to remove charcoal particulates',
      'Sharp organic melting point near 122.3 °C',
    ],
  },
};

export interface UnknownCrystallizationEvaluation {
  score: number; // 0..100
  passed: boolean;
  grade:
    | 'Master Recrystallization Analyst'
    | 'Senior Purification Chemist'
    | 'Junior Lab Technician'
    | 'Remediation Required';
  identificationCorrect: boolean;
  identificationScore: number; // 0..50
  purityScore: number; // 0..30
  yieldScore: number; // 0..20
  achievedPurityPct: number;
  actualMassG: number;
  actualRecoveryPct: number;
  theoreticalMaxCrystalsG: number;
  theoreticalMaxRecoveryPct: number;
  yieldEfficiencyPct: number;
  crystalHabitRating:
    | 'Pristine Gem-Quality'
    | 'Good Needle Clusters'
    | 'Fine Microcrystals'
    | 'Amorphous Slurry';
  trueSolute: CrystallizationSolute;
  trueSoluteName: string;
  trueFormula: string;
  trueCrystalHabit: string;
  trueMeltingPointC: number;
  observedMeltingPointC: number;
  observedHabitNote: string;
  observedMeltingCueNote: string;
  feedback: string;
  techniqueFeedback: string[];
  diagnosticCues: string[];
}

export function evaluateUnknownCrystallization(
  sampleId: UnknownCrystallizationId,
  selectedSolute: CrystallizationSolute,
  state: CrystallizationState,
  observedHabit = '',
  observedMeltingCue = ''
): UnknownCrystallizationEvaluation {
  const sample = UNKNOWN_CRYSTALLIZATIONS[sampleId];
  const profile = SOLUTE_PROFILES[sample.trueSolute];

  const actualMassG =
    state.collectedCrystalMassG > 0 ? state.collectedCrystalMassG : state.crystallizedMassG;
  const effectiveFinalTempC = Math.min(state.temperatureC, state.minTempReachedC);

  const theoretical = calculateTheoreticalYield(
    sample.trueSolute,
    state.crudeMassG,
    sample.initialPurityPct,
    state.solventVolumeMl,
    effectiveFinalTempC
  );

  const purityEval = evaluateCrystallizationPurity(
    sample.trueSolute,
    state.coolingMode,
    state.hasSeedCrystal,
    state.isHotFiltered,
    actualMassG,
    state.crudeMassG,
    state.hasColdWash,
    state.hotFilterLossG,
    state.solventVolumeMl
  );

  // 1. Solute Identification (50 pts)
  const identificationCorrect = selectedSolute === sample.trueSolute;
  const identificationScore = identificationCorrect ? 50 : 0;

  // 2. Achieved Crystal Purity (30 pts)
  let purityScore = 0;
  if (actualMassG > 0 && purityEval.purityPct > 0) {
    const normalizedPurity = (purityEval.purityPct - 75.0) / 23.0; // 75% -> 0, 98% -> 1.0
    purityScore = Math.round(Math.max(0, Math.min(30, normalizedPurity * 30)));
  }

  // 3. Practical Recovery Yield (20 pts)
  const actualRecoveryPct = state.crudeMassG > 0 ? (actualMassG / state.crudeMassG) * 100.0 : 0;
  const yieldEfficiencyPct =
    theoretical.theoreticalMaxCrystalsG > 0
      ? Math.min(100.0, (actualMassG / theoretical.theoreticalMaxCrystalsG) * 100.0)
      : 0;
  let yieldScore = 0;
  if (actualMassG > 0 && yieldEfficiencyPct > 0) {
    // Achieving >= 85% of theoretical maximum crystal recovery earns full 20/20 pts
    yieldScore = Math.round(Math.max(0, Math.min(20, (yieldEfficiencyPct / 85.0) * 20)));
  }

  const score = Math.min(100, identificationScore + purityScore + yieldScore);
  const passed = identificationCorrect && score >= 75;

  let grade: UnknownCrystallizationEvaluation['grade'] = 'Remediation Required';
  if (identificationCorrect && score >= 92) {
    grade = 'Master Recrystallization Analyst';
  } else if (identificationCorrect && score >= 80) {
    grade = 'Senior Purification Chemist';
  } else if (score >= 60) {
    grade = 'Junior Lab Technician';
  }

  let feedback = '';
  if (identificationCorrect && actualMassG > 0 && purityEval.purityPct >= 94) {
    feedback = `Excellent recrystallization analysis! Correctly identified ${profile.name} (${profile.formula}) with high-purity crystalline recovery (${purityEval.purityPct.toFixed(1)}%).`;
  } else if (identificationCorrect && actualMassG <= 0) {
    feedback = `Solute (${profile.name}) identified correctly, but no crystals were recovered yet. Cool the saturated solution and complete vacuum filtration to earn purity and yield points.`;
  } else if (identificationCorrect) {
    feedback = `Solute (${profile.name}) identified correctly, though purity (${purityEval.purityPct.toFixed(1)}%) or yield efficiency (${yieldEfficiencyPct.toFixed(1)}%) can be improved with hot filtration, slow cooling, seeding, and an ice-cold wash.`;
  } else {
    const chosenProfile = SOLUTE_PROFILES[selectedSolute];
    feedback = `Submitted ${chosenProfile.name} (${chosenProfile.formula}), but the unknown crude sample was ${profile.name} (${profile.formula}). Review crystal habit (${profile.crystalHabit}), color, and thermal melting point (${profile.meltingPointPureC.toFixed(1)} °C).`;
  }

  return {
    score,
    passed,
    grade,
    identificationCorrect,
    identificationScore,
    purityScore,
    yieldScore,
    achievedPurityPct: purityEval.purityPct,
    actualMassG,
    actualRecoveryPct,
    theoreticalMaxCrystalsG: theoretical.theoreticalMaxCrystalsG,
    theoreticalMaxRecoveryPct: theoretical.theoreticalMaxRecoveryPct,
    yieldEfficiencyPct,
    crystalHabitRating: purityEval.crystalHabitRating,
    trueSolute: sample.trueSolute,
    trueSoluteName: profile.name,
    trueFormula: profile.formula,
    trueCrystalHabit: profile.crystalHabit,
    trueMeltingPointC: profile.meltingPointPureC,
    observedMeltingPointC: purityEval.meltingPointObservedC,
    observedHabitNote: observedHabit.trim() || 'Not recorded',
    observedMeltingCueNote: observedMeltingCue.trim() || 'Not recorded',
    feedback,
    techniqueFeedback: purityEval.feedback,
    diagnosticCues: sample.diagnosticCues,
  };
}

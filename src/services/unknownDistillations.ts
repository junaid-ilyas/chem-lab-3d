import {
  BinaryMixtureId,
  DistillationEvaluationResult,
  DistillationState,
  UnknownDistillationId,
} from '../types/distillation';
import {
  BINARY_MIXTURES,
  UnknownDistillationSubmissionSchema,
} from './distillationChemistry';

export interface UnknownDistillationSample {
  id: UnknownDistillationId;
  code: string;
  displayName: string;
  trueMixtureId: BinaryMixtureId;
  trueInitialVolatileMoleFrac: number;
  initialChargeMl: number;
  hint: string;
}

export const UNKNOWN_DISTILLATIONS: Record<UnknownDistillationId, UnknownDistillationSample> = {
  unknown_d1: {
    id: 'unknown_d1',
    code: 'DIST-X1',
    displayName: 'Unknown Binary Mixture A',
    trueMixtureId: 'acetone_water',
    trueInitialVolatileMoleFrac: 0.42,
    initialChargeMl: 50.0,
    hint: 'Sharp initial head plateau near ~56 °C followed by a steep climb toward 100 °C; distillate n_D^20 ~ 1.358.',
  },
  unknown_d2: {
    id: 'unknown_d2',
    code: 'DIST-X2',
    displayName: 'Unknown Binary Mixture B',
    trueMixtureId: 'ethanol_water',
    trueInitialVolatileMoleFrac: 0.35,
    initialChargeMl: 50.0,
    hint: 'Head temperature stalls near 78.2 °C regardless of Vigreux column stages due to a minimum-boiling azeotrope.',
  },
  unknown_d3: {
    id: 'unknown_d3',
    code: 'DIST-X3',
    displayName: 'Unknown Binary Mixture C',
    trueMixtureId: 'hexane_toluene',
    trueInitialVolatileMoleFrac: 0.58,
    initialChargeMl: 50.0,
    hint: 'Non-aqueous hydrocarbon blend with head transition from ~69 °C to ~110 °C and high refractive index contrast (1.375 -> 1.497).',
  },
};

export function evaluateUnknownDistillation(
  sampleId: UnknownDistillationId,
  guessedMixtureId: BinaryMixtureId,
  guessedInitialVolatilePct: number,
  state: DistillationState
): DistillationEvaluationResult {
  const parsed = UnknownDistillationSubmissionSchema.parse({
    guessedMixtureId,
    guessedInitialVolatilePct,
  });

  const sample = UNKNOWN_DISTILLATIONS[sampleId];
  const trueMixture = BINARY_MIXTURES[sample.trueMixtureId];
  const truePct = Math.round(sample.trueInitialVolatileMoleFrac * 100);

  const systemCorrect = parsed.guessedMixtureId === sample.trueMixtureId;
  const systemPoints = systemCorrect ? 40 : 0;

  const compError = Math.abs(parsed.guessedInitialVolatilePct - truePct);
  let compositionPoints = 0;
  if (compError <= 3) compositionPoints = 35;
  else if (compError <= 6) compositionPoints = 28;
  else if (compError <= 10) compositionPoints = 20;
  else if (compError <= 15) compositionPoints = 10;

  const heart = state.receivers.heart;
  const heartPurityPct = heart.volumeMl > 0.1 ? heart.volatileMoleFrac * 100 : 0;

  // Evaluate heart-cut collection discipline & separation purity (25 pts max),
  // scaled against the physical azeotropic ceiling when applicable (e.g., 89.4 mol% for EtOH-H2O)
  const purityCeilingPct =
    trueMixture.hasAzeotrope && trueMixture.azeotropeMoleFrac
      ? trueMixture.azeotropeMoleFrac * 100
      : 100;
  const tier1PurityPct = purityCeilingPct * 0.88;
  const tier2PurityPct = purityCeilingPct * 0.78;
  const tier3PurityPct = purityCeilingPct * 0.65;

  let separationPoints = 0;
  if (heart.volumeMl >= 6.0 && heartPurityPct >= tier1PurityPct) {
    separationPoints = 25;
  } else if (heart.volumeMl >= 4.0 && heartPurityPct >= tier2PurityPct) {
    separationPoints = 18;
  } else if (heart.volumeMl >= 2.0 && heartPurityPct >= tier3PurityPct) {
    separationPoints = 10;
  }

  // Deduct small penalty if condenser was left off causing heavy vapor escape or bumping occurred
  const safetyPenalty =
    (state.uncondensedVaporLossMl > 1.0 ? 5 : 0) + (state.bumpingEvents > 0 ? 4 : 0);

  const totalScore = Math.max(0, Math.min(100, systemPoints + compositionPoints + separationPoints - safetyPenalty));

  let grade = 'Needs Review';
  if (totalScore >= 90) grade = 'Distinction (Analytical Grade)';
  else if (totalScore >= 75) grade = 'Proficient';
  else if (totalScore >= 60) grade = 'Satisfactory';

  const feedback = systemCorrect
    ? `Binary pair correctly identified as ${trueMixture.name}. Initial charge was ${truePct} mol% ${trueMixture.volatile.name} (your estimate: ${parsed.guessedInitialVolatilePct.toFixed(0)}%, Δ = ${compError.toFixed(1)}%).`
    : `Submitted mixture did not match boiling plateau and refractive index evidence. True specimen was ${trueMixture.name} (${truePct} mol% ${trueMixture.volatile.name}).`;

  const techniqueAudit =
    `Apparatus: ${state.apparatusMode === 'fractional' ? 'Fractional Vigreux (5 stages)' : 'Simple Distillation (1 stage)'} · ` +
    `Heart Cut: ${heart.volumeMl.toFixed(1)} mL @ ${heartPurityPct.toFixed(1)} mol% purity · ` +
    `Boiling Chips: ${state.hasBoilingChips ? 'Yes' : 'Skipped'} · ` +
    `Vapor Loss: ${state.uncondensedVaporLossMl.toFixed(2)} mL.`;

  return {
    score: totalScore,
    grade,
    passed: totalScore >= 70,
    systemCorrect,
    compositionErrorPct: Number(compError.toFixed(1)),
    compositionPoints,
    separationPoints,
    heartPurityPct: Number(heartPurityPct.toFixed(1)),
    heartVolumeMl: Number(heart.volumeMl.toFixed(2)),
    feedback,
    techniqueAudit,
    trueMixtureName: trueMixture.name,
    trueInitialVolatilePct: truePct,
  };
}

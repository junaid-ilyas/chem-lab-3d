import { AcidType } from '../types/lab';

export type UnknownSampleId = 'sample_a' | 'sample_b' | 'sample_c';

export interface UnknownSampleDefinition {
  id: UnknownSampleId;
  name: string;
  displayName: string;
  code: string;
  badgeColor: string;
  acidType: AcidType;
  acidName: string;
  acidFormula: string;
  isWeakAcid: boolean;
  description: string;
  sampleVolumeMl: number; // 25.00 mL
  baseConcentrationM: number; // 0.100 M NaOH
  trueConcentrationM: number; // hidden from UI during challenge
  theoreticalEquivalenceVolumeMl: number;
  theoreticalEquivalencePh: number;
}

export const UNKNOWN_SAMPLES: Record<UnknownSampleId, UnknownSampleDefinition> = {
  sample_a: {
    id: 'sample_a',
    name: 'Sample A',
    displayName: 'Unknown Sample A',
    code: 'SAMPLE-A',
    badgeColor: 'bg-emerald-900/60 text-emerald-300 border-emerald-500/50',
    acidType: 'hydrochloric_acid',
    acidName: 'Hydrochloric Acid',
    acidFormula: 'HCl',
    isWeakAcid: false,
    description: 'Aqueous strong acid aliquot with unknown molarity. Standard 0.100 M NaOH titrant.',
    sampleVolumeMl: 25.0,
    baseConcentrationM: 0.100,
    trueConcentrationM: 0.084,
    theoreticalEquivalenceVolumeMl: 21.0,
    theoreticalEquivalencePh: 7.0,
  },
  sample_b: {
    id: 'sample_b',
    name: 'Sample B',
    displayName: 'Unknown Sample B',
    code: 'SAMPLE-B',
    badgeColor: 'bg-amber-900/60 text-amber-300 border-amber-500/50',
    acidType: 'hydrochloric_acid',
    acidName: 'Hydrochloric Acid',
    acidFormula: 'HCl',
    isWeakAcid: false,
    description: 'Aqueous strong acid aliquot with higher analyte concentration. Requires controlled throttling.',
    sampleVolumeMl: 25.0,
    baseConcentrationM: 0.100,
    trueConcentrationM: 0.116,
    theoreticalEquivalenceVolumeMl: 29.0,
    theoreticalEquivalencePh: 7.0,
  },
  sample_c: {
    id: 'sample_c',
    name: 'Sample C',
    displayName: 'Unknown Sample C',
    code: 'SAMPLE-C',
    badgeColor: 'bg-sky-900/60 text-sky-300 border-sky-500/50',
    acidType: 'acetic_acid',
    acidName: 'Acetic Acid',
    acidFormula: 'CH₃COOH',
    isWeakAcid: true,
    description: 'Weak carboxylic acid aliquot with acetate buffer equilibrium (pKa = 4.76); modeled equivalence pH is approximately 8.63 at 25 °C.',
    sampleVolumeMl: 25.0,
    baseConcentrationM: 0.100,
    trueConcentrationM: 0.092,
    theoreticalEquivalenceVolumeMl: 23.0,
    theoreticalEquivalencePh: 8.63,
  },
};

export interface UnknownEvaluationResult {
  sampleId: UnknownSampleId;
  sampleName: string;
  trueConcentrationM: number;
  submittedConcentrationM: number;
  simulatedDispensedVolumeMl: number;
  titreDerivedConcentrationM: number;
  absoluteErrorM: number;
  relativeErrorPercent: number;
  calculationErrorPercent: number;
  letterGrade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  gradeTitle: string;
  feedbackText: string;
  isWithinGradingBand: boolean;
  scoreOutOf100: number;
}

/**
 * Evaluates a student's estimate against the preset simulation sample value.
 */
export function evaluateUnknownSubmission(
  sampleId: UnknownSampleId,
  submittedConcentrationM: number,
  dispensedVolumeMl: number
): UnknownEvaluationResult {
  const sample = UNKNOWN_SAMPLES[sampleId];
  const trueConc = sample.trueConcentrationM;
  const submittedConc = Math.max(0, submittedConcentrationM);

  // Stoichiometric concentration derived from the student's simulated titre:
  // C_acid = (C_base * V_base) / V_acid
  const titreDerivedConc = (sample.baseConcentrationM * dispensedVolumeMl) / sample.sampleVolumeMl;

  const absoluteError = Math.abs(submittedConc - trueConc);
  const relativeErrorPercent = (absoluteError / trueConc) * 100;

  // Check if discrepancy was arithmetic vs experimental
  const calculationError = Math.abs(submittedConc - titreDerivedConc);
  const calculationErrorPercent = (calculationError / (titreDerivedConc || 1)) * 100;

  let letterGrade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  let gradeTitle: string;
  let feedbackText: string;
  let scoreOutOf100: number;

  if (relativeErrorPercent <= 0.6) {
    letterGrade = 'A+';
    gradeTitle = 'Excellent Analytical Estimate';
    scoreOutOf100 = 100;
    feedbackText =
      'Excellent estimate. Your submitted concentration is within the challenge grading band (<0.6% error from the preset sample value).';
  } else if (relativeErrorPercent <= 1.5) {
    letterGrade = 'A';
    gradeTitle =     'Strong Simulation Result';
    scoreOutOf100 = 92;
    feedbackText =
      'Strong result. Your submitted concentration is close to the preset sample value.';
  } else if (relativeErrorPercent <= 3.0) {
    letterGrade = 'B';
    gradeTitle =     'Good Simulation Result';
    scoreOutOf100 = 82;
    feedbackText =
      'Good result. A small difference from the preset sample value may reflect endpoint-volume error in the simulation.';
  } else if (relativeErrorPercent <= 6.0) {
    letterGrade = 'C';
    gradeTitle =     'Developing Simulation Result';
    scoreOutOf100 = 70;
    feedbackText =
      'Moderate discrepancy. The solution may have been titrated past the faint persistent endpoint, or viewing parallax shifted the volume reading.';
  } else if (relativeErrorPercent <= 12.0) {
    letterGrade = 'D';
    gradeTitle =     'Significant Difference';
    scoreOutOf100 = 55;
    feedbackText =
      'Significant difference from the preset simulation sample value. Review the titre calculation and endpoint volume.';
  } else {
    letterGrade = 'F';
    gradeTitle =     'Large Simulation Difference';
    scoreOutOf100 = 35;
    feedbackText =
      'Large difference from the preset simulation sample value. Check C_acid = C_base × V_base / V_acid and the volume you entered.';
  }

  // Bonus/penalty notes if math didn't match physical titre
  if (calculationErrorPercent > 2.0 && Math.abs(dispensedVolumeMl - sample.theoreticalEquivalenceVolumeMl) <= 0.2) {
    feedbackText +=
      ` (Your simulated titre of ${dispensedVolumeMl.toFixed(2)} mL was close to equivalence, but the submitted calculation differs from the titre-derived estimate.)`;
  }

  const isWithinGradingBand = relativeErrorPercent <= 1.0;

  return {
    sampleId,
    sampleName: sample.name,
    trueConcentrationM: trueConc,
    submittedConcentrationM: submittedConc,
    simulatedDispensedVolumeMl: dispensedVolumeMl,
    titreDerivedConcentrationM: titreDerivedConc,
    absoluteErrorM: absoluteError,
    relativeErrorPercent,
    calculationErrorPercent,
    letterGrade,
    gradeTitle,
    feedbackText,
    isWithinGradingBand,
    scoreOutOf100,
  };
}

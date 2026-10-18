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
    description: 'Weak carboxylic acid aliquot exhibiting buffer equilibrium (pKa = 4.76). Basic equivalence point.',
    sampleVolumeMl: 25.0,
    baseConcentrationM: 0.100,
    trueConcentrationM: 0.092,
    theoreticalEquivalenceVolumeMl: 23.0,
    theoreticalEquivalencePh: 8.71,
  },
};

export interface UnknownEvaluationResult {
  sampleId: UnknownSampleId;
  sampleName: string;
  trueConcentrationM: number;
  submittedConcentrationM: number;
  experimentalDispensedVolumeMl: number;
  titreDerivedConcentrationM: number;
  absoluteErrorM: number;
  relativeErrorPercent: number;
  calculationErrorPercent: number;
  letterGrade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  gradeTitle: string;
  feedbackText: string;
  isClassACompliant: boolean;
  scoreOutOf100: number;
}

/**
 * Evaluates student's submitted unknown concentration against analytical truth
 */
export function evaluateUnknownSubmission(
  sampleId: UnknownSampleId,
  submittedConcentrationM: number,
  dispensedVolumeMl: number
): UnknownEvaluationResult {
  const sample = UNKNOWN_SAMPLES[sampleId];
  const trueConc = sample.trueConcentrationM;
  const submittedConc = Math.max(0, submittedConcentrationM);

  // Stoichiometric concentration derived from student's physical burette reading:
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
    gradeTitle = 'Class A Analytical Master';
    scoreOutOf100 = 100;
    feedbackText =
      'Phenomenal quantitative precision! Your experimental titre and calculated concentration fall squarely within Class A volumetric tolerance (<0.6% error).';
  } else if (relativeErrorPercent <= 1.5) {
    letterGrade = 'A';
    gradeTitle = 'Certified Analytical Chemist';
    scoreOutOf100 = 92;
    feedbackText =
      'High-precision titration. Endpoint detection and stoichiometric calculation are well within standard analytical research standards.';
  } else if (relativeErrorPercent <= 3.0) {
    letterGrade = 'B';
    gradeTitle = 'Competent Laboratory Technician';
    scoreOutOf100 = 82;
    feedbackText =
      'Good laboratory performance. Minor deviation detected from slight dropwise overshoot or half-drop volume discrepancy.';
  } else if (relativeErrorPercent <= 6.0) {
    letterGrade = 'C';
    gradeTitle = 'Developing Technique';
    scoreOutOf100 = 70;
    feedbackText =
      'Moderate discrepancy. The solution may have been titrated past the faint persistent endpoint, or viewing parallax shifted the volume reading.';
  } else if (relativeErrorPercent <= 12.0) {
    letterGrade = 'D';
    gradeTitle = 'Significant Error';
    scoreOutOf100 = 55;
    feedbackText =
      'Significant difference between calculated and true analyte concentration. Review meniscus bottom alignment and ensure dropwise throttling near the transition.';
  } else {
    letterGrade = 'F';
    gradeTitle = 'Gross Experimental Discrepancy';
    scoreOutOf100 = 35;
    feedbackText =
      'Gross deviation from theoretical stoichiometry. Check the titration formula C1·V1 = C2·V2 and verify initial and final burette readings.';
  }

  // Bonus/penalty notes if math didn't match physical titre
  if (calculationErrorPercent > 2.0 && Math.abs(dispensedVolumeMl - sample.theoreticalEquivalenceVolumeMl) <= 0.2) {
    feedbackText +=
      ` (Note: Your physical titration volume of ${dispensedVolumeMl.toFixed(2)} mL was extremely close to equivalence, but your formula arithmetic contained an error.)`;
  }

  const isClassACompliant = relativeErrorPercent <= 1.0;

  return {
    sampleId,
    sampleName: sample.name,
    trueConcentrationM: trueConc,
    submittedConcentrationM: submittedConc,
    experimentalDispensedVolumeMl: dispensedVolumeMl,
    titreDerivedConcentrationM: titreDerivedConc,
    absoluteErrorM: absoluteError,
    relativeErrorPercent,
    calculationErrorPercent,
    letterGrade,
    gradeTitle,
    feedbackText,
    isClassACompliant,
    scoreOutOf100,
  };
}

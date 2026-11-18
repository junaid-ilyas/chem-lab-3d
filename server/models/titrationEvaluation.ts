import { z } from 'zod';

export const EvaluateTitrationRequestSchema = z.object({
  acidType: z.enum(['hydrochloric_acid', 'acetic_acid']).optional(),
  experimentName: z.string().trim().min(1).default('Acid-Base Titration (HCl + NaOH)'),
  analyte: z.string().trim().min(1).default('25.00 mL of 0.100 M HCl'),
  titrant: z.string().trim().min(1).default('0.100 M NaOH'),
  theoreticalVeq: z.number().finite().positive().default(25.0),
  dispensedVolume: z.number().finite().min(0).default(0),
  finalPh: z.number().finite().min(0).max(14).default(7.0),
  theoreticalEqPh: z.number().finite().min(0).max(14).optional(),
  indicatorUsed: z.string().optional(),
  colorObserved: z.string().default('faint pink'),
  actionLog: z.array(z.string()).default([]),
  integrityScore: z.number().finite().min(0).max(100).default(100),
});

export type EvaluateTitrationRequest = z.infer<typeof EvaluateTitrationRequestSchema>;

export interface TitrationEvaluationResponse {
  grade: string;
  score: number;
  summary: string;
  stoichiometry: string;
  indicatorMechanism: string;
  techniqueFeedback: string;
  safetyNotes: string;
}

export function isWeakAcidRequest(input: EvaluateTitrationRequest): boolean {
  return input.acidType === 'acetic_acid' || input.analyte.includes('CH3COOH');
}

export function buildFallbackTitrationEvaluation(
  input: EvaluateTitrationRequest
): TitrationEvaluationResponse {
  const isWeakAcid = isWeakAcidRequest(input);
  const theoreticalEqPh = input.theoreticalEqPh ?? (isWeakAcid ? 8.64 : 7.0);
  const volumeError = Math.abs(input.dispensedVolume - input.theoreticalVeq);
  const percentError = ((volumeError / input.theoreticalVeq) * 100).toFixed(2);
  const score = Math.max(0, Math.min(100, Math.round(100 - volumeError * 8)));

  return {
    grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D',
    score,
    summary: isWeakAcid
      ? `Standardization of CH3COOH (weak acid) with NaOH completed with ${percentError}% equivalence volume error (${input.dispensedVolume.toFixed(2)} mL dispensed vs ${input.theoreticalVeq.toFixed(2)} mL theoretical at modeled pH ${theoreticalEqPh.toFixed(2)}).`
      : `Standardization of HCl with NaOH completed with ${percentError}% equivalence volume error (${input.dispensedVolume.toFixed(2)} mL dispensed vs ${input.theoreticalVeq.toFixed(2)} mL theoretical).`,
    stoichiometry: isWeakAcid
      ? 'CH3COOH (aq) + NaOH (aq) → CH3COONa (aq) + H2O (l) [Net: CH3COOH + OH- → CH3COO- + H2O]'
      : 'HCl (aq) + NaOH (aq) → NaCl (aq) + H2O (l) [Net: H+ + OH- → H2O]',
    indicatorMechanism: isWeakAcid
      ? `Phenolphthalein is optimal for weak acid titrations because its transition range (pH 8.2 - 10.0) envelops the basic equivalence point (modeled pH ${theoreticalEqPh.toFixed(2)}) caused by acetate ion hydrolysis.`
      : 'Phenolphthalein undergoes structural deprotonation above pH 8.2, converting from its colorless lactone form into a vibrant pink quinoid dianion.',
    techniqueFeedback:
      volumeError <= 0.2
        ? 'Excellent dropwise precision near the equivalence point. Meniscus was leveled properly with minimal overshoot.'
        : volumeError <= 1.0
        ? 'Good attempt. Near the equivalence region, transition from rapid flow to dropwise addition (+0.1 mL or half-drops) to avoid overshooting the pink endpoint.'
        : isWeakAcid
        ? 'Significant titrant overshoot. The acetate buffer region lies near the pKa; after buffer capacity is exhausted, pH rises sharply through the basic equivalence region.'
        : 'Significant titrant overshoot. Remember that strong acid-strong base titration curves exhibit an extremely steep vertical pH jump between pH 4 and 10 with just a few drops of excess base.',
    safetyNotes:
      'Wear chemical splash goggles and nitrile gloves. In case of alkaline or acid splash, flush immediately with eyewash for 15 minutes.',
  };
}

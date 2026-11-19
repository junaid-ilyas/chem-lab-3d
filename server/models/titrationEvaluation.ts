import { z } from 'zod';

export const EvaluateTitrationRequestSchema = z.object({
  acidType: z.enum(['hydrochloric_acid', 'acetic_acid']).optional(),
  experimentName: z.string().trim().min(1).max(160).default('Acid-Base Titration (HCl + NaOH)'),
  analyte: z.string().trim().min(1).max(160).default('25.00 mL of 0.100 M HCl'),
  titrant: z.string().trim().min(1).max(160).default('0.100 M NaOH'),
  theoreticalVeq: z.number().finite().positive().max(1000).default(25.0),
  dispensedVolume: z.number().finite().min(0).max(1000).default(0),
  finalPh: z.number().finite().min(0).max(14).default(7.0),
  theoreticalEqPh: z.number().finite().min(0).max(14).optional(),
  indicatorUsed: z.string().trim().min(1).max(80).optional(),
  colorObserved: z.string().trim().min(1).max(80).default('faint pink'),
  actionLog: z.array(z.string().max(240)).max(100).default([]),
  integrityScore: z.number().finite().min(0).max(100).default(100),
});

export type EvaluateTitrationRequest = z.infer<typeof EvaluateTitrationRequestSchema>;

export const TitrationEvaluationResponseSchema = z.object({
  grade: z.string().trim().min(1).max(40),
  score: z.number().finite().min(0).max(100),
  summary: z.string().trim().min(1).max(1000),
  stoichiometry: z.string().trim().min(1).max(1000),
  indicatorMechanism: z.string().trim().min(1).max(1000),
  techniqueFeedback: z.string().trim().min(1).max(1000),
  safetyNotes: z.string().trim().min(1).max(1000),
});

export type TitrationEvaluationResponse = z.infer<typeof TitrationEvaluationResponseSchema>;

export function isWeakAcidRequest(input: EvaluateTitrationRequest): boolean {
  return input.acidType === 'acetic_acid' || input.analyte.includes('CH3COOH');
}

export function resolveIndicatorName(indicatorUsed?: string): string {
  const raw = indicatorUsed?.trim();
  if (!raw) return 'Phenolphthalein';
  const normalized = raw.toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized.includes('phenolphthalein')) return 'Phenolphthalein';
  if (normalized.includes('bromothymol')) return 'Bromothymol Blue';
  if (normalized.includes('methyl_orange')) return 'Methyl Orange';
  if (normalized.includes('starch')) return 'Starch (redox-only)';
  if (normalized.includes('kmno4') || normalized.includes('permanganate')) {
    return 'Potassium Permanganate (KMnO4)';
  }
  return raw;
}

function buildIndicatorMechanism(
  indicatorUsed: string | undefined,
  isWeakAcid: boolean,
  theoreticalEqPh: number
): string {
  const indicatorName = resolveIndicatorName(indicatorUsed);
  const normalized = indicatorName.toLowerCase();

  if (normalized.includes('bromothymol')) {
    return isWeakAcid
      ? `Bromothymol Blue transitions from yellow to blue via emerald green across pH 6.0 - 7.6. For a weak acid titration with a basic equivalence point (modeled pH ${theoreticalEqPh.toFixed(2)}), it transitions slightly early before true equivalence.`
      : 'Bromothymol Blue is a sultone indicator transitioning from yellow (H2In, pH < 6.0) through emerald green at neutral equivalence (pH 7.0) to blue (In2-, pH > 7.6), aligning cleanly with the strong acid-strong base equivalence point.';
  }

  if (normalized.includes('methyl orange')) {
    return isWeakAcid
      ? `Methyl Orange transitions from crimson red to golden yellow across pH 3.1 - 4.4, which is a severe mismatch for a weak acid titration whose equivalence point lies in the basic region (modeled pH ${theoreticalEqPh.toFixed(2)}).`
      : 'Methyl Orange is an azo dye transitioning from red to yellow between pH 3.1 and 4.4. Because the strong acid-strong base titration curve rises steeply from pH 4 to 10, it signals near the lower entry of the equivalence cliff.';
  }

  if (normalized.includes('starch')) {
    return 'Starch forms a blue-black inclusion complex with triiodide in redox titrations rather than responding to proton concentration, so it does not detect an acid-base equivalence point.';
  }

  if (normalized.includes('permanganate') || normalized.includes('kmno4')) {
    return 'Potassium permanganate acts as a redox self-indicator (purple MnO4- reduced to colorless Mn2+) rather than an acid-base pH indicator, so it does not track the acid-base equivalence point.';
  }

  if (normalized.includes('phenolphthalein')) {
    return isWeakAcid
      ? `Phenolphthalein is optimal for weak acid titrations because its transition range (pH 8.2 - 10.0) envelops the basic equivalence point (modeled pH ${theoreticalEqPh.toFixed(2)}) caused by acetate ion hydrolysis.`
      : 'Phenolphthalein undergoes structural deprotonation above pH 8.2, converting from its colorless lactone form into a vibrant pink quinoid dianion.';
  }

  return `${indicatorName} was used to monitor the endpoint near the modeled equivalence pH of ${theoreticalEqPh.toFixed(2)}; an ideal acid-base indicator should have a pKa within roughly ±1 pH unit of the equivalence point.`;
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
    indicatorMechanism: buildIndicatorMechanism(
      input.indicatorUsed,
      isWeakAcid,
      theoreticalEqPh
    ),
    techniqueFeedback:
      volumeError <= 0.2
        ? 'Excellent dropwise precision near the equivalence point. Meniscus was leveled properly with minimal overshoot.'
        : volumeError <= 1.0
        ? 'Good attempt. Near the equivalence region, transition from rapid flow to dropwise addition (+0.1 mL or half-drops) to avoid overshooting the endpoint.'
        : isWeakAcid
        ? 'Significant titrant overshoot. The acetate buffer region lies near the pKa; after buffer capacity is exhausted, pH rises sharply through the basic equivalence region.'
        : 'Significant titrant overshoot. Remember that strong acid-strong base titration curves exhibit an extremely steep vertical pH jump between pH 4 and 10 with just a few drops of excess base.',
    safetyNotes:
      'Wear chemical splash goggles and nitrile gloves. In case of alkaline or acid splash, flush immediately with eyewash for 15 minutes.',
  };
}

import { z } from 'zod';

export const TitrationAcidTypeSchema = z.enum([
  'hydrochloric_acid',
  'acetic_acid',
  'strong',
  'weak',
  'diprotic',
  'triprotic',
  'redox_oxalate',
]);

export type TitrationAcidCategory = 'strong' | 'weak' | 'diprotic' | 'triprotic' | 'redox_oxalate';

export const EvaluateTitrationRequestSchema = z.object({
  acidType: TitrationAcidTypeSchema.optional(),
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

export function resolveAcidCategory(input: EvaluateTitrationRequest): TitrationAcidCategory {
  if (input.acidType === 'diprotic') return 'diprotic';
  if (input.acidType === 'triprotic') return 'triprotic';
  if (input.acidType === 'redox_oxalate') return 'redox_oxalate';
  if (input.acidType === 'acetic_acid' || input.acidType === 'weak') return 'weak';
  if (input.acidType === 'hydrochloric_acid' || input.acidType === 'strong') return 'strong';

  const analyteUpper = input.analyte.toUpperCase();
  if (analyteUpper.includes('H2SO4') || analyteUpper.includes('H₂SO₄') || analyteUpper.includes('SULFURIC')) {
    return 'diprotic';
  }
  if (analyteUpper.includes('H3PO4') || analyteUpper.includes('H₃PO₄') || analyteUpper.includes('PHOSPHORIC')) {
    return 'triprotic';
  }
  if (
    analyteUpper.includes('H2C2O4') ||
    analyteUpper.includes('H₂C₂O₄') ||
    analyteUpper.includes('OXAL')
  ) {
    return 'redox_oxalate';
  }
  if (analyteUpper.includes('CH3COOH') || analyteUpper.includes('CH₃COOH') || analyteUpper.includes('ACETIC')) {
    return 'weak';
  }
  return 'strong';
}

export function isWeakAcidRequest(input: EvaluateTitrationRequest): boolean {
  return resolveAcidCategory(input) === 'weak';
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
  acidCategory: TitrationAcidCategory,
  theoreticalEqPh: number
): string {
  const indicatorName = resolveIndicatorName(indicatorUsed);
  const normalized = indicatorName.toLowerCase();

  if (acidCategory === 'redox_oxalate') {
    if (normalized.includes('permanganate') || normalized.includes('kmno4')) {
      return 'Potassium permanganate (KMnO4) is an optimal redox self-indicator for oxalate titration: deep purple MnO4- is reduced to colorless Mn2+ until all C2O4^2- is oxidized, at which point the first excess drop yields a persistent pale-pink endpoint.';
    }
    if (normalized.includes('starch')) {
      return 'Starch is specific to iodometric redox titrations (forming a blue-black triiodide complex). For KMnO4 / H2C2O4 redox titration, KMnO4 itself acts as the self-indicator.';
    }
    return `${indicatorName} is an acid-base pH indicator, whereas KMnO4 / H2C2O4 is a redox titration conducted in strongly acidic medium (pH ~1.0). Use KMnO4 self-indication instead of a pH indicator.`;
  }

  if (normalized.includes('bromothymol')) {
    if (acidCategory === 'weak') {
      return `Bromothymol Blue transitions from yellow to blue via emerald green across pH 6.0 - 7.6. For a weak acid titration with a basic equivalence point (modeled pH ${theoreticalEqPh.toFixed(2)}), it transitions slightly early before true equivalence.`;
    }
    if (acidCategory === 'triprotic') {
      return 'Bromothymol Blue transitions across pH 6.0 - 7.6, which falls in the H2PO4-/HPO4^2- buffer region (pKa2 = 7.20) between the 1st and 2nd equivalence points of H3PO4.';
    }
    return 'Bromothymol Blue is a sultone indicator transitioning from yellow (H2In, pH < 6.0) through emerald green at neutral equivalence (pH 7.0) to blue (In2-, pH > 7.6), aligning cleanly with the neutral equivalence point.';
  }

  if (normalized.includes('methyl orange')) {
    if (acidCategory === 'weak') {
      return `Methyl Orange transitions from crimson red to golden yellow across pH 3.1 - 4.4, which is a severe mismatch for a weak acid titration whose equivalence point lies in the basic region (modeled pH ${theoreticalEqPh.toFixed(2)}).`;
    }
    if (acidCategory === 'triprotic') {
      return 'Methyl Orange transitions across pH 3.1 - 4.4, making it optimal for detecting the 1st equivalence point of H3PO4 (modeled pH ~4.55, formation of H2PO4-).';
    }
    return 'Methyl Orange is an azo dye transitioning from red to yellow between pH 3.1 and 4.4. Because the strong acid-strong base titration curve rises steeply from pH 4 to 10, it signals near the lower entry of the equivalence cliff.';
  }

  if (normalized.includes('starch')) {
    return 'Starch forms a blue-black inclusion complex with triiodide in redox titrations rather than responding to proton concentration, so it does not detect an acid-base equivalence point.';
  }

  if (normalized.includes('permanganate') || normalized.includes('kmno4')) {
    return 'Potassium permanganate acts as a redox self-indicator (purple MnO4- reduced to colorless Mn2+) rather than an acid-base pH indicator, so it does not track the acid-base equivalence point.';
  }

  if (normalized.includes('phenolphthalein')) {
    if (acidCategory === 'weak') {
      return `Phenolphthalein is optimal for weak acid titrations because its transition range (pH 8.2 - 10.0) envelops the basic equivalence point (modeled pH ${theoreticalEqPh.toFixed(2)}) caused by acetate ion hydrolysis.`;
    }
    if (acidCategory === 'triprotic') {
      return 'Phenolphthalein transitions across pH 8.2 - 10.0, cleanly capturing the 2nd equivalence point of H3PO4 (formation of HPO4^2- near pH 9.3).';
    }
    return 'Phenolphthalein undergoes structural deprotonation above pH 8.2, converting from its colorless lactone form into a vibrant pink quinoid dianion.';
  }

  return `${indicatorName} was used to monitor the endpoint near the modeled equivalence pH of ${theoreticalEqPh.toFixed(2)}; an ideal acid-base indicator should have a pKa within roughly ±1 pH unit of the equivalence point.`;
}

function getDefaultEquivalencePh(acidCategory: TitrationAcidCategory): number {
  switch (acidCategory) {
    case 'weak':
      return 8.64;
    case 'diprotic':
      return 7.15;
    case 'triprotic':
      return 4.55;
    case 'redox_oxalate':
      return 1.15;
    case 'strong':
    default:
      return 7.0;
  }
}

export function buildFallbackTitrationEvaluation(
  input: EvaluateTitrationRequest
): TitrationEvaluationResponse {
  const acidCategory = resolveAcidCategory(input);
  const theoreticalEqPh = input.theoreticalEqPh ?? getDefaultEquivalencePh(acidCategory);
  const volumeError = Math.abs(input.dispensedVolume - input.theoreticalVeq);
  const percentError = ((volumeError / input.theoreticalVeq) * 100).toFixed(2);
  const score = Math.max(0, Math.min(100, Math.round(100 - volumeError * 8)));

  let summary: string;
  let stoichiometry: string;
  let overshootAdvice: string;

  switch (acidCategory) {
    case 'weak':
      summary = `Standardization of CH3COOH (weak acid) with NaOH completed with ${percentError}% equivalence volume error (${input.dispensedVolume.toFixed(2)} mL dispensed vs ${input.theoreticalVeq.toFixed(2)} mL theoretical at modeled pH ${theoreticalEqPh.toFixed(2)}).`;
      stoichiometry =
        'CH3COOH (aq) + NaOH (aq) → CH3COONa (aq) + H2O (l) [Net: CH3COOH + OH- → CH3COO- + H2O]';
      overshootAdvice =
        'Significant titrant overshoot. The acetate buffer region lies near the pKa; after buffer capacity is exhausted, pH rises sharply through the basic equivalence region.';
      break;
    case 'diprotic':
      summary = `Standardization of diprotic H2SO4 with NaOH completed with ${percentError}% equivalence volume error (${input.dispensedVolume.toFixed(2)} mL dispensed vs ${input.theoreticalVeq.toFixed(2)} mL theoretical 2:1 equivalence at modeled pH ${theoreticalEqPh.toFixed(2)}).`;
      stoichiometry =
        'H2SO4 (aq) + 2 NaOH (aq) → Na2SO4 (aq) + 2 H2O (l) [Net: H+ + HSO4- + 2 OH- → SO4^2- + 2 H2O]';
      overshootAdvice =
        'Significant titrant overshoot. Because H2SO4 is diprotic (2 mol NaOH per mol H2SO4), refill the 50 mL burette if needed and switch to dropwise control approaching 2× equivalence.';
      break;
    case 'triprotic':
      summary = `Titration of triprotic H3PO4 with NaOH completed with ${percentError}% volume error (${input.dispensedVolume.toFixed(2)} mL dispensed vs ${input.theoreticalVeq.toFixed(2)} mL total 3:1 equivalence).`;
      stoichiometry =
        'H3PO4 (aq) + 3 NaOH (aq) → Na3PO4 (aq) + 3 H2O (l) [Stepwise: H3PO4 → H2PO4- (1×) → HPO4^2- (2×) → PO4^3- (3×)]';
      overshootAdvice =
        'Significant volume deviation. H3PO4 exhibits three stepped equivalence points (1×, 2×, and 3×); refill the 50 mL burette mid-run to reach the 3× equivalence region cleanly.';
      break;
    case 'redox_oxalate':
      summary = `Redox standardization of H2C2O4 with KMnO4 completed with ${percentError}% equivalence volume error (${input.dispensedVolume.toFixed(2)} mL dispensed vs ${input.theoreticalVeq.toFixed(2)} mL theoretical 2:5 equivalence).`;
      stoichiometry =
        '2 MnO4- (aq) + 5 C2O4^2- (aq) + 16 H+ (aq) → 2 Mn2+ (aq) + 10 CO2 (g) + 8 H2O (l) [2:5 MnO4-:C2O4^2- stoichiometry]';
      overshootAdvice =
        'Significant permanganate overshoot. Stop at the first faint persistent pink tint after 2/5 stoichiometric volume; excess MnO4- quickly deepens to dark purple.';
      break;
    case 'strong':
    default:
      summary = `Standardization of HCl with NaOH completed with ${percentError}% equivalence volume error (${input.dispensedVolume.toFixed(2)} mL dispensed vs ${input.theoreticalVeq.toFixed(2)} mL theoretical).`;
      stoichiometry =
        'HCl (aq) + NaOH (aq) → NaCl (aq) + H2O (l) [Net: H+ + OH- → H2O]';
      overshootAdvice =
        'Significant titrant overshoot. Remember that strong acid-strong base titration curves exhibit an extremely steep vertical pH jump between pH 4 and 10 with just a few drops of excess base.';
      break;
  }

  return {
    grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D',
    score,
    summary,
    stoichiometry,
    indicatorMechanism: buildIndicatorMechanism(
      input.indicatorUsed,
      acidCategory,
      theoreticalEqPh
    ),
    techniqueFeedback:
      volumeError <= 0.2
        ? 'Excellent dropwise precision near the equivalence point. Meniscus was leveled properly with minimal overshoot.'
        : volumeError <= 1.0
        ? 'Good attempt. Near the equivalence region, transition from rapid flow to dropwise addition (+0.1 mL or half-drops) to avoid overshooting the endpoint.'
        : overshootAdvice,
    safetyNotes:
      acidCategory === 'redox_oxalate'
        ? 'Wear chemical splash goggles and nitrile gloves. KMnO4 is a strong oxidizer that stains skin/clothing and oxalic acid is toxic if ingested; flush spills immediately.'
        : 'Wear chemical splash goggles and nitrile gloves. In case of alkaline or acid splash, flush immediately with eyewash for 15 minutes.',
  };
}

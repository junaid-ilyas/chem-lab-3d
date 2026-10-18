import { AcidType, AcidProfile, IndicatorType, IndicatorProfile } from '../types/lab';

export interface PhColorProfile {
  hex: string;
  cssRgba: string;
  threeColor: number; // 0xRRGGBB
  opacity: number;
  description: string;
}

export const INDICATOR_PROFILES: Record<IndicatorType, IndicatorProfile> = {
  phenolphthalein: {
    id: 'phenolphthalein',
    name: 'Phenolphthalein',
    pKa: 9.30,
    phRange: [8.2, 10.0],
    acidColorHex: '#DFEFF9',
    baseColorHex: '#db2777',
    endpointColorHex: '#fbcfe8',
    acidLabel: 'Colorless (< 8.2)',
    baseLabel: 'Vibrant Magenta (> 10.0)',
    endpointLabel: 'Faint Blush Pink (8.2 - 8.6)',
    description: 'Classic synthetic indicator. In acidic solution it exists as a colorless lactone; in basic media it opens into a conjugated pink quinoid dianion.',
    suitability: {
      hydrochloric_acid: {
        status: 'optimal',
        note: 'Ideal match. The steep equivalence cliff (pH 4 to 10) cleanly captures the 8.2-10.0 transition at exactly 25.00 mL.',
        expectedEndpointVolume: 25.00,
      },
      acetic_acid: {
        status: 'optimal',
        note: 'Best choice for weak acid. Equivalence occurs in the basic region at pH 8.73, directly inside the pink transition interval.',
        expectedEndpointVolume: 25.00,
      },
    },
  },
  bromothymol_blue: {
    id: 'bromothymol_blue',
    name: 'Bromothymol Blue',
    pKa: 7.00,
    phRange: [6.0, 7.6],
    acidColorHex: '#fde047',
    baseColorHex: '#2563eb',
    endpointColorHex: '#10b981',
    acidLabel: 'Yellow (< 6.0)',
    baseLabel: 'Royal Blue (> 7.6)',
    endpointLabel: 'Emerald Green (6.8 - 7.2)',
    description: 'Sultone-type indicator. Ionizes at neutral pH: yellow in acidic form (H₂In), vibrant green at neutral equivalence (pH 7.0), and blue in basic form (In²⁻).',
    suitability: {
      hydrochloric_acid: {
        status: 'optimal',
        note: 'Perfect match. Neutral equivalence at pH 7.00 precisely coincides with the green transition midpoint at 25.00 mL.',
        expectedEndpointVolume: 25.00,
      },
      acetic_acid: {
        status: 'acceptable',
        note: 'Transitions slightly early (~24.6 mL, ~1.6% premature error) before true basic equivalence (pH 8.73 at 25.00 mL).',
        expectedEndpointVolume: 24.60,
      },
    },
  },
  methyl_orange: {
    id: 'methyl_orange',
    name: 'Methyl Orange',
    pKa: 3.70,
    phRange: [3.1, 4.4],
    acidColorHex: '#ef4444',
    baseColorHex: '#eab308',
    endpointColorHex: '#f97316',
    acidLabel: 'Crimson Red (< 3.1)',
    baseLabel: 'Golden Yellow (> 4.4)',
    endpointLabel: 'Peach-Orange (3.7 - 4.0)',
    description: 'Azo dye indicator with low pKa (3.70). Changes from red zwitterion in strong acid to yellow sulfonate in mild acid/base.',
    suitability: {
      hydrochloric_acid: {
        status: 'acceptable',
        note: 'Triggers at the early entry of the HCl equivalence cliff (~24.8 mL, ~0.8% volumetric error). Acceptable in strong acid titrations.',
        expectedEndpointVolume: 24.80,
      },
      acetic_acid: {
        status: 'error',
        note: 'SEVERE MISMATCH ERROR! Acetic acid initial pH is 2.88; Methyl Orange turns yellow after only ~0.8 - 2.0 mL of NaOH (>92% error), failing completely.',
        expectedEndpointVolume: 1.20,
      },
    },
  },
};

export const ACID_PROFILES: Record<AcidType, AcidProfile> = {
  hydrochloric_acid: {
    id: 'hydrochloric_acid',
    name: 'Hydrochloric Acid',
    formula: 'HCl',
    molarity: 0.100,
    volume: 25.0,
    type: 'strong',
    initialPh: 1.00,
    equivalencePh: 7.00,
    description: 'Strong monoprotic acid. Completely dissociates in aqueous solution. Steep pH transition at V_eq = 25.00 mL.',
  },
  acetic_acid: {
    id: 'acetic_acid',
    name: 'Acetic Acid',
    formula: 'CH3COOH',
    molarity: 0.100,
    volume: 25.0,
    type: 'weak',
    pKa: 4.76,
    initialPh: 2.88,
    equivalencePh: 8.73,
    description: 'Weak carboxylic acid (Ka = 1.75 × 10⁻⁵). Forms acetate buffer system with half-equivalence inflection at pH = pKa (4.76) and basic equivalence point at pH 8.73.',
  },
};

export function calculateTitrationPh(
  dispensedBaseMl: number,
  acidMl: number = 25.0,
  acidMolarity: number = 0.100,
  baseMolarity: number = 0.100,
  acidType: AcidType = 'hydrochloric_acid'
): number {
  const totalVolumeL = (acidMl + dispensedBaseMl) / 1000;
  const initialAcidMoles = (acidMl / 1000) * acidMolarity;
  const addedBaseMoles = (dispensedBaseMl / 1000) * baseMolarity;
  const kw = 1.0e-14;

  if (acidType === 'hydrochloric_acid') {
    if (dispensedBaseMl <= 0.0001) {
      const hPlus = initialAcidMoles / totalVolumeL;
      return Math.max(0, -Math.log10(hPlus));
    }

    const excessAcidMoles = initialAcidMoles - addedBaseMoles;

    if (Math.abs(excessAcidMoles) < 1e-9) {
      // Exactly at equivalence point
      return 7.00;
    } else if (excessAcidMoles > 0) {
      // Before equivalence point: excess H+
      const hPlus = excessAcidMoles / totalVolumeL;
      return Math.max(0.5, -Math.log10(hPlus));
    } else {
      // After equivalence point: excess OH-
      const excessBaseMoles = -excessAcidMoles;
      const ohMinus = excessBaseMoles / totalVolumeL;
      const pOH = -Math.log10(ohMinus);
      return Math.min(13.8, 14.0 - pOH);
    }
  }

  // Weak Acid: CH3COOH (Ka = 1.75e-5, pKa = 4.757)
  const Ka = 1.75e-5;

  if (dispensedBaseMl <= 0.0001) {
    // Initial weak acid equilibrium: [H+] = (-Ka + sqrt(Ka^2 + 4Ka*Ca)) / 2
    const Ca = initialAcidMoles / totalVolumeL;
    const hPlus = (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * Ca)) / 2;
    return Math.max(1.0, -Math.log10(hPlus));
  }

  const unreactedAcidMoles = initialAcidMoles - addedBaseMoles;

  if (Math.abs(unreactedAcidMoles) < 1e-9) {
    // Equivalence point: solution of conjugate base (CH3COO-)
    const acetateConc = initialAcidMoles / totalVolumeL;
    const Kb = kw / Ka;
    const ohMinus = (-Kb + Math.sqrt(Kb * Kb + 4 * Kb * acetateConc)) / 2;
    const pOH = -Math.log10(ohMinus);
    return Math.min(14.0, 14.0 - pOH); // Exactly ~8.73
  } else if (unreactedAcidMoles > 0) {
    // Buffer region & pre-equivalence: [H+]^2 + (C_A + Ka)[H+] - Ka*C_HA = 0
    const cHA = unreactedAcidMoles / totalVolumeL;
    const cA = addedBaseMoles / totalVolumeL;
    const b = cA + Ka;
    const hPlus = (-b + Math.sqrt(b * b + 4 * Ka * cHA)) / 2;
    return Math.max(1.0, -Math.log10(hPlus));
  } else {
    // Past equivalence: excess strong base dominates
    const excessBaseMoles = -unreactedAcidMoles;
    const ohMinus = excessBaseMoles / totalVolumeL;
    const pOH = -Math.log10(ohMinus);
    return Math.min(13.8, 14.0 - pOH);
  }
}

/**
 * Returns color representation of the solution for any supported indicator
 */
export function getIndicatorColor(
  indicatorType: IndicatorType = 'phenolphthalein',
  ph: number,
  isLocalBurst: boolean = false
): PhColorProfile {
  if (indicatorType === 'bromothymol_blue') {
    if (isLocalBurst) {
      return {
        hex: '#1d4ed8',
        cssRgba: 'rgba(29, 78, 216, 0.85)',
        threeColor: 0x1d4ed8,
        opacity: 0.88,
        description: 'Localized cobalt blue plume at drop impact',
      };
    }
    if (ph < 6.0) {
      return {
        hex: '#fde047',
        cssRgba: 'rgba(253, 224, 71, 0.84)',
        threeColor: 0xfde047,
        opacity: 0.82,
        description: 'Translucent yellow (Acidic form)',
      };
    } else if (ph < 6.8) {
      return {
        hex: '#a3e635',
        cssRgba: 'rgba(163, 230, 53, 0.85)',
        threeColor: 0xa3e635,
        opacity: 0.84,
        description: 'Yellow-Green transition',
      };
    } else if (ph <= 7.2) {
      return {
        hex: '#10b981',
        cssRgba: 'rgba(16, 185, 129, 0.88)',
        threeColor: 0x10b981,
        opacity: 0.86,
        description: 'Emerald green (Neutral Equivalence Endpoint)',
      };
    } else if (ph <= 7.8) {
      return {
        hex: '#0284c7',
        cssRgba: 'rgba(2, 132, 199, 0.88)',
        threeColor: 0x0284c7,
        opacity: 0.88,
        description: 'Green-Blue transition',
      };
    } else {
      return {
        hex: '#2563eb',
        cssRgba: 'rgba(37, 99, 235, 0.90)',
        threeColor: 0x2563eb,
        opacity: 0.90,
        description: 'Royal cobalt blue (Alkaline excess)',
      };
    }
  }

  if (indicatorType === 'methyl_orange') {
    if (isLocalBurst) {
      return {
        hex: '#f59e0b',
        cssRgba: 'rgba(245, 158, 11, 0.85)',
        threeColor: 0xf59e0b,
        opacity: 0.88,
        description: 'Localized golden amber plume at drop impact',
      };
    }
    if (ph < 3.1) {
      return {
        hex: '#ef4444',
        cssRgba: 'rgba(239, 68, 68, 0.85)',
        threeColor: 0xef4444,
        opacity: 0.85,
        description: 'Crimson red (Acidic zwitterion)',
      };
    } else if (ph < 3.7) {
      return {
        hex: '#f97316',
        cssRgba: 'rgba(249, 115, 22, 0.86)',
        threeColor: 0xf97316,
        opacity: 0.85,
        description: 'Red-Orange transition',
      };
    } else if (ph <= 4.4) {
      return {
        hex: '#fb923c',
        cssRgba: 'rgba(251, 146, 60, 0.86)',
        threeColor: 0xfb923c,
        opacity: 0.86,
        description: 'Peach-Orange (Transition Endpoint)',
      };
    } else {
      return {
        hex: '#eab308',
        cssRgba: 'rgba(234, 179, 8, 0.88)',
        threeColor: 0xeab308,
        opacity: 0.88,
        description: 'Golden yellow (Deprotonated form)',
      };
    }
  }

  // Default: Phenolphthalein
  if (isLocalBurst) {
    return {
      hex: '#ec4899',
      cssRgba: 'rgba(236, 72, 153, 0.75)',
      threeColor: 0xec4899,
      opacity: 0.75,
      description: 'Localized pink burst at drop contact point',
    };
  }

  if (ph < 8.2) {
    return {
      hex: '#DFEFF9',
      cssRgba: 'rgba(223, 239, 249, 0.85)',
      threeColor: 0xdfeff9,
      opacity: 0.82,
      description: 'Colorless aqueous (Acidic form)',
    };
  } else if (ph < 8.6) {
    return {
      hex: '#fbcfe8',
      cssRgba: 'rgba(251, 207, 232, 0.78)',
      threeColor: 0xfbcfe8,
      opacity: 0.78,
      description: 'Faint persistent pink (Equivalence Endpoint)',
    };
  } else if (ph < 10.0) {
    return {
      hex: '#f472b6',
      cssRgba: 'rgba(244, 114, 182, 0.85)',
      threeColor: 0xf472b6,
      opacity: 0.85,
      description: 'Vibrant pink (Alkaline excess)',
    };
  } else {
    return {
      hex: '#db2777',
      cssRgba: 'rgba(219, 39, 119, 0.90)',
      threeColor: 0xdb2777,
      opacity: 0.90,
      description: 'Deep magenta (Severely overshot)',
    };
  }
}

/**
 * Backwards compatibility helper for Phenolphthalein
 */
export function getPhenolphthaleinColor(ph: number, isLocalBurst: boolean = false): PhColorProfile {
  return getIndicatorColor('phenolphthalein', ph, isLocalBurst);
}

/**
 * Pre-generate full reference theoretical titration curve for graph overlay
 */
export function generateTheoreticalCurve(
  acidMl: number = 25.0,
  maxBaseMl: number = 50.0,
  steps: number = 100,
  acidType: AcidType = 'hydrochloric_acid'
): Array<{ volume: number; ph: number }> {
  const points: Array<{ volume: number; ph: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const v = (i / steps) * maxBaseMl;
    const ph = calculateTitrationPh(v, acidMl, 0.100, 0.100, acidType);
    points.push({ volume: Number(v.toFixed(2)), ph: Number(ph.toFixed(2)) });
  }
  return points;
}

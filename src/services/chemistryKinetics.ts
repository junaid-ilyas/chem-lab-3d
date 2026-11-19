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
        note: 'Best choice for weak acid. The activity-based model gives an equivalence pH near 8.64 for the stated 0.100 M solutions, within the pink transition interval.',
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
        note: 'Transitions slightly early (~24.6 mL, ~1.6% premature error) before true basic equivalence (~pH 8.64 at 25.00 mL).',
        expectedEndpointVolume: 24.60,
      },
    },
  },
  starch: {
    id: 'starch',
    name: 'Starch (redox-only)',
    pKa: 0,
    phRange: [0, 0],
    acidColorHex: '#f5f2e9',
    baseColorHex: '#172554',
    endpointColorHex: '#1e3a8a',
    acidLabel: 'Clear suspension',
    baseLabel: 'Blue-black iodine complex',
    endpointLabel: 'Redox visual complex',
    isRedoxOnly: true,
    description: 'Starch forms a blue-black complex with iodine in redox titrations. It is not an acid-base pH indicator and is shown here as an educational visual demonstration.',
    suitability: {
      hydrochloric_acid: {
        status: 'error',
        note: 'Redox-only reagent; it does not identify the acid-base equivalence point.',
        expectedEndpointVolume: 25.00,
      },
      acetic_acid: {
        status: 'error',
        note: 'Redox-only reagent; it does not identify the acid-base equivalence point.',
        expectedEndpointVolume: 25.00,
      },
    },
  },
  kmno4: {
    id: 'kmno4',
    name: 'Potassium Permanganate (KMnO₄)',
    pKa: 0,
    phRange: [0, 0],
    acidColorHex: '#f5f2e9',
    baseColorHex: '#7e22ce',
    endpointColorHex: '#c026d3',
    acidLabel: 'Clear solution',
    baseLabel: 'Persistent purple/pink',
    endpointLabel: 'Redox self-indicator',
    isRedoxOnly: true,
    description:
      'Permanganate is an intense purple redox reagent that acts as its own visual endpoint indicator: reduction removes the purple color, while a faint persistent pink/purple tint signals a slight excess of unreacted permanganate. It is not an acid-base pH indicator.',
    suitability: {
      hydrochloric_acid: {
        status: 'error',
        note: 'Redox self-indicator; it does not identify the acid-base equivalence point.',
        expectedEndpointVolume: 25.00,
      },
      acetic_acid: {
        status: 'error',
        note: 'Redox self-indicator; it does not identify the acid-base equivalence point.',
        expectedEndpointVolume: 25.00,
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
    initialPh: 1.11,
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
    equivalencePh: 8.64,
    description: 'Weak carboxylic acid (Ka = 1.75 × 10⁻⁵). The activity-based model predicts a half-equivalence pH near 4.68 and a basic equivalence pH near 8.64 for 0.100 M solutions at 25 °C.',
  },
};

const DAVIES_A = 0.509;
const DAVIES_MAX_IONIC_STRENGTH = 0.5;

function daviesActivityCoefficient(ionicStrength: number): number {
  const sqrtI = Math.sqrt(ionicStrength);
  const logGamma = -DAVIES_A * (sqrtI / (1 + sqrtI) - 0.3 * ionicStrength);
  return 10 ** logGamma;
}

function solveActivityBasedPh(
  concentrationsAtPh: (ph: number, activityCoefficient: number) => {
    chargeBalance: number;
    ionicStrength: number;
  },
  initialIonicStrength: number
): number {
  let ionicStrength = Math.max(initialIonicStrength, 1e-12);
  if (ionicStrength > DAVIES_MAX_IONIC_STRENGTH) {
    throw new RangeError('The Davies activity model is limited to ionic strengths up to 0.5 mol/L.');
  }

  for (let iteration = 0; iteration < 100; iteration++) {
    const activityCoefficient = daviesActivityCoefficient(ionicStrength);
    let lowPh = -2;
    let highPh = 16;

    for (let rootIteration = 0; rootIteration < 100; rootIteration++) {
      const midPh = (lowPh + highPh) / 2;
      const { chargeBalance } = concentrationsAtPh(midPh, activityCoefficient);

      if (chargeBalance > 0) {
        lowPh = midPh;
      } else {
        highPh = midPh;
      }
    }

    const ph = (lowPh + highPh) / 2;
    const nextIonicStrength = concentrationsAtPh(ph, activityCoefficient).ionicStrength;
    if (nextIonicStrength > DAVIES_MAX_IONIC_STRENGTH) {
      throw new RangeError('The Davies activity model is limited to ionic strengths up to 0.5 mol/L.');
    }
    if (Math.abs(nextIonicStrength - ionicStrength) < 1e-12) {
      return ph;
    }

    ionicStrength = (ionicStrength + nextIonicStrength) / 2;
  }

  throw new Error('Activity-based pH calculation did not converge.');
}

export function calculateTitrationPh(
  dispensedBaseMl: number,
  acidMl: number = 25.0,
  acidMolarity: number = 0.100,
  baseMolarity: number = 0.100,
  acidType: AcidType = 'hydrochloric_acid'
): number {
  if (
    !Number.isFinite(dispensedBaseMl) ||
    !Number.isFinite(acidMl) ||
    !Number.isFinite(acidMolarity) ||
    !Number.isFinite(baseMolarity) ||
    dispensedBaseMl < 0 ||
    acidMl <= 0 ||
    acidMolarity < 0 ||
    baseMolarity < 0
  ) {
    throw new RangeError('Titration volumes and concentrations must be finite and non-negative, with positive acid volume.');
  }

  const totalVolumeL = (acidMl + dispensedBaseMl) / 1000;
  const analyticalAcidConcentration = (acidMl / 1000) * acidMolarity / totalVolumeL;
  const sodiumConcentration = (dispensedBaseMl / 1000) * baseMolarity / totalVolumeL;
  const kw = 1.0e-14;

  if (acidType === 'hydrochloric_acid') {
    const chlorideConcentration = analyticalAcidConcentration;
    const initialIonicStrength = Math.max(sodiumConcentration, chlorideConcentration, 1e-12);

    return solveActivityBasedPh((ph, activityCoefficient) => {
      const hydrogenActivity = 10 ** -ph;
      const hydrogenConcentration = hydrogenActivity / activityCoefficient;
      const hydroxideConcentration = (kw / hydrogenActivity) / activityCoefficient;
      return {
        chargeBalance:
          hydrogenConcentration + sodiumConcentration - hydroxideConcentration - chlorideConcentration,
        ionicStrength:
          (hydrogenConcentration + sodiumConcentration + hydroxideConcentration + chlorideConcentration) / 2,
      };
    }, initialIonicStrength);
  }

  const ka = 1.75e-5;
  const initialIonicStrength = Math.max(sodiumConcentration, analyticalAcidConcentration, 1e-12);

  return solveActivityBasedPh((ph, activityCoefficient) => {
    const hydrogenActivity = 10 ** -ph;
    const hydrogenConcentration = hydrogenActivity / activityCoefficient;
    const hydroxideConcentration = (kw / hydrogenActivity) / activityCoefficient;
    const acetateConcentration =
      analyticalAcidConcentration * ka / (ka + hydrogenActivity * activityCoefficient);
    return {
      chargeBalance:
        hydrogenConcentration + sodiumConcentration - hydroxideConcentration - acetateConcentration,
      ionicStrength:
        (hydrogenConcentration + sodiumConcentration + hydroxideConcentration + acetateConcentration) / 2,
    };
  }, initialIonicStrength);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function lerp(a: number, b: number, t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return a + (b - a) * u;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Henderson-Hasselbalch deprotonated indicator fraction:
 * alpha(In-) = 1 / (1 + 10^(pKa - pH))
 */
function hendersonHasselbalchFraction(ph: number, pKa: number): number {
  return 1 / (1 + Math.pow(10, pKa - ph));
}

interface IndicatorInterpolationSpec {
  ph: number;
  pKa: number;
  phLow: number;
  phHigh: number;
  acidHex: string;
  midHex: string;
  baseHex: string;
  acidOpacity: number;
  midOpacity: number;
  baseOpacity: number;
  describe: (ph: number) => string;
}

function interpolateIndicatorColor(spec: IndicatorInterpolationSpec): PhColorProfile {
  const {
    ph,
    pKa,
    phLow,
    phHigh,
    acidHex,
    midHex,
    baseHex,
    acidOpacity,
    midOpacity,
    baseOpacity,
    describe,
  } = spec;

  let rgb: [number, number, number];
  let hex: string;
  let opacity: number;

  if (ph <= phLow) {
    rgb = hexToRgb(acidHex);
    hex = acidHex;
    opacity = acidOpacity;
  } else if (ph >= phHigh) {
    rgb = hexToRgb(baseHex);
    hex = baseHex;
    opacity = baseOpacity;
  } else {
    const f = hendersonHasselbalchFraction(ph, pKa);
    const fLow = hendersonHasselbalchFraction(phLow, pKa);
    const fHigh = hendersonHasselbalchFraction(phHigh, pKa);

    if (ph <= pKa) {
      const u = (f - fLow) / Math.max(1e-9, 0.5 - fLow);
      rgb = lerpRgb(hexToRgb(acidHex), hexToRgb(midHex), u);
      hex = ph === pKa ? midHex : rgbToHex(rgb[0], rgb[1], rgb[2]);
      opacity = lerp(acidOpacity, midOpacity, u);
    } else {
      const u = (f - 0.5) / Math.max(1e-9, fHigh - 0.5);
      rgb = lerpRgb(hexToRgb(midHex), hexToRgb(baseHex), u);
      hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
      opacity = lerp(midOpacity, baseOpacity, u);
    }
  }

  const r = Math.max(0, Math.min(255, Math.round(rgb[0])));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1])));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2])));
  const roundedOpacity = Number(opacity.toFixed(2));
  const threeColor = (r << 16) | (g << 8) | b;

  return {
    hex,
    cssRgba: `rgba(${r}, ${g}, ${b}, ${roundedOpacity})`,
    threeColor,
    opacity: roundedOpacity,
    description: describe(ph),
  };
}

/**
 * Returns smooth Henderson-Hasselbalch color representation of the solution for any supported indicator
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
    return interpolateIndicatorColor({
      ph,
      pKa: 7.0,
      phLow: 6.0,
      phHigh: 7.6,
      acidHex: '#fde047',
      midHex: '#10b981',
      baseHex: '#2563eb',
      acidOpacity: 0.82,
      midOpacity: 0.86,
      baseOpacity: 0.9,
      describe: (val) => {
        if (val < 6.0) return 'Translucent yellow (Acidic form)';
        if (val < 6.8) return 'Yellow-Green transition';
        if (val <= 7.2) return 'Emerald green (Neutral Equivalence Endpoint)';
        if (val <= 7.6) return 'Green-Blue transition';
        return 'Royal cobalt blue (Alkaline excess)';
      },
    });
  }

  if (indicatorType === 'starch') {
    if (isLocalBurst) {
      return {
        hex: '#1e40af',
        cssRgba: 'rgba(30, 64, 175, 0.82)',
        threeColor: 0x1e40af,
        opacity: 0.82,
        description: 'Localized blue starch-complex plume at drop impact',
      };
    }
    return ph < 7
      ? {
          hex: '#f5f2e9',
          cssRgba: 'rgba(245, 242, 233, 0.72)',
          threeColor: 0xf5f2e9,
          opacity: 0.72,
          description: 'Clear starch suspension (redox-only visual)',
        }
      : {
          hex: '#172554',
          cssRgba: 'rgba(23, 37, 84, 0.88)',
          threeColor: 0x172554,
          opacity: 0.88,
          description: 'Blue-black starch complex (redox-only visual)',
        };
  }

  if (indicatorType === 'kmno4') {
    return isLocalBurst
      ? {
          hex: '#e879f9',
          cssRgba: 'rgba(232, 121, 249, 0.84)',
          threeColor: 0xe879f9,
          opacity: 0.84,
          description: 'Localized pink permanganate plume at drop impact',
        }
      : {
          hex: '#7e22ce',
          cssRgba: 'rgba(126, 34, 206, 0.78)',
          threeColor: 0x7e22ce,
          opacity: 0.78,
          description: 'Purple permanganate (redox self-indicator)',
        };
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
    return interpolateIndicatorColor({
      ph,
      pKa: 3.7,
      phLow: 3.1,
      phHigh: 4.4,
      acidHex: '#ef4444',
      midHex: '#f97316',
      baseHex: '#eab308',
      acidOpacity: 0.85,
      midOpacity: 0.86,
      baseOpacity: 0.88,
      describe: (val) => {
        if (val < 3.1) return 'Crimson red (Acidic zwitterion)';
        if (val < 3.7) return 'Red-Orange transition';
        if (val <= 4.4) return 'Peach-Orange (Transition Endpoint)';
        return 'Golden yellow (Deprotonated form)';
      },
    });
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

  return interpolateIndicatorColor({
    ph,
    pKa: 9.3,
    phLow: 8.2,
    phHigh: 10.0,
    acidHex: '#DFEFF9',
    midHex: '#f472b6',
    baseHex: '#db2777',
    acidOpacity: 0.82,
    midOpacity: 0.85,
    baseOpacity: 0.9,
    describe: (val) => {
      if (val < 8.2) return 'Colorless aqueous (Acidic form)';
      if (val < 8.6) return 'Faint persistent pink (Equivalence Endpoint)';
      if (val < 10.0) return 'Vibrant pink (Alkaline excess)';
      return 'Deep magenta (Severely overshot)';
    },
  });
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
  acidType: AcidType = 'hydrochloric_acid',
  acidConcentration: number = 0.1,
  baseConcentration: number = 0.1
): Array<{ volume: number; ph: number }> {
  const points: Array<{ volume: number; ph: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const v = (i / steps) * maxBaseMl;
    const ph = calculateTitrationPh(v, acidMl, acidConcentration, baseConcentration, acidType);
    points.push({ volume: Number(v.toFixed(2)), ph: Number(ph.toFixed(2)) });
  }
  return points;
}

import {
  CrystallizationSolute,
  SoluteProfile,
  CrystallizationState,
  CoolingMode,
} from '../types/crystallization';

export const SOLUTE_PROFILES: Record<CrystallizationSolute, SoluteProfile> = {
  copper_sulfate: {
    id: 'copper_sulfate',
    name: 'Copper(II) Sulfate Pentahydrate',
    formula: 'CuSO₄·5H₂O',
    crystalHabit: 'Triclinic Prismatic Gems',
    crystalColorHex: '#0284c7',
    crystalThreeColor: 0x0284c7,
    solutionColorHex: '#38bdf8',
    solutionThreeColor: 0x0284c7,
    crudeMassDefaultG: 32.0,
    initialPurityPct: 82.5,
    contaminantName: 'Insoluble Silica Sand & Soluble Iron(II) Sulfate',
    contaminantType: 'insoluble_grit',
    meltingPointPureC: 110.0, // Dehydration step
    description: 'Vivid deep blue crystalline prisms. Classical inorganic purification standard with marked temperature-solubility gradient.',
    solubilityCurve: (tempC: number) => {
      const t = Math.max(0, Math.min(100, tempC));
      return 23.0 + 0.38 * t + 0.0053 * t * t;
    },
  },
  benzoic_acid: {
    id: 'benzoic_acid',
    name: 'Benzoic Acid',
    formula: 'C₆H₅COOH',
    crystalHabit: 'Acicular White Needles',
    crystalColorHex: '#f8fafc',
    crystalThreeColor: 0xffffff,
    solutionColorHex: '#f1f5f9',
    solutionThreeColor: 0xe2e8f0,
    crudeMassDefaultG: 5.0,
    initialPurityPct: 84.0,
    contaminantName: 'Charcoal Particles & Soluble Methyl Orange',
    contaminantType: 'insoluble_grit',
    meltingPointPureC: 122.3,
    description: 'Organic aromatic carboxylic acid. Sparingly soluble in cold water (0.29 g/100mL) but freely soluble in boiling water (6.8 g/100mL).',
    solubilityCurve: (tempC: number) => {
      const t = Math.max(0, Math.min(100, tempC));
      return 0.17 * Math.exp(0.0385 * t);
    },
  },
  potassium_nitrate: {
    id: 'potassium_nitrate',
    name: 'Potassium Nitrate',
    formula: 'KNO₃',
    crystalHabit: 'Orthorhombic Prism Clusters',
    crystalColorHex: '#f8fafc',
    crystalThreeColor: 0xf1f5f9,
    solutionColorHex: '#f8fafc',
    solutionThreeColor: 0xf1f5f9,
    crudeMassDefaultG: 30.0,
    initialPurityPct: 80.0,
    contaminantName: 'Sodium Chloride (NaCl)',
    contaminantType: 'soluble_salt',
    meltingPointPureC: 334.0,
    description: 'Exhibits an exceptionally steep solubility curve (31.6 g/100mL at 20°C to 246 g/100mL at 100°C), ideal for high recovery yields.',
    solubilityCurve: (tempC: number) => {
      const t = Math.max(0, Math.min(100, tempC));
      return 13.3 + 0.72 * t + 0.016 * t * t;
    },
  },
  potassium_alum: {
    id: 'potassium_alum',
    name: 'Potassium Aluminum Sulfate (Alum)',
    formula: 'KAl(SO₄)₂·12H₂O',
    crystalHabit: 'Octahedral Bipyramidal Gems',
    crystalColorHex: '#e0f2fe',
    crystalThreeColor: 0xbae6fd,
    solutionColorHex: '#f0f9ff',
    solutionThreeColor: 0xe0f2fe,
    crudeMassDefaultG: 20.0,
    initialPurityPct: 85.0,
    contaminantName: 'Iron(III) & Clay Silt',
    contaminantType: 'insoluble_grit',
    meltingPointPureC: 92.5,
    description: 'Produces striking octahedral double-pyramid crystal geometry with clear faceted faces.',
    solubilityCurve: (tempC: number) => {
      const t = Math.max(0, Math.min(100, tempC));
      return 5.7 + 0.28 * t + 0.009 * t * t;
    },
  },
};

/**
 * Calculates current maximum dissolvable mass of solute in grams
 */
export function calculateMaxSoluteCapacityG(
  solute: CrystallizationSolute,
  temperatureC: number,
  solventVolumeMl: number
): number {
  const profile = SOLUTE_PROFILES[solute];
  const sPer100 = profile.solubilityCurve(temperatureC);
  return (sPer100 * solventVolumeMl) / 100.0;
}

/**
 * Calculates theoretical maximum crystal yield upon cooling
 */
export function calculateTheoreticalYield(
  solute: CrystallizationSolute,
  crudeMassG: number,
  initialPurityPct: number,
  solventVolumeMl: number,
  finalTempC: number
): {
  pureSoluteMassG: number;
  unrecoverableInSolventG: number;
  theoreticalMaxCrystalsG: number;
  theoreticalMaxRecoveryPct: number;
} {
  const profile = SOLUTE_PROFILES[solute];
  const pureSoluteMassG = (crudeMassG * initialPurityPct) / 100.0;
  const sFinal = profile.solubilityCurve(finalTempC);
  const unrecoverableInSolventG = (sFinal * solventVolumeMl) / 100.0;

  const theoreticalMaxCrystalsG = Math.max(0, pureSoluteMassG - unrecoverableInSolventG);
  const theoreticalMaxRecoveryPct = (theoreticalMaxCrystalsG / crudeMassG) * 100.0;

  return {
    pureSoluteMassG,
    unrecoverableInSolventG,
    theoreticalMaxCrystalsG,
    theoreticalMaxRecoveryPct,
  };
}

/**
 * Evaluates crystal product quality based on cooling regime & filtration technique
 */
export function evaluateCrystallizationPurity(
  solute: CrystallizationSolute,
  coolingMode: CoolingMode,
  hasSeedCrystal: boolean,
  isHotFiltered: boolean,
  collectedMassG: number,
  crudeMassG: number,
  hasColdWash = false,
  hotFilterLossG = 0.0
): {
  purityPct: number;
  crystalHabitRating: 'Pristine Gem-Quality' | 'Good Needle Clusters' | 'Fine Microcrystals' | 'Amorphous Slurry';
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  meltingPointObservedC: number;
  feedback: string[];
} {
  const profile = SOLUTE_PROFILES[solute];

  if (collectedMassG <= 0) {
    return {
      purityPct: 0,
      crystalHabitRating: 'Amorphous Slurry',
      grade: 'D',
      meltingPointObservedC: 0,
      feedback: [
        '⚠ No crystals were collected. Cool the saturated solution and complete vacuum filtration to recover crystalline product.',
      ],
    };
  }

  let basePurity = profile.initialPurityPct;
  const feedback: string[] = [];

  // 1. Hot Filtration impact
  if (profile.contaminantType === 'soluble_salt') {
    basePurity += 8.0;
    if (isHotFiltered) {
      feedback.push(
        `✓ Hot gravity filtration performed (optional for soluble ${profile.contaminantName} impurity, which remains dissolved in mother liquor).`
      );
    } else {
      feedback.push(
        `✓ Soluble impurity (${profile.contaminantName}) remains dissolved in the mother liquor; hot gravity filtration is not required.`
      );
    }
  } else if (isHotFiltered) {
    basePurity += 7.0;
    feedback.push('✓ Hot gravity filtration successfully removed insoluble contaminants.');
  } else {
    basePurity -= 6.0;
    feedback.push('⚠ Insoluble particulates were not removed via hot filtration and contaminated the crystal bed.');
  }

  if (hotFilterLossG > 0.3) {
    feedback.push(
      `⚠ Premature hot filtration trapped ${hotFilterLossG.toFixed(1)} g of undissolved solute on the hot filter paper.`
    );
  }

  // 2. Cooling regime impact
  if (coolingMode === 'slow_bench') {
    basePurity += 6.5;
    if (hasSeedCrystal) {
      basePurity += 1.5;
      feedback.push('✓ Seed crystal facilitated orderly, low-defect lattice growth.');
    }
    feedback.push('✓ Controlled slow cooling allowed pure solute molecules to integrate while rejecting foreign ions.');
  } else if (coolingMode === 'ice_bath') {
    basePurity += 2.0;
    feedback.push('⚠ Rapid ice-bath quenching caused spontaneous shock nucleation, occluding mother liquor within microcrystal voids.');
  }

  // 3. Ice-cold solvent wash impact
  if (hasColdWash) {
    basePurity += 2.5;
    feedback.push('✓ Ice-cold 0°C solvent rinse displaced adhering mother liquor from the crystal cake.');
  } else {
    basePurity -= 1.5;
    feedback.push('⚠ Crystal cake was not rinsed with 0°C solvent; trace surface mother liquor remained.');
  }

  const purityPct = Math.min(99.6, Math.max(70.0, basePurity));

  // Melting point depression: delta T_m = K_f * molality (impurity effect)
  const impurityFraction = (100.0 - purityPct) / 100.0;
  const meltingPointObservedC = profile.meltingPointPureC - impurityFraction * 14.5;

  let crystalHabitRating: 'Pristine Gem-Quality' | 'Good Needle Clusters' | 'Fine Microcrystals' | 'Amorphous Slurry' =
    'Good Needle Clusters';
  let grade: 'S' | 'A' | 'B' | 'C' | 'D' = 'B';

  if (purityPct >= 98.0) {
    crystalHabitRating = 'Pristine Gem-Quality';
    grade = 'S';
  } else if (purityPct >= 94.0) {
    crystalHabitRating = 'Good Needle Clusters';
    grade = 'A';
  } else if (purityPct >= 88.0) {
    crystalHabitRating = 'Fine Microcrystals';
    grade = 'B';
  } else if (purityPct >= 80.0) {
    crystalHabitRating = 'Fine Microcrystals';
    grade = 'C';
  } else {
    crystalHabitRating = 'Amorphous Slurry';
    grade = 'D';
  }

  return {
    purityPct,
    crystalHabitRating,
    grade,
    meltingPointObservedC,
    feedback,
  };
}

export const INITIAL_CRYSTALLIZATION_STATE: CrystallizationState = {
  solute: 'copper_sulfate',
  crudeMassG: 32.0,
  solventVolumeMl: 28.0,
  temperatureC: 22.0,
  minTempReachedC: 22.0,
  burnerIntensity: 'off',
  isIceBathMounted: false,
  coolingMode: 'none',
  hasSeedCrystal: false,
  dissolvedSoluteG: 9.5, // initial room-temp dissolved pure solute (22°C in 28 mL ≈ 9.50 g)
  undissolvedSoluteG: 16.9, // remaining pure solute (32.0 g * 82.5% = 26.4 g total pure solute)
  crystallizedMassG: 0.0,
  growthProgress: 0.0,
  isHotFiltered: false,
  hotFilterLossG: 0.0,
  filtrationStatus: 'idle',
  filtrateVolumeMl: 0.0,
  collectedCrystalMassG: 0.0,
  hasColdWash: false,
  isWeighedOnWatchGlass: false,
  protocolStep: 1,
  integrityScore: 100,
};

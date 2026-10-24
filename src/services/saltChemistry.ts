import {
  CationType,
  AnionType,
  ReagentType,
  ReagentAdditionMode,
  FlameEmissionProfile,
  PrecipitateInfo,
  TestTubeState,
} from '../types/salt';

export const FLAME_EMISSIONS: Record<CationType, FlameEmissionProfile> = {
  'Cu2+': {
    cation: 'Cu2+',
    wavelengthNm: 515.2,
    label: 'Emerald Green (515.2 nm)',
    colorName: 'Emerald Green',
    flameHex: '#22c55e',
    flameThreeColor: 0x22c55e,
    coreHex: '#38bdf8',
    description: 'Characteristic vivid copper emission with intense blue-green ionization core.',
  },
  'Na+': {
    cation: 'Na+',
    wavelengthNm: 589.0,
    label: 'Intense Golden Yellow (589.0 nm)',
    colorName: 'Golden Yellow',
    flameHex: '#eab308',
    flameThreeColor: 0xeab308,
    coreHex: '#fef08a',
    description: 'Extremely persistent atomic D-line doublet emission from sodium excited 3p electrons.',
  },
  'Ba2+': {
    cation: 'Ba2+',
    wavelengthNm: 524.2,
    label: 'Apple Green (524.2 nm)',
    colorName: 'Apple Green',
    flameHex: '#84cc16',
    flameThreeColor: 0x84cc16,
    coreHex: '#d9f99d',
    description: 'Distinctive pale apple-green flare from barium oxide / hydroxide band spectra.',
  },
  'Ca2+': {
    cation: 'Ca2+',
    wavelengthNm: 622.0,
    label: 'Brick Red (622.0 nm)',
    colorName: 'Brick Red',
    flameHex: '#ef4444',
    flameThreeColor: 0xef4444,
    coreHex: '#fca5a5',
    description: 'Warm brick-red coloration with momentary flashes of orange-red bands.',
  },
  'K+': {
    cation: 'K+',
    wavelengthNm: 766.5,
    label: 'Lilac / Violet (766.5 nm)',
    colorName: 'Lilac Violet',
    flameHex: '#a855f7',
    flameThreeColor: 0xa855f7,
    coreHex: '#e9d5ff',
    description: 'Subtle lilac potassium emission, traditionally verified through cobalt blue glass.',
  },
  'Fe3+': {
    cation: 'Fe3+',
    wavelengthNm: 0,
    label: 'No Characteristic Flame Color',
    colorName: 'No Characteristic Color',
    flameHex: '#64748b',
    flameThreeColor: 0x64748b,
    coreHex: '#fef3c7',
    description: 'Iron salts have no reliable characteristic flame-test color; occasional sparks are not a diagnostic atomic emission.',
  },
  'Al3+': {
    cation: 'Al3+',
    wavelengthNm: 0,
    label: 'No Flame Color',
    colorName: 'Colorless',
    flameHex: '#38bdf8',
    flameThreeColor: 0x38bdf8,
    coreHex: '#bae6fd',
    description: 'Non-volatile in normal Bunsen temperatures; exhibits no distinct flame color.',
  },
  'Zn2+': {
    cation: 'Zn2+',
    wavelengthNm: 0,
    label: 'No Characteristic Flame Color',
    colorName: 'No Characteristic Color',
    flameHex: '#64748b',
    flameThreeColor: 0x64748b,
    coreHex: '#f0fdfa',
    description: 'Zinc does not provide a reliable characteristic flame-test color in this educational procedure.',
  },
  'NH4+': {
    cation: 'NH4+',
    wavelengthNm: 0,
    label: 'No Flame Color (Decomposes)',
    colorName: 'Colorless',
    flameHex: '#38bdf8',
    flameThreeColor: 0x38bdf8,
    coreHex: '#e0f2fe',
    description: 'Ammonium salts thermally dissociate into ammonia and acid vapor with no flame color.',
  },
};

/**
 * Deterministic reaction simulator for qualitative wet tests
 */
export function simulateReagentAddition(
  tube: TestTubeState,
  reagent: ReagentType,
  mode: ReagentAdditionMode
): {
  updatedTube: TestTubeState;
  reactionDescription: string;
} {
  const newTube: TestTubeState = {
    ...tube,
    fluidVolumeMl: Math.min(10.0, tube.fluidVolumeMl + (mode === 'dropwise' ? 0.8 : 2.5)),
    addedReagents: [...tube.addedReagents, { reagent, mode }],
  };

  let reactionDescription = `Added ${mode === 'dropwise' ? 'dropwise' : 'excess'} ${reagent}`;

  // 1. COPPER (Cu2+)
  if (tube.cation === 'Cu2+') {
    if (reagent === 'NaOH') {
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'Cu(OH)₂',
        name: 'Copper(II) Hydroxide',
        colorHex: '#1d4ed8',
        threeColor: 0x1d4ed8,
        texture: 'gelatinous',
        dissolvesInExcess: false,
      };
      newTube.fluidColorHex = '#1e40af';
      newTube.fluidThreeColor = 0x1e40af;
      reactionDescription = 'Forms gelatinous light blue Cu(OH)₂ precipitate, insoluble in excess NaOH.';
    } else if (reagent === 'NH4OH') {
      if (mode === 'dropwise') {
        newTube.hasPrecipitate = true;
        newTube.precipitate = {
          formula: 'Cu(OH)₂',
          name: 'Copper(II) Hydroxide',
          colorHex: '#2563eb',
          threeColor: 0x2563eb,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Cu(NH₃)₄]²⁺',
          excessProductColorHex: '#1e3a8a',
          excessProductName: 'Tetraamminecopper(II) Complex',
        };
        newTube.fluidColorHex = '#1d4ed8';
        newTube.fluidThreeColor = 0x1d4ed8;
        reactionDescription = 'Dropwise NH₄OH yields a light blue Cu(OH)₂ precipitate.';
      } else {
        // Excess NH4OH dissolves precipitate into deep royal blue complex!
        newTube.hasPrecipitate = false;
        newTube.precipitate = null;
        newTube.fluidColorHex = '#0c4a6e';
        newTube.fluidThreeColor = 0x0c4a6e;
        reactionDescription = 'Precipitate completely dissolves in excess NH₄OH forming deep inky azure [Cu(NH₃)₄]²⁺ solution!';
      }
    } else if (reagent === 'BaCl2' && tube.anion === 'SO4_2-') {
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'BaSO₄',
        name: 'Barium Sulfate',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'dense',
        dissolvesInExcess: false,
      };
      reactionDescription = 'White dense BaSO₄ precipitate confirms sulfate (SO₄²⁻) presence.';
    }
  }

  // 2. IRON (Fe3+)
  else if (tube.cation === 'Fe3+') {
    if (reagent === 'NaOH' || reagent === 'NH4OH') {
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'Fe(OH)₃',
        name: 'Iron(III) Hydroxide',
        colorHex: '#7c2d12',
        threeColor: 0x7c2d12,
        texture: 'gelatinous',
        dissolvesInExcess: false,
      };
      newTube.fluidColorHex = '#9a3412';
      newTube.fluidThreeColor = 0x9a3412;
      reactionDescription = 'Forms characteristic reddish-brown rust precipitate of Fe(OH)₃.';
    }
  }

  // 3. BARIUM (Ba2+)
  else if (tube.cation === 'Ba2+') {
    if (reagent === 'BaCl2' && tube.anion === 'SO4_2-') {
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'BaSO₄',
        name: 'Barium Sulfate',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'dense',
        dissolvesInExcess: false,
      };
      newTube.fluidColorHex = '#f8fafc';
      newTube.fluidThreeColor = 0xf8fafc;
      reactionDescription = 'Heavy dense white BaSO₄ precipitate forms immediately, insoluble in dilute HCl.';
    }
  }

  // 4. CHLORIDE (Cl-)
  if (tube.anion === 'Cl-' && reagent === 'AgNO3') {
    newTube.hasPrecipitate = true;
    newTube.precipitate = {
      formula: 'AgCl',
      name: 'Silver Chloride',
      colorHex: '#f8fafc',
      threeColor: 0xf8fafc,
      texture: 'curdy',
      dissolvesInExcess: true,
      excessProductFormula: '[Ag(NH₃)₂]⁺',
      excessProductName: 'Diamminesilver(I) Complex',
    };
    newTube.fluidColorHex = '#e2e8f0';
    newTube.fluidThreeColor = 0xe2e8f0;
    reactionDescription = 'Curdy white AgCl precipitate forms, highly soluble in dilute NH₄OH.';
  }

  return { updatedTube: newTube, reactionDescription };
}

/**
 * Initial 4-Tube Laboratory Rack matching design reference image
 */
export const INITIAL_TEST_TUBES: TestTubeState[] = [
  {
    id: 1,
    label: 'Tube 1 (Active)',
    cation: 'Cu2+',
    anion: 'SO4_2-',
    saltName: 'Copper(II) Sulfate (CuSO₄)',
    fluidVolumeMl: 4.8,
    fluidColorHex: '#1d4ed8',
    fluidThreeColor: 0x1d4ed8,
    hasPrecipitate: true,
    precipitate: {
      formula: 'Cu(OH)₂',
      name: 'Copper(II) Hydroxide',
      colorHex: '#1e3a8a',
      threeColor: 0x1e3a8a,
      texture: 'gelatinous',
      dissolvesInExcess: true,
      excessProductFormula: '[Cu(NH₃)₄]²⁺',
      excessProductName: 'Tetraamminecopper(II) Complex',
    },
    addedReagents: [{ reagent: 'NH4OH', mode: 'dropwise' }],
    isFlameActive: true,
    temperatureC: 25.0,
  },
  {
    id: 2,
    label: 'Tube 2',
    cation: 'Fe3+',
    anion: 'Cl-',
    saltName: 'Iron(III) Chloride (FeCl₃)',
    fluidVolumeMl: 4.6,
    fluidColorHex: '#9a3412',
    fluidThreeColor: 0x9a3412,
    hasPrecipitate: true,
    precipitate: {
      formula: 'Fe(OH)₃',
      name: 'Iron(III) Hydroxide',
      colorHex: '#7c2d12',
      threeColor: 0x7c2d12,
      texture: 'gelatinous',
      dissolvesInExcess: false,
    },
    addedReagents: [{ reagent: 'NaOH', mode: 'dropwise' }],
    isFlameActive: false,
    temperatureC: 25.0,
  },
  {
    id: 3,
    label: 'Tube 3',
    cation: 'Ba2+',
    anion: 'SO4_2-',
    saltName: 'Barium Chloride + H₂SO₄',
    fluidVolumeMl: 4.5,
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    hasPrecipitate: true,
    precipitate: {
      formula: 'BaSO₄',
      name: 'Barium Sulfate',
      colorHex: '#ffffff',
      threeColor: 0xffffff,
      texture: 'dense',
      dissolvesInExcess: false,
    },
    addedReagents: [{ reagent: 'BaCl2', mode: 'dropwise' }],
    isFlameActive: false,
    temperatureC: 25.0,
  },
  {
    id: 4,
    label: 'Tube 4 (Blank / Stock)',
    cation: 'Cu2+',
    anion: 'SO4_2-',
    saltName: 'Stock Salt Solution',
    fluidVolumeMl: 4.2,
    fluidColorHex: '#60a5fa',
    fluidThreeColor: 0x60a5fa,
    hasPrecipitate: false,
    precipitate: null,
    addedReagents: [],
    isFlameActive: false,
    temperatureC: 25.0,
  },
];

/**
 * Verification Ledger Items
 */
export const INITIAL_SALT_LEDGER = [
  { id: '1', label: 'Unknown Salt M-04 dissolved', status: 'ok' as const, tag: '[OK] ✓' },
  { id: '2', label: 'Flame test wavelength: 515.2 nm', status: 'ok' as const, tag: '[OK] ✓' },
  { id: '3', label: 'Confirmatory BaCl₂ test', status: 'pnd' as const, tag: '[PND] ...' },
  { id: '4', label: 'Cation group separation: Cu(OH)₂', status: 'ok' as const, tag: '[OK] ✓' },
];

/**
 * Reagents and Matrix Table data matching design reference
 */
export const SOLUBILITY_MATRIX_REAGENTS = ['NaOH', 'NH₄OH', 'Dil. HCl', 'BaCl₂', 'AgNO₃'];
export const SOLUBILITY_MATRIX_IONS = ['Cu²⁺', 'Fe³⁺', 'Al³⁺', 'Ba²⁺', 'Cl⁻', 'SO₄²⁻'];

export const MATRIX_CELLS: Record<string, Record<string, '✓' | '-'>> = {
  NaOH: { 'Cu²⁺': '✓', 'Fe³⁺': '✓', 'Al³⁺': '✓', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-' },
  'NH₄OH': { 'Cu²⁺': '✓', 'Fe³⁺': '✓', 'Al³⁺': '✓', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-' },
  'Dil. HCl': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-' },
  'BaCl₂': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '✓' },
  'AgNO₃': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Ba²⁺': '-', 'Cl⁻': '✓', 'SO₄²⁻': '-' },
};

export interface SaltPreset {
  id: string;
  name: string;
  formula: string;
  cation: CationType;
  anion: AnionType;
  fluidColorHex: string;
  fluidThreeColor: number;
  flameColorName: string;
  wavelengthNm: number;
  description: string;
}

export const SALT_PRESETS: SaltPreset[] = [
  {
    id: 'cuso4',
    name: 'Copper(II) Sulfate',
    formula: 'CuSO₄',
    cation: 'Cu2+',
    anion: 'SO4_2-',
    fluidColorHex: '#1d4ed8',
    fluidThreeColor: 0x1d4ed8,
    flameColorName: 'Emerald Green',
    wavelengthNm: 515.2,
    description: 'Blue solution with copper and sulfate confirmatory reactions.',
  },
  {
    id: 'nacl',
    name: 'Sodium Chloride',
    formula: 'NaCl',
    cation: 'Na+',
    anion: 'Cl-',
    fluidColorHex: '#e0f2fe',
    fluidThreeColor: 0xe0f2fe,
    flameColorName: 'Intense Golden Yellow',
    wavelengthNm: 589.0,
    description: 'Colorless solution with an intense yellow sodium flame.',
  },
  {
    id: 'bacl2',
    name: 'Barium Chloride',
    formula: 'BaCl₂',
    cation: 'Ba2+',
    anion: 'Cl-',
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    flameColorName: 'Apple Green',
    wavelengthNm: 524.2,
    description: 'Colorless solution with an apple-green barium flame.',
  },
];

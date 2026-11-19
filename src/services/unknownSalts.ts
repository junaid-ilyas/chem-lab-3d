import { CationType, AnionType } from '../types/salt';

export type UnknownSaltId =
  | 'mystery_x1'
  | 'mystery_x2'
  | 'mystery_x3'
  | 'mystery_x4'
  | 'mystery_x5';

export interface UnknownSaltDefinition {
  id: UnknownSaltId;
  code: string;
  displayName: string;
  subtitle: string;
  description: string;
  badgeColor: string;
  trueCation: CationType;
  trueAnion: AnionType;
  trueSaltName: string;
  trueFormula: string;
  fluidColorHex: string;
  fluidThreeColor: number;
  flameWavelengthNm: number;
  flameColorName: string;
  cationGroupName: string;
  precipitationBehavior: string;
  confirmatoryTestSummary: string;
  ionicEquations: string[];
}

export const UNKNOWN_SALTS: Record<UnknownSaltId, UnknownSaltDefinition> = {
  mystery_x1: {
    id: 'mystery_x1',
    code: 'SAMPLE-X01',
    displayName: 'Unknown Salt X-01',
    subtitle: 'Blue Crystalline Runoff Sample',
    description: 'Bright azure crystalline residue recovered from electroplating effluent. Suspected Transition Metal Salt.',
    badgeColor: 'bg-blue-900/60 text-blue-300 border-blue-500/50',
    trueCation: 'Cu2+',
    trueAnion: 'SO4_2-',
    trueSaltName: 'Copper(II) Sulfate',
    trueFormula: 'CuSO₄',
    fluidColorHex: '#1d4ed8',
    fluidThreeColor: 0x1d4ed8,
    flameWavelengthNm: 515.2,
    flameColorName: 'Emerald Green',
    cationGroupName: 'Group II Cation (Precipitates with NH₄OH/NaOH)',
    precipitationBehavior: 'Forms light blue Cu(OH)₂ with dropwise NH₄OH; completely dissolves into intense deep royal blue [Cu(NH₃)₄]²⁺ in excess NH₄OH.',
    confirmatoryTestSummary: 'Adding BaCl₂ produces an immediate heavy dense white precipitate of BaSO₄, insoluble in dilute HCl.',
    ionicEquations: [
      'Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s) ↓ (Pale Blue Precipitate)',
      'Cu(OH)₂(s) + 4NH₃(aq) → [Cu(NH₃)₄]²⁺(aq) + 2OH⁻(aq) (Deep Royal Azure)',
      'Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s) ↓ (Dense White Insoluble)',
    ],
  },
  mystery_x2: {
    id: 'mystery_x2',
    code: 'SAMPLE-X02',
    displayName: 'Unknown Salt X-02',
    subtitle: 'Rust-Amber Geological Core',
    description: 'Yellow-brown rock weathering precipitate collected from abandoned mine drainage tunnel.',
    badgeColor: 'bg-amber-900/60 text-amber-300 border-amber-500/50',
    trueCation: 'Fe3+',
    trueAnion: 'Cl-',
    trueSaltName: 'Iron(III) Chloride',
    trueFormula: 'FeCl₃',
    fluidColorHex: '#9a3412',
    fluidThreeColor: 0x9a3412,
    flameWavelengthNm: 0,
    flameColorName: 'No Characteristic Flame Color',
    cationGroupName: 'Group III Cation (Precipitates with NH₄OH in NH₄Cl)',
    precipitationBehavior: 'Forms reddish-brown rust gelatinous precipitate of Fe(OH)₃ with NaOH or NH₄OH, completely insoluble in excess.',
    confirmatoryTestSummary: 'Iron(III) has no reliable characteristic flame color; identify the cation from its reddish-brown hydroxide and use AgNO₃ to confirm chloride.',
    ionicEquations: [
      'Fe³⁺(aq) + 3OH⁻(aq) → Fe(OH)₃(s) ↓ (Reddish-Brown Gelatinous)',
      'Ag⁺(aq) + Cl⁻(aq) → AgCl(s) ↓ (Curdy White Precipitate)',
      'AgCl(s) + 2NH₃(aq) → [Ag(NH₃)₂]⁺(aq) + Cl⁻(aq) (Diamminesilver(I))',
    ],
  },
  mystery_x3: {
    id: 'mystery_x3',
    code: 'SAMPLE-X03',
    displayName: 'Unknown Salt X-03',
    subtitle: 'Dense White Radiopaque Powder',
    description: 'Heavy white granular powder sourced from medical diagnostic contrast storage.',
    badgeColor: 'bg-lime-900/60 text-lime-300 border-lime-500/50',
    trueCation: 'Ba2+',
    trueAnion: 'Cl-',
    trueSaltName: 'Barium Chloride',
    trueFormula: 'BaCl₂',
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    flameWavelengthNm: 524.2,
    flameColorName: 'Apple Green',
    cationGroupName: 'Group V Cation (Alkaline Earth Metal)',
    precipitationBehavior: 'Forms heavy dense white BaSO₄ with sulfate ions, completely insoluble in dilute mineral acids.',
    confirmatoryTestSummary: 'Flame test produces characteristic pale apple-green flare (524.2 nm). AgNO₃ forms curdy white AgCl.',
    ionicEquations: [
      'Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s) ↓ (Dense White Insoluble)',
      'Ag⁺(aq) + Cl⁻(aq) → AgCl(s) ↓ (Curdy White)',
    ],
  },
  mystery_x4: {
    id: 'mystery_x4',
    code: 'SAMPLE-X04',
    displayName: 'Unknown Salt X-04',
    subtitle: 'Hygroscopic Mineral Flakes',
    description: 'White crystalline de-icing agent recovered from high-humidity environmental storage.',
    badgeColor: 'bg-red-900/60 text-red-300 border-red-500/50',
    trueCation: 'Ca2+',
    trueAnion: 'Cl-',
    trueSaltName: 'Calcium Chloride',
    trueFormula: 'CaCl₂',
    fluidColorHex: '#f8fafc',
    fluidThreeColor: 0xf8fafc,
    flameWavelengthNm: 622.0,
    flameColorName: 'Brick Red',
    cationGroupName: 'Group V Cation (Alkaline Earth Metal)',
    precipitationBehavior: 'Forms white precipitate with ammonium oxalate or alkali hydroxide (sparingly soluble).',
    confirmatoryTestSummary: 'Flame test gives sharp brick-red coloration with momentary orange-red spectroscopic bands (622.0 nm).',
    ionicEquations: [
      'Ca²⁺(aq) + 2OH⁻(aq) → Ca(OH)₂(s) ↓ (White Sparingly Soluble)',
      'Ag⁺(aq) + Cl⁻(aq) → AgCl(s) ↓ (Curdy White Precipitate)',
    ],
  },
  mystery_x5: {
    id: 'mystery_x5',
    code: 'SAMPLE-X05',
    displayName: 'Unknown Salt X-05',
    subtitle: 'Agricultural Fertilizer Salt',
    description: 'Fine translucent cubic crystals sampled from commercial potash fertilizer shipment.',
    badgeColor: 'bg-purple-900/60 text-purple-300 border-purple-500/50',
    trueCation: 'K+',
    trueAnion: 'Cl-',
    trueSaltName: 'Potassium Chloride',
    trueFormula: 'KCl',
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    flameWavelengthNm: 766.5,
    flameColorName: 'Lilac / Violet',
    cationGroupName: 'Group VI Cation (Alkali Metal)',
    precipitationBehavior: 'Forms no precipitate with standard group reagents (NaOH, NH₄OH, BaCl₂); highly soluble alkali salt.',
    confirmatoryTestSummary: 'Flame test yields subtle lilac / pale violet emission (766.5 nm). AgNO₃ confirms chloride presence.',
    ionicEquations: [
      'Ag⁺(aq) + Cl⁻(aq) → AgCl(s) ↓ (Curdy White)',
      'K⁺ excitation at 766.5 nm (4p → 4s electronic relaxation)',
    ],
  },
};

export interface SaltEvaluationResult {
  score: number; // 0..100
  passed: boolean;
  grade: 'Chief Forensic Chemist' | 'Senior Analytical Chemist' | 'Junior Lab Technician' | 'Remediation Required';
  cationCorrect: boolean;
  anionCorrect: boolean;
  flameCorrect: boolean;
  trueSaltName: string;
  trueFormula: string;
  feedback: string;
  techniqueAnalysis: string;
  chemicalEquations: string[];
}

type CanonicalFlameColor = 'none' | 'green' | 'red' | 'violet' | 'yellow' | 'orange' | 'blue';

function canonicalizeFlameColor(raw: string): CanonicalFlameColor | null {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;

  // Check explicit "no characteristic flame color" patterns first using word boundaries
  // so arbitrary words containing "no" (e.g. "unknown", "monochrome") never false-match.
  if (
    /^(none|n\/a|colorless|colourless)$/.test(normalized) ||
    /\b(no\s+(?:characteristic\s+)?flame(?:\s+colou?r)?|no\s+colou?r|colorless|colourless|clean\s+blue)\b/.test(
      normalized
    )
  ) {
    return 'none';
  }

  if (/\b(emerald|apple|blue-?green|green)\b/.test(normalized)) {
    return 'green';
  }
  if (/\b(brick|crimson|carmine|scarlet|orange-?red|red)\b/.test(normalized)) {
    return 'red';
  }
  if (/\b(lilac|violet|purple|lavender)\b/.test(normalized)) {
    return 'violet';
  }
  if (/\b(golden|gold|yellow|amber)\b/.test(normalized)) {
    return 'yellow';
  }
  if (/\borange\b/.test(normalized)) {
    return 'orange';
  }
  if (/\b(blue|azure)\b/.test(normalized)) {
    return 'blue';
  }

  return null;
}

export function evaluateUnknownSalt(
  sampleId: UnknownSaltId,
  userCation: CationType,
  userAnion: AnionType,
  userFlameColor: string
): SaltEvaluationResult {
  const sample = UNKNOWN_SALTS[sampleId];
  const cationCorrect = userCation === sample.trueCation;
  const anionCorrect = userAnion === sample.trueAnion;

  // Canonicalized flame color match check
  const userCanonicalFlame = canonicalizeFlameColor(userFlameColor);
  const expectedCanonicalFlame = canonicalizeFlameColor(sample.flameColorName);
  const flameCorrect =
    expectedCanonicalFlame !== null && userCanonicalFlame === expectedCanonicalFlame;

  let score = 0;
  if (cationCorrect) score += 45;
  if (anionCorrect) score += 45;
  if (flameCorrect) score += 10;

  const passed = score >= 80;

  let grade: SaltEvaluationResult['grade'] = 'Remediation Required';
  if (score === 100) grade = 'Chief Forensic Chemist';
  else if (score >= 80) grade = 'Senior Analytical Chemist';
  else if (score >= 45) grade = 'Junior Lab Technician';

  let feedback = '';
  if (cationCorrect && anionCorrect) {
    feedback = `Outstanding forensic analysis! Correctly identified ${sample.trueSaltName} (${sample.trueFormula}).`;
  } else if (cationCorrect && !anionCorrect) {
    feedback = `Cation (${sample.trueCation}) confirmed accurately via emission/precipitation, but anion identification was incorrect. Review AgNO₃ and BaCl₂ precipitation tests.`;
  } else if (!cationCorrect && anionCorrect) {
    feedback = `Anion (${sample.trueAnion}) confirmed accurately, but cation was misidentified. Re-examine the characteristic Bunsen flame spectroscopy line.`;
  } else {
    feedback = `Both cation and anion were misidentified. Retest with systematic dropwise NH₄OH and verify flame emission against the calibration reference matrix.`;
  }

  const techniqueAnalysis = passed
    ? 'Excellent analytical protocol execution. Group reagent separations and atomic spectroscopy data were synthesized seamlessly into a definitive stoichiometric identification.'
    : 'Systematic qualitative analysis requires confirming both group precipitation pathways and dry flame excitation spectra before committing to a final diagnosis.';

  return {
    score,
    passed,
    grade,
    cationCorrect,
    anionCorrect,
    flameCorrect,
    trueSaltName: sample.trueSaltName,
    trueFormula: sample.trueFormula,
    feedback,
    techniqueAnalysis,
    chemicalEquations: sample.ionicEquations,
  };
}

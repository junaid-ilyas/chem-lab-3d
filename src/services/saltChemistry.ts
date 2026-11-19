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
    flameHex: '#10b981',
    flameThreeColor: 0x10b981,
    coreHex: '#047857',
    coreThreeColor: 0x047857,
    description: 'Characteristic vivid emerald-green copper emission.',
  },
  'Na+': {
    cation: 'Na+',
    wavelengthNm: 589.0,
    label: 'Intense Golden Yellow (589.0 nm)',
    colorName: 'Golden Yellow',
    flameHex: '#f59e0b',
    flameThreeColor: 0xf59e0b,
    coreHex: '#b45309',
    coreThreeColor: 0xb45309,
    description: 'Extremely persistent atomic D-line doublet emission from sodium excited 3p electrons.',
  },
  'Ba2+': {
    cation: 'Ba2+',
    wavelengthNm: 524.2,
    label: 'Apple Green (524.2 nm)',
    colorName: 'Apple Green',
    flameHex: '#84cc16',
    flameThreeColor: 0x84cc16,
    coreHex: '#4d7c0f',
    coreThreeColor: 0x4d7c0f,
    description: 'Distinctive pale apple-green flare from barium band spectra.',
  },
  'Ca2+': {
    cation: 'Ca2+',
    wavelengthNm: 622.0,
    label: 'Brick Red (622.0 nm)',
    colorName: 'Brick Red',
    flameHex: '#ef4444',
    flameThreeColor: 0xef4444,
    coreHex: '#991b1b',
    coreThreeColor: 0x991b1b,
    description: 'Characteristic brick-red coloration with momentary flashes of orange-red bands.',
  },
  'K+': {
    cation: 'K+',
    wavelengthNm: 766.5,
    label: 'Lilac / Violet (766.5 nm)',
    colorName: 'Lilac Violet',
    flameHex: '#a855f7',
    flameThreeColor: 0xa855f7,
    coreHex: '#6b21a8',
    coreThreeColor: 0x6b21a8,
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
    coreThreeColor: 0xfef3c7,
    description: 'Iron salts have no reliable characteristic flame-test color; occasional sparks are not a diagnostic atomic emission.',
  },
  'Al3+': {
    cation: 'Al3+',
    wavelengthNm: 0,
    label: 'No Flame Color',
    colorName: 'Colorless',
    flameHex: '#38bdf8',
    flameThreeColor: 0x38bdf8,
    coreHex: '#0284c7',
    coreThreeColor: 0x0284c7,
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
    coreThreeColor: 0xf0fdfa,
    description: 'Zinc does not provide a reliable characteristic flame-test color in this educational procedure.',
  },
  'NH4+': {
    cation: 'NH4+',
    wavelengthNm: 0,
    label: 'No Flame Color (Decomposes)',
    colorName: 'Colorless',
    flameHex: '#38bdf8',
    flameThreeColor: 0x38bdf8,
    coreHex: '#0284c7',
    coreThreeColor: 0x0284c7,
    description: 'Ammonium salts thermally dissociate into ammonia and acid vapor with no flame color.',
  },
  'none': {
    cation: 'none',
    wavelengthNm: 0,
    label: 'No Flame Color (Blank Control)',
    colorName: 'None (Clean Blue Flame)',
    flameHex: '#38bdf8',
    flameThreeColor: 0x38bdf8,
    coreHex: '#0284c7',
    coreThreeColor: 0x0284c7,
    description: 'Distilled water blank control contains no metal cations; flame remains unaffected.',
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
    hasEffervescence: false,
    effervescenceGas: undefined,
  };

  let reactionDescription = `Added ${mode === 'dropwise' ? 'dropwise' : 'excess'} ${reagent}`;

  // 0. BLANK / DISTILLED WATER NEGATIVE CONTROL
  if (tube.cation === 'none') {
    reactionDescription = `Added ${mode === 'dropwise' ? 'dropwise' : 'excess'} ${reagent} to distilled water blank. No reaction, precipitate, or effervescence observed (Negative Control).`;
    return { updatedTube: newTube, reactionDescription };
  }

  // 0b. SECONDARY PRECIPITATE DISSOLUTION CYCLES (AgCl + NH4OH, Hydroxides/Carbonates + Dil. HCl)
  const existingFormula = tube.precipitate?.formula;

  // Curdy white AgCl dissolves completely in NH4OH -> [Ag(NH3)2]+
  if (existingFormula === 'AgCl' && reagent === 'NH4OH') {
    newTube.hasPrecipitate = false;
    newTube.precipitate = null;
    newTube.fluidColorHex = '#f1f5f9';
    newTube.fluidThreeColor = 0xf1f5f9;
    reactionDescription =
      'Curdy white AgCl precipitate dissolves completely in NH₄OH forming soluble [Ag(NH₃)₂]⁺ (Confirms Cl⁻)!';
    return { updatedTube: newTube, reactionDescription };
  }

  const alreadyConsumedCarbonate =
    Boolean(tube.carbonateConsumed) ||
    tube.addedReagents.some((r) => r.reagent === 'Dil_HCl' || r.reagent === 'Dil_H2SO4');

  // Dil. HCl / Dil. H2SO4 dissolve basic hydroxides & carbonates, while BaSO4, CaSO4, and AgCl remain insoluble
  if ((reagent === 'Dil_HCl' || reagent === 'Dil_H2SO4') && tube.hasPrecipitate && existingFormula) {
    const acidLabel = reagent === 'Dil_H2SO4' ? 'Dil. H₂SO₄' : 'Dil. HCl';
    if (existingFormula === 'BaSO₄' || existingFormula === 'AgCl' || existingFormula === 'CaSO₄') {
      reactionDescription = `${existingFormula} precipitate remains completely INSOLUBLE in ${acidLabel} (Confirmatory Acid Test).`;
      return { updatedTube: newTube, reactionDescription };
    }
    if (existingFormula === 'BaCO₃' || existingFormula === 'Ag₂CO₃') {
      newTube.carbonateConsumed = true;
      newTube.hasEffervescence = true;
      newTube.effervescenceGas = 'CO₂↑ (Carbon Dioxide)';
      if (reagent === 'Dil_H2SO4' && existingFormula === 'BaCO₃') {
        newTube.hasPrecipitate = true;
        newTube.precipitate = {
          formula: 'BaSO₄',
          name: 'Barium Sulfate',
          colorHex: '#ffffff',
          threeColor: 0xffffff,
          texture: 'dense',
          dissolvesInExcess: false,
        };
        reactionDescription =
          'BaCO₃ reacts briskly with Dil. H₂SO₄, evolving CO₂↑ gas while converting into insoluble dense white BaSO₄ precipitate!';
      } else {
        newTube.hasPrecipitate = false;
        newTube.precipitate = null;
        reactionDescription = `${existingFormula} dissolves briskly in ${acidLabel} with evolution of CO₂↑ gas!`;
      }
      return { updatedTube: newTube, reactionDescription };
    }
    if (existingFormula.includes('(OH)')) {
      newTube.hasPrecipitate = false;
      newTube.precipitate = null;
      if (reagent === 'Dil_H2SO4' && tube.cation === 'Ca2+') {
        newTube.hasPrecipitate = true;
        newTube.precipitate = {
          formula: 'CaSO₄',
          name: 'Calcium Sulfate',
          colorHex: '#f8fafc',
          threeColor: 0xf8fafc,
          texture: 'granular',
          dissolvesInExcess: false,
        };
        newTube.fluidColorHex = '#f8fafc';
        newTube.fluidThreeColor = 0xf8fafc;
        reactionDescription =
          'Ca(OH)₂ neutralizes in Dil. H₂SO₄, leaving a faint white sparingly soluble CaSO₄ precipitate.';
        return { updatedTube: newTube, reactionDescription };
      }
      const baseColorMap: Partial<Record<CationType, { hex: string; three: number }>> = {
        'Cu2+': { hex: '#1d4ed8', three: 0x1d4ed8 },
        'Fe3+': { hex: '#9a3412', three: 0x9a3412 },
      };
      const restored = baseColorMap[tube.cation] || { hex: '#f1f5f9', three: 0xf1f5f9 };
      newTube.fluidColorHex = restored.hex;
      newTube.fluidThreeColor = restored.three;
      reactionDescription = `${existingFormula} hydroxide precipitate dissolves back into clear acidic aqueous solution upon adding ${acidLabel}.`;
      return { updatedTube: newTube, reactionDescription };
    }
  }

  // 1. CARBONATE (CO3_2-) - EFFERVESCENCE DYNAMICS
  if (tube.anion === 'CO3_2-') {
    if (reagent === 'Dil_HCl' || reagent === 'Dil_H2SO4') {
      const acidLabel = reagent === 'Dil_H2SO4' ? 'Dil. H₂SO₄' : 'Dil. HCl';
      if (alreadyConsumedCarbonate) {
        newTube.carbonateConsumed = true;
        newTube.hasEffervescence = false;
        newTube.effervescenceGas = undefined;
        reactionDescription = `No further effervescence with ${acidLabel} — carbonate (CO₃²⁻) has already been neutralized to CO₂↑ by prior acid addition.`;
        return { updatedTube: newTube, reactionDescription };
      }
      newTube.carbonateConsumed = true;
      newTube.hasEffervescence = true;
      newTube.effervescenceGas = 'CO₂↑ (Carbon Dioxide)';
      newTube.hasPrecipitate = false;
      newTube.precipitate = null;
      reactionDescription = `Brisk effervescence with ${acidLabel}! Colorless, odorless CO₂ gas evolves vigorously (CO₃²⁻ + 2H⁺ → CO₂↑ + H₂O), turning lime water milky.`;
      return { updatedTube: newTube, reactionDescription };
    } else if (reagent === 'BaCl2') {
      if (alreadyConsumedCarbonate) {
        reactionDescription =
          'No BaCO₃ precipitate forms with BaCl₂ because CO₃²⁻ was already neutralized to CO₂↑ by prior acid addition.';
        return { updatedTube: newTube, reactionDescription };
      }
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'BaCO₃',
        name: 'Barium Carbonate',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'dense',
        dissolvesInExcess: false,
      };
      reactionDescription = 'Dense white precipitate of BaCO₃ forms, soluble in dilute mineral acids with effervescence.';
    } else if (reagent === 'AgNO3') {
      if (alreadyConsumedCarbonate) {
        reactionDescription =
          'No Ag₂CO₃ precipitate forms with AgNO₃ because CO₃²⁻ was already neutralized to CO₂↑ by prior acid addition.';
        return { updatedTube: newTube, reactionDescription };
      }
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'Ag₂CO₃',
        name: 'Silver Carbonate',
        colorHex: '#fef08a',
        threeColor: 0xfef08a,
        texture: 'granular',
        dissolvesInExcess: false,
      };
      reactionDescription = 'Pale yellowish-white precipitate of Ag₂CO₃ forms.';
    }
  }

  // 2. COPPER (Cu2+)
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

  // 3. IRON (Fe3+)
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
      reactionDescription = 'Forms characteristic reddish-brown rust precipitate of Fe(OH)₃, insoluble in excess alkali.';
    }
  }

  // 4. ALUMINUM (Al3+) - AMPHOTERIC HYDROXIDE & ALUMINATE FORMATION
  else if (tube.cation === 'Al3+') {
    if (reagent === 'NaOH') {
      if (mode === 'dropwise') {
        newTube.hasPrecipitate = true;
        newTube.precipitate = {
          formula: 'Al(OH)₃',
          name: 'Aluminum Hydroxide',
          colorHex: '#f1f5f9',
          threeColor: 0xf1f5f9,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Al(OH)₄]⁻',
          excessProductColorHex: '#e0f2fe',
          excessProductName: 'Tetrahydroxoaluminate(III) Complex',
        };
        newTube.fluidColorHex = '#f1f5f9';
        newTube.fluidThreeColor = 0xf1f5f9;
        reactionDescription = 'White gelatinous precipitate of Al(OH)₃ forms (Al³⁺ + 3OH⁻ → Al(OH)₃↓).';
      } else {
        // Excess NaOH dissolves Al(OH)3 completely!
        newTube.hasPrecipitate = false;
        newTube.precipitate = null;
        newTube.fluidColorHex = '#e0f2fe';
        newTube.fluidThreeColor = 0xe0f2fe;
        reactionDescription = 'Gelatinous precipitate completely dissolves in excess NaOH forming soluble [Al(OH)₄]⁻ (Amphoteric Property)!';
      }
    } else if (reagent === 'NH4OH') {
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'Al(OH)₃',
        name: 'Aluminum Hydroxide',
        colorHex: '#f1f5f9',
        threeColor: 0xf1f5f9,
        texture: 'gelatinous',
        dissolvesInExcess: false,
      };
      newTube.fluidColorHex = '#f1f5f9';
      newTube.fluidThreeColor = 0xf1f5f9;
      reactionDescription = mode === 'dropwise'
        ? 'Dropwise NH₄OH produces white gelatinous Al(OH)₃ precipitate.'
        : 'Al(OH)₃ remains INSOLUBLE in excess NH₄OH (crucial diagnostic distinction from Zn²⁺).';
    }
  }

  // 5. ZINC (Zn2+) - AMPHOTERIC ZINCATE & TETRAAMMINE COMPLEX
  else if (tube.cation === 'Zn2+') {
    if (reagent === 'NaOH') {
      if (mode === 'dropwise') {
        newTube.hasPrecipitate = true;
        newTube.precipitate = {
          formula: 'Zn(OH)₂',
          name: 'Zinc Hydroxide',
          colorHex: '#f8fafc',
          threeColor: 0xf8fafc,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Zn(OH)₄]²⁻',
          excessProductColorHex: '#f1f5f9',
          excessProductName: 'Sodium Zincate Complex',
        };
        newTube.fluidColorHex = '#f8fafc';
        newTube.fluidThreeColor = 0xf8fafc;
        reactionDescription = 'White gelatinous Zn(OH)₂ precipitate forms (Zn²⁺ + 2OH⁻ → Zn(OH)₂↓).';
      } else {
        // Excess NaOH dissolves Zn(OH)2
        newTube.hasPrecipitate = false;
        newTube.precipitate = null;
        newTube.fluidColorHex = '#f1f5f9';
        newTube.fluidThreeColor = 0xf1f5f9;
        reactionDescription = 'Precipitate dissolves readily in excess NaOH forming colorless sodium zincate [Zn(OH)₄]²⁻ (Amphoteric Property)!';
      }
    } else if (reagent === 'NH4OH') {
      if (mode === 'dropwise') {
        newTube.hasPrecipitate = true;
        newTube.precipitate = {
          formula: 'Zn(OH)₂',
          name: 'Zinc Hydroxide',
          colorHex: '#f8fafc',
          threeColor: 0xf8fafc,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Zn(NH₃)₄]²⁺',
          excessProductColorHex: '#f8fafc',
          excessProductName: 'Tetraamminezinc(II) Complex',
        };
        reactionDescription = 'Dropwise NH₄OH yields white gelatinous Zn(OH)₂ precipitate.';
      } else {
        // Excess NH4OH dissolves Zn(OH)2 into tetraamminezinc(II)
        newTube.hasPrecipitate = false;
        newTube.precipitate = null;
        newTube.fluidColorHex = '#f8fafc';
        newTube.fluidThreeColor = 0xf8fafc;
        reactionDescription = 'Precipitate dissolves completely in excess NH₄OH forming clear tetraamminezinc(II) [Zn(NH₃)₄]²⁺!';
      }
    }
  }

  // 6. CALCIUM (Ca2+)
  else if (tube.cation === 'Ca2+') {
    if (reagent === 'NaOH') {
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'Ca(OH)₂',
        name: 'Calcium Hydroxide',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'granular',
        dissolvesInExcess: false,
      };
      reactionDescription = 'White granular precipitate of Ca(OH)₂ forms (sparingly soluble in excess alkali).';
    } else if (reagent === 'Dil_H2SO4') {
      newTube.hasPrecipitate = true;
      newTube.precipitate = {
        formula: 'CaSO₄',
        name: 'Calcium Sulfate',
        colorHex: '#f8fafc',
        threeColor: 0xf8fafc,
        texture: 'granular',
        dissolvesInExcess: false,
      };
      newTube.fluidColorHex = '#f8fafc';
      newTube.fluidThreeColor = 0xf8fafc;
      reactionDescription = 'Faint white precipitate of sparingly soluble CaSO₄ forms with Dil. H₂SO₄ (Ca²⁺ + SO₄²⁻ → CaSO₄↓).';
    }
  }

  // 7. AMMONIUM (NH4+) - AMMONIA GAS EVOLUTION
  else if (tube.cation === 'NH4+') {
    if (reagent === 'NaOH') {
      newTube.hasEffervescence = true;
      newTube.effervescenceGas = 'NH₃↑ (Ammonia Gas)';
      reactionDescription = 'Alkaline reaction with NaOH evolves pungent ammonia gas bubbles (NH₄⁺ + OH⁻ → NH₃↑ + H₂O), turning damp red litmus paper blue.';
    }
  }

  // 8. BARIUM (Ba2+)
  else if (tube.cation === 'Ba2+') {
    if (reagent === 'Dil_H2SO4') {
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
      reactionDescription = 'Immediate dense white BaSO₄ precipitate forms with Dil. H₂SO₄ (Ba²⁺ + SO₄²⁻ → BaSO₄↓), insoluble in dilute mineral acids.';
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
      newTube.fluidColorHex = '#f8fafc';
      newTube.fluidThreeColor = 0xf8fafc;
      reactionDescription = 'Heavy dense white BaSO₄ precipitate forms immediately, insoluble in dilute HCl.';
    }
  }

  // 9. ANION CONFIRMATORY REACTIONS (Sulfate & Chloride)
  if (tube.anion === 'SO4_2-' && reagent === 'BaCl2' && !newTube.hasPrecipitate) {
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
    reactionDescription = 'Dense white BaSO₄ precipitate confirms presence of sulfate (SO₄²⁻) ions.';
  }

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
    reactionDescription = 'Curdy white AgCl precipitate forms, soluble in NH₄OH forming [Ag(NH₃)₂]⁺.';
  }

  if (tube.anion === 'NO3-' && (reagent === 'BaCl2' || reagent === 'AgNO3')) {
    reactionDescription = `No precipitate with ${reagent === 'BaCl2' ? 'BaCl₂' : 'AgNO₃'} (Nitrates are completely water-soluble; confirm via Brown Ring test).`;
  }

  if (tube.anion === 'NO3-' && reagent === 'Dil_H2SO4' && !newTube.hasPrecipitate) {
    reactionDescription =
      'No precipitate with Dil. H₂SO₄. For nitrate (NO₃⁻) confirmation, perform the Brown Ring Test: add freshly prepared FeSO₄(aq) and layer conc. H₂SO₄ along the tube wall to form a brown [Fe(H₂O)₅(NO)]²⁺ ring at the junction.';
  }

  return { updatedTube: newTube, reactionDescription };
}

/**
 * Standard Salt Presets for quick lab swapping & comprehensive flame test verification
 */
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
    description: 'Vivid emerald green flame flare; forms blue Cu(OH)₂ precipitate and BaSO₄.',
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
    description: 'Extremely bright persistent golden yellow flame (quenched by cobalt blue glass).',
  },
  {
    id: 'na2co3',
    name: 'Sodium Carbonate',
    formula: 'Na₂CO₃',
    cation: 'Na+',
    anion: 'CO3_2-',
    fluidColorHex: '#f0fdf4',
    fluidThreeColor: 0xf0fdf4,
    flameColorName: 'Intense Golden Yellow',
    wavelengthNm: 589.0,
    description: 'Brisk effervescence of CO₂↑ with Dil. HCl; intense golden yellow flame.',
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
    description: 'Pale apple-green coloration; forms white BaSO₄ with sulfate.',
  },
  {
    id: 'cacl2',
    name: 'Calcium Chloride',
    formula: 'CaCl₂',
    cation: 'Ca2+',
    anion: 'Cl-',
    fluidColorHex: '#f8fafc',
    fluidThreeColor: 0xf8fafc,
    flameColorName: 'Brick Red',
    wavelengthNm: 622.0,
    description: 'Characteristic brick-red flame emission with momentary orange flashes.',
  },
  {
    id: 'kcl',
    name: 'Potassium Chloride',
    formula: 'KCl',
    cation: 'K+',
    anion: 'Cl-',
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    flameColorName: 'Lilac / Violet',
    wavelengthNm: 766.5,
    description: 'Subtle lilac potassium emission, viewed best through cobalt glass.',
  },
  {
    id: 'fecl3',
    name: 'Iron(III) Chloride',
    formula: 'FeCl₃',
    cation: 'Fe3+',
    anion: 'Cl-',
    fluidColorHex: '#9a3412',
    fluidThreeColor: 0x9a3412,
    flameColorName: 'No Characteristic Color',
    wavelengthNm: 0,
    description: 'Amber/rust solution; no reliable flame color — identify via reddish-brown Fe(OH)₃ and AgCl with AgNO₃.',
  },
  {
    id: 'al2so43',
    name: 'Aluminum Sulfate',
    formula: 'Al₂(SO₄)₃',
    cation: 'Al3+',
    anion: 'SO4_2-',
    fluidColorHex: '#f8fafc',
    fluidThreeColor: 0xf8fafc,
    flameColorName: 'Colorless (No Flame)',
    wavelengthNm: 0,
    description: 'Forms amphoteric Al(OH)₃ soluble in excess NaOH; insoluble in excess NH₄OH.',
  },
  {
    id: 'znso4',
    name: 'Zinc Sulfate',
    formula: 'ZnSO₄',
    cation: 'Zn2+',
    anion: 'SO4_2-',
    fluidColorHex: '#f8fafc',
    fluidThreeColor: 0xf8fafc,
    flameColorName: 'Colorless (No Flame)',
    wavelengthNm: 0,
    description: 'Forms amphoteric Zn(OH)₂ soluble in BOTH excess NaOH and excess NH₄OH.',
  },
  {
    id: 'nh4cl',
    name: 'Ammonium Chloride',
    formula: 'NH₄Cl',
    cation: 'NH4+',
    anion: 'Cl-',
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    flameColorName: 'Decomposes (No Flame)',
    wavelengthNm: 0,
    description: 'Evolves pungent NH₃↑ gas with NaOH; forms curdy white AgCl with AgNO₃.',
  },
  {
    id: 'blank',
    name: 'Distilled Water (Negative Control)',
    formula: 'H₂O',
    cation: 'none',
    anion: 'none',
    fluidColorHex: '#e0f2fe',
    fluidThreeColor: 0xe0f2fe,
    flameColorName: 'None (Clean Blue Flame)',
    wavelengthNm: 0,
    description: 'Blank negative control; no metal cations, Bunsen flame remains clean.',
  },
];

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
      colorHex: '#2563eb',
      threeColor: 0x2563eb,
      texture: 'gelatinous',
      dissolvesInExcess: true,
      excessProductFormula: '[Cu(NH₃)₄]²⁺',
      excessProductName: 'Tetraamminecopper(II) Complex',
    },
    addedReagents: [{ reagent: 'NH4OH', mode: 'dropwise' }],
    isFlameActive: true,
    hasFlameTested: true,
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
    anion: 'Cl-',
    saltName: 'Barium Chloride (BaCl₂)',
    fluidVolumeMl: 4.5,
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    hasPrecipitate: false,
    precipitate: null,
    addedReagents: [],
    isFlameActive: false,
    hasFlameTested: false,
    temperatureC: 25.0,
  },
  {
    id: 4,
    label: 'Tube 4 (Blank / H₂O)',
    cation: 'none',
    anion: 'none',
    saltName: 'Distilled Water (Blank Negative Control)',
    fluidVolumeMl: 4.2,
    fluidColorHex: '#e0f2fe',
    fluidThreeColor: 0xe0f2fe,
    hasPrecipitate: false,
    precipitate: null,
    addedReagents: [],
    isFlameActive: false,
    temperatureC: 25.0,
  },
];

/**
 * Builds dynamic State Verification Ledger & protocol instruction from the active tube
 */
export function buildSaltVerificationLedger(
  tube: TestTubeState,
  isUnknownMode: boolean
): {
  protocolStep: number;
  protocolInstruction: string;
  ledger: Array<{ id: string; label: string; status: 'ok' | 'pnd'; tag: string }>;
} {
  const isBlank = tube.cation === 'none';
  const hasFlame = Boolean(tube.hasFlameTested);
  const hasCationTest = tube.addedReagents.some(
    (r) =>
      r.reagent === 'NaOH' ||
      r.reagent === 'NH4OH' ||
      ((tube.cation === 'Ba2+' || tube.cation === 'Ca2+') && r.reagent === 'Dil_H2SO4')
  );
  const hasAnionTest = tube.addedReagents.some(
    (r) =>
      r.reagent === 'BaCl2' ||
      r.reagent === 'AgNO3' ||
      r.reagent === 'Dil_HCl' ||
      r.reagent === 'Dil_H2SO4'
  );

  const flameProfile = FLAME_EMISSIONS[tube.cation] || FLAME_EMISSIONS['none'];
  const sampleDisplay = isUnknownMode ? 'Unknown Aliquot' : tube.saltName.split(' (')[0];

  const ledger: Array<{ id: string; label: string; status: 'ok' | 'pnd'; tag: string }> = [
    {
      id: '1',
      label: isBlank ? 'Blank H₂O control ready' : `${sampleDisplay} dissolved`,
      status: 'ok',
      tag: '[OK] ✓',
    },
    {
      id: '2',
      label: hasFlame
        ? flameProfile.wavelengthNm > 0
          ? `Flame line: ${flameProfile.wavelengthNm.toFixed(1)} nm`
          : `Flame: ${flameProfile.colorName}`
        : 'Flame spectroscopy test',
      status: hasFlame ? 'ok' : 'pnd',
      tag: hasFlame ? '[OK] ✓' : '[PND] ...',
    },
    {
      id: '3',
      label: isUnknownMode
        ? 'Anion test (HCl / BaCl₂ / AgNO₃)'
        : tube.anion === 'SO4_2-'
        ? 'Confirmatory BaCl₂ (SO₄²⁻)'
        : tube.anion === 'Cl-'
        ? 'Confirmatory AgNO₃ (Cl⁻)'
        : tube.anion === 'CO3_2-'
        ? 'Dil. HCl effervescence (CO₃²⁻)'
        : 'Anion / blank verification',
      status: hasAnionTest ? 'ok' : 'pnd',
      tag: hasAnionTest ? '[OK] ✓' : '[PND] ...',
    },
    {
      id: '4',
      label: isUnknownMode
        ? 'Cation wet test (NaOH / NH₄OH)'
        : tube.precipitate
        ? `Precipitate: ${tube.precipitate.formula}`
        : tube.hasEffervescence
        ? `Gas evolved: ${tube.effervescenceGas?.split(' ')[0] || 'Gas↑'}`
        : 'Cation test (NaOH / NH₄OH)',
      status: hasCationTest ? 'ok' : 'pnd',
      tag: hasCationTest ? '[OK] ✓' : '[PND] ...',
    },
  ];

  const completedCount = (hasFlame ? 1 : 0) + (hasCationTest ? 1 : 0) + (hasAnionTest ? 1 : 0);
  const protocolStep = Math.min(4, 1 + completedCount);

  let protocolInstruction = 'EXECUTE FLAME SPECTROSCOPY & WET REAGENT SCREENING';
  if (isUnknownMode) {
    protocolInstruction =
      completedCount < 3
        ? 'UNKNOWN EXAM: TEST FLAME EMISSION, CATION ALKALI & ANION REAGENTS'
        : 'DIAGNOSIS READY: SUBMIT IDENTIFIED CATION & ANION IN EXAM MODAL';
  } else if (isBlank) {
    protocolInstruction = 'NEGATIVE CONTROL: VERIFY CLEAN BLUE FLAME & ZERO PRECIPITATE';
  } else if (!hasFlame) {
    protocolInstruction = 'STEP 1: RUN FLAME TEST WITH NICHROME WAND TO MEASURE EMISSION LINE';
  } else if (!hasCationTest) {
    protocolInstruction = 'STEP 2: TEST CATION GROUP WITH DROPWISE THEN EXCESS NaOH / NH₄OH';
  } else if (!hasAnionTest) {
    protocolInstruction = 'STEP 3: CONFIRM ANION WITH DIL. HCl, BaCl₂, OR AgNO₃';
  } else {
    protocolInstruction = 'ALL QUALITATIVE TESTS RECORDED · SWITCH TUBE OR LOAD NEXT PRESET';
  }

  return { protocolStep, protocolInstruction, ledger };
}

/**
 * Verification Ledger Items
 */
export const INITIAL_SALT_LEDGER = buildSaltVerificationLedger(INITIAL_TEST_TUBES[0], false).ledger;

/**
 * Reagents and Matrix Table data matching design reference
 */
export const SOLUBILITY_MATRIX_REAGENTS = ['NaOH', 'NH₄OH', 'Dil. HCl', 'BaCl₂', 'AgNO₃'];
export const SOLUBILITY_MATRIX_IONS = ['Cu²⁺', 'Fe³⁺', 'Al³⁺', 'Zn²⁺', 'Ba²⁺', 'Cl⁻', 'SO₄²⁻', 'CO₃²⁻'];

export const MATRIX_CELLS: Record<string, Record<string, '✓' | '-'>> = {
  NaOH: { 'Cu²⁺': '✓', 'Fe³⁺': '✓', 'Al³⁺': '✓', 'Zn²⁺': '✓', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-', 'CO₃²⁻': '-' },
  'NH₄OH': { 'Cu²⁺': '✓', 'Fe³⁺': '✓', 'Al³⁺': '✓', 'Zn²⁺': '✓', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-', 'CO₃²⁻': '-' },
  'Dil. HCl': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Zn²⁺': '-', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-', 'CO₃²⁻': '✓' },
  'BaCl₂': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Zn²⁺': '-', 'Ba²⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '✓', 'CO₃²⁻': '✓' },
  'AgNO₃': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Zn²⁺': '-', 'Ba²⁺': '-', 'Cl⁻': '✓', 'SO₄²⁻': '-', 'CO₃²⁻': '✓' },
};

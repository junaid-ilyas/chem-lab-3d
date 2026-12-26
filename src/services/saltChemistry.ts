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
 * Returns the observed flame emission profile coupled to the Bunsen burner air collar.
 * When in luminous safety mode (airVaneAngleDeg <= 15), yellow carbon soot masks
 * weak cation emissions until the air collar is opened to an oxidizing blue flame.
 */
export function getObservedFlameEmission(
  cation: CationType,
  airVaneAngleDeg = 65
): FlameEmissionProfile {
  const base = FLAME_EMISSIONS[cation] || FLAME_EMISSIONS['none'];
  if (airVaneAngleDeg <= 15) {
    // Only intense Na+ D-line (589 nm) can weakly cut through, still obscured by soot
    return {
      ...base,
      wavelengthNm: 0,
      label: 'Obscured — Luminous Safety Flame (Open Air Collar)',
      colorName: 'Luminous Yellow (Soot Masked)',
      flameHex: '#facc15',
      flameThreeColor: 0xfacc15,
      coreHex: '#ca8a04',
      coreThreeColor: 0xca8a04,
      description:
        'Air collar is closed (safety flame). Luminous yellow carbon soot masks characteristic cation emission lines — open air vane to roaring blue oxidizing flame.',
    };
  }
  return base;
}

function getTubePrecipitates(tube: TestTubeState): PrecipitateInfo[] {
  if (tube.precipitates && tube.precipitates.length > 0) {
    return tube.precipitates.map((p) => ({ ...p }));
  }
  return tube.precipitate ? [{ ...tube.precipitate }] : [];
}

function setTubePrecipitates(tube: TestTubeState, list: PrecipitateInfo[]): void {
  tube.precipitates = list;
  tube.hasPrecipitate = list.length > 0;
  tube.precipitate = list.length > 0 ? list[0] : null;
}

function upsertPrecipitate(list: PrecipitateInfo[], next: PrecipitateInfo): PrecipitateInfo[] {
  const idx = list.findIndex((p) => p.formula === next.formula);
  if (idx >= 0) {
    const copy = [...list];
    copy[idx] = next;
    return copy;
  }
  return [...list, next];
}

function removePrecipitate(list: PrecipitateInfo[], formula: string): PrecipitateInfo[] {
  return list.filter((p) => p.formula !== formula);
}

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
  const prevCounts: Partial<Record<ReagentType, number>> = { ...(tube.reagentCounts ?? {}) };
  if (Object.keys(prevCounts).length === 0 && tube.addedReagents.length > 0) {
    for (const entry of tube.addedReagents) {
      prevCounts[entry.reagent] = (prevCounts[entry.reagent] ?? 0) + (entry.mode === 'excess' ? 3 : 1);
    }
  }
  const nextCount = (prevCounts[reagent] ?? 0) + (mode === 'excess' ? 3 : 1);
  prevCounts[reagent] = nextCount;

  // Repeated dropwise additions naturally escalate into excess stoichiometry at >= 3 aliquots
  const effectiveMode: ReagentAdditionMode =
    mode === 'excess' || nextCount >= 3 ? 'excess' : 'dropwise';
  const escalatedNote =
    mode === 'dropwise' && effectiveMode === 'excess'
      ? ' (cumulative aliquots reached excess)'
      : '';

  let precipitates = getTubePrecipitates(tube);
  const newTube: TestTubeState = {
    ...tube,
    fluidVolumeMl: Math.min(10.0, tube.fluidVolumeMl + (mode === 'dropwise' ? 0.8 : 2.5)),
    addedReagents: [...tube.addedReagents, { reagent, mode: effectiveMode }],
    reagentCounts: prevCounts,
    precipitates,
    hasEffervescence: false,
    effervescenceGas: undefined,
  };

  let reactionDescription = `Added ${effectiveMode === 'dropwise' ? 'dropwise' : 'excess'} ${reagent}${escalatedNote}`;

  // 0. BLANK / DISTILLED WATER NEGATIVE CONTROL
  if (tube.cation === 'none') {
    setTubePrecipitates(newTube, precipitates);
    reactionDescription = `Added ${effectiveMode === 'dropwise' ? 'dropwise' : 'excess'} ${reagent} to distilled water blank. No reaction, precipitate, or effervescence observed (Negative Control).`;
    return { updatedTube: newTube, reactionDescription };
  }

  // 0a. BROWN RING CONFIRMATORY TEST (FeSO4 + conc. H2SO4) for NO3-
  if (reagent === 'BrownRing') {
    setTubePrecipitates(newTube, precipitates);
    if (tube.anion === 'NO3-') {
      newTube.fluidColorHex = '#78350f';
      newTube.fluidThreeColor = 0x78350f;
      reactionDescription =
        'POSITIVE Brown Ring Test! A distinct dark brown [Fe(H₂O)₅(NO)]²⁺ ring forms at the FeSO₄ / conc. H₂SO₄ junction, confirming nitrate (NO₃⁻).';
    } else {
      reactionDescription =
        'Negative Brown Ring Test: no brown [Fe(H₂O)₅(NO)]²⁺ junction ring formed (rules out NO₃⁻).';
    }
    return { updatedTube: newTube, reactionDescription };
  }

  // 0b. SECONDARY PRECIPITATE DISSOLUTION CYCLES (AgCl + NH4OH, Hydroxides/Carbonates + Dil. HCl)
  const hasFormula = (f: string) => precipitates.some((p) => p.formula === f);

  // Curdy white AgCl dissolves completely in NH4OH -> [Ag(NH3)2]+ without erasing insoluble solids like BaSO4
  if (hasFormula('AgCl') && reagent === 'NH4OH') {
    precipitates = removePrecipitate(precipitates, 'AgCl');
    setTubePrecipitates(newTube, precipitates);
    if (precipitates.length === 0) {
      newTube.fluidColorHex = '#f1f5f9';
      newTube.fluidThreeColor = 0xf1f5f9;
    }
    reactionDescription =
      precipitates.length > 0
        ? `Curdy white AgCl dissolves in NH₄OH forming [Ag(NH₃)₂]⁺ while insoluble ${precipitates.map((p) => p.formula).join(', ')} remains!`
        : 'Curdy white AgCl precipitate dissolves completely in NH₄OH forming soluble [Ag(NH₃)₂]⁺ (Confirms Cl⁻)!';
    return { updatedTube: newTube, reactionDescription };
  }

  const alreadyConsumedCarbonate =
    Boolean(tube.carbonateConsumed) ||
    tube.addedReagents.some((r) => r.reagent === 'Dil_HCl' || r.reagent === 'Dil_H2SO4');

  // Dil. HCl / Dil. H2SO4 dissolve basic hydroxides & carbonates, while BaSO4, CaSO4, and AgCl remain insoluble
  if ((reagent === 'Dil_HCl' || reagent === 'Dil_H2SO4') && precipitates.length > 0) {
    const acidLabel = reagent === 'Dil_H2SO4' ? 'Dil. H₂SO₄' : 'Dil. HCl';
    const hasInsoluble =
      hasFormula('BaSO₄') || hasFormula('AgCl') || hasFormula('CaSO₄');
    const carbonatePpt = precipitates.find(
      (p) => p.formula === 'BaCO₃' || p.formula === 'Ag₂CO₃'
    );
    const hydroxidePpt = precipitates.find((p) => p.formula.includes('(OH)'));

    if (carbonatePpt) {
      newTube.carbonateConsumed = true;
      newTube.hasEffervescence = true;
      newTube.effervescenceGas = 'CO₂↑ (Carbon Dioxide)';
      precipitates = removePrecipitate(precipitates, carbonatePpt.formula);
      if (reagent === 'Dil_H2SO4' && carbonatePpt.formula === 'BaCO₃') {
        precipitates = upsertPrecipitate(precipitates, {
          formula: 'BaSO₄',
          name: 'Barium Sulfate',
          colorHex: '#ffffff',
          threeColor: 0xffffff,
          texture: 'dense',
          dissolvesInExcess: false,
        });
        setTubePrecipitates(newTube, precipitates);
        reactionDescription =
          'BaCO₃ reacts briskly with Dil. H₂SO₄, evolving CO₂↑ gas while converting into insoluble dense white BaSO₄ precipitate!';
      } else {
        setTubePrecipitates(newTube, precipitates);
        reactionDescription = `${carbonatePpt.formula} dissolves briskly in ${acidLabel} with evolution of CO₂↑ gas!`;
      }
      return { updatedTube: newTube, reactionDescription };
    }
    if (hydroxidePpt) {
      precipitates = removePrecipitate(precipitates, hydroxidePpt.formula);
      if (reagent === 'Dil_H2SO4' && tube.cation === 'Ca2+') {
        precipitates = upsertPrecipitate(precipitates, {
          formula: 'CaSO₄',
          name: 'Calcium Sulfate',
          colorHex: '#f8fafc',
          threeColor: 0xf8fafc,
          texture: 'granular',
          dissolvesInExcess: false,
        });
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#f8fafc';
        newTube.fluidThreeColor = 0xf8fafc;
        reactionDescription =
          'Ca(OH)₂ neutralizes in Dil. H₂SO₄, leaving a faint white sparingly soluble CaSO₄ precipitate.';
        return { updatedTube: newTube, reactionDescription };
      }
      setTubePrecipitates(newTube, precipitates);
      const baseColorMap: Partial<Record<CationType, { hex: string; three: number }>> = {
        'Cu2+': { hex: '#1d4ed8', three: 0x1d4ed8 },
        'Fe3+': { hex: '#9a3412', three: 0x9a3412 },
      };
      const restored = baseColorMap[tube.cation] || { hex: '#f1f5f9', three: 0xf1f5f9 };
      newTube.fluidColorHex = restored.hex;
      newTube.fluidThreeColor = restored.three;
      reactionDescription =
        precipitates.length > 0
          ? `${hydroxidePpt.formula} dissolves in ${acidLabel}, leaving acid-insoluble ${precipitates.map((p) => p.formula).join(', ')}.`
          : `${hydroxidePpt.formula} hydroxide precipitate dissolves back into clear acidic aqueous solution upon adding ${acidLabel}.`;
      return { updatedTube: newTube, reactionDescription };
    }
    if (hasInsoluble) {
      setTubePrecipitates(newTube, precipitates);
      const insolList = precipitates.map((p) => p.formula).join(', ');
      reactionDescription = `${insolList} precipitate remains completely INSOLUBLE in ${acidLabel} (Confirmatory Acid Test).`;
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
      precipitates = [];
      setTubePrecipitates(newTube, precipitates);
      reactionDescription = `Brisk effervescence with ${acidLabel}! Colorless, odorless CO₂ gas evolves vigorously (CO₃²⁻ + 2H⁺ → CO₂↑ + H₂O), turning lime water milky.`;
      return { updatedTube: newTube, reactionDescription };
    } else if (reagent === 'BaCl2') {
      if (alreadyConsumedCarbonate) {
        reactionDescription =
          'No BaCO₃ precipitate forms with BaCl₂ because CO₃²⁻ was already neutralized to CO₂↑ by prior acid addition.';
        return { updatedTube: newTube, reactionDescription };
      }
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'BaCO₃',
        name: 'Barium Carbonate',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'dense',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      reactionDescription = 'Dense white precipitate of BaCO₃ forms, soluble in dilute mineral acids with effervescence.';
    } else if (reagent === 'AgNO3') {
      if (alreadyConsumedCarbonate) {
        reactionDescription =
          'No Ag₂CO₃ precipitate forms with AgNO₃ because CO₃²⁻ was already neutralized to CO₂↑ by prior acid addition.';
        return { updatedTube: newTube, reactionDescription };
      }
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'Ag₂CO₃',
        name: 'Silver Carbonate',
        colorHex: '#fef08a',
        threeColor: 0xfef08a,
        texture: 'granular',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      reactionDescription = 'Pale yellowish-white precipitate of Ag₂CO₃ forms.';
    }
  }

  // 2. COPPER (Cu2+)
  if (tube.cation === 'Cu2+') {
    if (reagent === 'NaOH') {
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'Cu(OH)₂',
        name: 'Copper(II) Hydroxide',
        colorHex: '#1d4ed8',
        threeColor: 0x1d4ed8,
        texture: 'gelatinous',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      newTube.fluidColorHex = '#1e40af';
      newTube.fluidThreeColor = 0x1e40af;
      reactionDescription = 'Forms gelatinous light blue Cu(OH)₂ precipitate, insoluble in excess NaOH.';
    } else if (reagent === 'NH4OH') {
      if (effectiveMode === 'dropwise') {
        precipitates = upsertPrecipitate(precipitates, {
          formula: 'Cu(OH)₂',
          name: 'Copper(II) Hydroxide',
          colorHex: '#2563eb',
          threeColor: 0x2563eb,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Cu(NH₃)₄]²⁺',
          excessProductColorHex: '#1e3a8a',
          excessProductName: 'Tetraamminecopper(II) Complex',
        });
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#1d4ed8';
        newTube.fluidThreeColor = 0x1d4ed8;
        reactionDescription = 'Dropwise NH₄OH yields a light blue Cu(OH)₂ precipitate.';
      } else {
        // Excess NH4OH dissolves Cu(OH)2 into deep royal blue complex without erasing insoluble solids (e.g. BaSO4)
        precipitates = removePrecipitate(precipitates, 'Cu(OH)₂');
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#0c4a6e';
        newTube.fluidThreeColor = 0x0c4a6e;
        reactionDescription =
          precipitates.length > 0
            ? `Cu(OH)₂ dissolves in excess NH₄OH forming deep azure [Cu(NH₃)₄]²⁺${escalatedNote}; insoluble ${precipitates.map((p) => p.formula).join(', ')} remains!`
            : `Precipitate completely dissolves in excess NH₄OH forming deep inky azure [Cu(NH₃)₄]²⁺ solution!${escalatedNote}`;
      }
    } else if (reagent === 'BaCl2' && tube.anion === 'SO4_2-') {
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'BaSO₄',
        name: 'Barium Sulfate',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'dense',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      reactionDescription = 'White dense BaSO₄ precipitate confirms sulfate (SO₄²⁻) presence.';
    }
  }

  // 3. IRON (Fe3+)
  else if (tube.cation === 'Fe3+') {
    if (reagent === 'NaOH' || reagent === 'NH4OH') {
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'Fe(OH)₃',
        name: 'Iron(III) Hydroxide',
        colorHex: '#7c2d12',
        threeColor: 0x7c2d12,
        texture: 'gelatinous',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      newTube.fluidColorHex = '#9a3412';
      newTube.fluidThreeColor = 0x9a3412;
      reactionDescription = 'Forms characteristic reddish-brown rust precipitate of Fe(OH)₃, insoluble in excess alkali.';
    }
  }

  // 4. ALUMINUM (Al3+) - AMPHOTERIC HYDROXIDE & ALUMINATE FORMATION
  else if (tube.cation === 'Al3+') {
    if (reagent === 'NaOH') {
      if (effectiveMode === 'dropwise') {
        precipitates = upsertPrecipitate(precipitates, {
          formula: 'Al(OH)₃',
          name: 'Aluminum Hydroxide',
          colorHex: '#f1f5f9',
          threeColor: 0xf1f5f9,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Al(OH)₄]⁻',
          excessProductColorHex: '#e0f2fe',
          excessProductName: 'Tetrahydroxoaluminate(III) Complex',
        });
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#f1f5f9';
        newTube.fluidThreeColor = 0xf1f5f9;
        reactionDescription = 'White gelatinous precipitate of Al(OH)₃ forms (Al³⁺ + 3OH⁻ → Al(OH)₃↓).';
      } else {
        // Excess NaOH dissolves Al(OH)3 while preserving insoluble co-precipitates
        precipitates = removePrecipitate(precipitates, 'Al(OH)₃');
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#e0f2fe';
        newTube.fluidThreeColor = 0xe0f2fe;
        reactionDescription = `Gelatinous precipitate completely dissolves in excess NaOH forming soluble [Al(OH)₄]⁻ (Amphoteric Property)!${escalatedNote}`;
      }
    } else if (reagent === 'NH4OH') {
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'Al(OH)₃',
        name: 'Aluminum Hydroxide',
        colorHex: '#f1f5f9',
        threeColor: 0xf1f5f9,
        texture: 'gelatinous',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      newTube.fluidColorHex = '#f1f5f9';
      newTube.fluidThreeColor = 0xf1f5f9;
      reactionDescription = effectiveMode === 'dropwise'
        ? 'Dropwise NH₄OH produces white gelatinous Al(OH)₃ precipitate.'
        : `Al(OH)₃ remains INSOLUBLE in excess NH₄OH (crucial diagnostic distinction from Zn²⁺).${escalatedNote}`;
    }
  }

  // 5. ZINC (Zn2+) - AMPHOTERIC ZINCATE & TETRAAMMINE COMPLEX
  else if (tube.cation === 'Zn2+') {
    if (reagent === 'NaOH') {
      if (effectiveMode === 'dropwise') {
        precipitates = upsertPrecipitate(precipitates, {
          formula: 'Zn(OH)₂',
          name: 'Zinc Hydroxide',
          colorHex: '#f8fafc',
          threeColor: 0xf8fafc,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Zn(OH)₄]²⁻',
          excessProductColorHex: '#f1f5f9',
          excessProductName: 'Sodium Zincate Complex',
        });
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#f8fafc';
        newTube.fluidThreeColor = 0xf8fafc;
        reactionDescription = 'White gelatinous Zn(OH)₂ precipitate forms (Zn²⁺ + 2OH⁻ → Zn(OH)₂↓).';
      } else {
        precipitates = removePrecipitate(precipitates, 'Zn(OH)₂');
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#f1f5f9';
        newTube.fluidThreeColor = 0xf1f5f9;
        reactionDescription = `Precipitate dissolves readily in excess NaOH forming colorless sodium zincate [Zn(OH)₄]²⁻ (Amphoteric Property)!${escalatedNote}`;
      }
    } else if (reagent === 'NH4OH') {
      if (effectiveMode === 'dropwise') {
        precipitates = upsertPrecipitate(precipitates, {
          formula: 'Zn(OH)₂',
          name: 'Zinc Hydroxide',
          colorHex: '#f8fafc',
          threeColor: 0xf8fafc,
          texture: 'gelatinous',
          dissolvesInExcess: true,
          excessProductFormula: '[Zn(NH₃)₄]²⁺',
          excessProductColorHex: '#f8fafc',
          excessProductName: 'Tetraamminezinc(II) Complex',
        });
        setTubePrecipitates(newTube, precipitates);
        reactionDescription = 'Dropwise NH₄OH yields white gelatinous Zn(OH)₂ precipitate.';
      } else {
        precipitates = removePrecipitate(precipitates, 'Zn(OH)₂');
        setTubePrecipitates(newTube, precipitates);
        newTube.fluidColorHex = '#f8fafc';
        newTube.fluidThreeColor = 0xf8fafc;
        reactionDescription = `Precipitate dissolves completely in excess NH₄OH forming clear tetraamminezinc(II) [Zn(NH₃)₄]²⁺!${escalatedNote}`;
      }
    }
  }

  // 6. CALCIUM (Ca2+)
  else if (tube.cation === 'Ca2+') {
    if (reagent === 'NaOH') {
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'Ca(OH)₂',
        name: 'Calcium Hydroxide',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'granular',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      reactionDescription = 'White granular precipitate of Ca(OH)₂ forms (sparingly soluble in excess alkali).';
    } else if (reagent === 'Dil_H2SO4') {
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'CaSO₄',
        name: 'Calcium Sulfate',
        colorHex: '#f8fafc',
        threeColor: 0xf8fafc,
        texture: 'granular',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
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
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'BaSO₄',
        name: 'Barium Sulfate',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'dense',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      newTube.fluidColorHex = '#f8fafc';
      newTube.fluidThreeColor = 0xf8fafc;
      reactionDescription = 'Immediate dense white BaSO₄ precipitate forms with Dil. H₂SO₄ (Ba²⁺ + SO₄²⁻ → BaSO₄↓), insoluble in dilute mineral acids.';
    } else if (reagent === 'BaCl2' && tube.anion === 'SO4_2-') {
      precipitates = upsertPrecipitate(precipitates, {
        formula: 'BaSO₄',
        name: 'Barium Sulfate',
        colorHex: '#ffffff',
        threeColor: 0xffffff,
        texture: 'dense',
        dissolvesInExcess: false,
      });
      setTubePrecipitates(newTube, precipitates);
      newTube.fluidColorHex = '#f8fafc';
      newTube.fluidThreeColor = 0xf8fafc;
      reactionDescription = 'Heavy dense white BaSO₄ precipitate forms immediately, insoluble in dilute HCl.';
    }
  }

  // 9. ANION CONFIRMATORY REACTIONS (Sulfate & Chloride)
  if (tube.anion === 'SO4_2-' && reagent === 'BaCl2' && !precipitates.some((p) => p.formula === 'BaSO₄')) {
    precipitates = upsertPrecipitate(precipitates, {
      formula: 'BaSO₄',
      name: 'Barium Sulfate',
      colorHex: '#ffffff',
      threeColor: 0xffffff,
      texture: 'dense',
      dissolvesInExcess: false,
    });
    setTubePrecipitates(newTube, precipitates);
    newTube.fluidColorHex = '#f8fafc';
    newTube.fluidThreeColor = 0xf8fafc;
    reactionDescription = 'Dense white BaSO₄ precipitate confirms presence of sulfate (SO₄²⁻) ions.';
  }

  if (tube.anion === 'Cl-' && reagent === 'AgNO3') {
    precipitates = upsertPrecipitate(precipitates, {
      formula: 'AgCl',
      name: 'Silver Chloride',
      colorHex: '#f8fafc',
      threeColor: 0xf8fafc,
      texture: 'curdy',
      dissolvesInExcess: true,
      excessProductFormula: '[Ag(NH₃)₂]⁺',
      excessProductName: 'Diamminesilver(I) Complex',
    });
    setTubePrecipitates(newTube, precipitates);
    newTube.fluidColorHex = '#e2e8f0';
    newTube.fluidThreeColor = 0xe2e8f0;
    reactionDescription = 'Curdy white AgCl precipitate forms, soluble in NH₄OH forming [Ag(NH₃)₂]⁺.';
  }

  setTubePrecipitates(newTube, precipitates);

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
    id: 'nano3',
    name: 'Sodium Nitrate',
    formula: 'NaNO₃',
    cation: 'Na+',
    anion: 'NO3-',
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    flameColorName: 'Intense Golden Yellow',
    wavelengthNm: 589.0,
    description: 'Soluble nitrate salt (no BaCl₂/AgNO₃ precipitate); confirm NO₃⁻ via the Brown Ring test (FeSO₄ + conc. H₂SO₄).',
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
      r.reagent === 'Dil_H2SO4' ||
      r.reagent === 'BrownRing'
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
export const SOLUBILITY_MATRIX_REAGENTS = ['NaOH', 'NH₄OH', 'Dil. HCl', 'Dil. H₂SO₄', 'BaCl₂', 'AgNO₃'];
export const SOLUBILITY_MATRIX_IONS = ['Cu²⁺', 'Fe³⁺', 'Al³⁺', 'Zn²⁺', 'Ca²⁺', 'Ba²⁺', 'Na⁺', 'K⁺', 'NH₄⁺', 'Cl⁻', 'SO₄²⁻', 'CO₃²⁻', 'NO₃⁻'];

export const MATRIX_CELLS: Record<string, Record<string, '✓' | '-'>> = {
  NaOH: { 'Cu²⁺': '✓', 'Fe³⁺': '✓', 'Al³⁺': '✓', 'Zn²⁺': '✓', 'Ca²⁺': '✓', 'Ba²⁺': '-', 'Na⁺': '-', 'K⁺': '-', 'NH₄⁺': '✓', 'Cl⁻': '-', 'SO₄²⁻': '-', 'CO₃²⁻': '-', 'NO₃⁻': '-' },
  'NH₄OH': { 'Cu²⁺': '✓', 'Fe³⁺': '✓', 'Al³⁺': '✓', 'Zn²⁺': '✓', 'Ca²⁺': '-', 'Ba²⁺': '-', 'Na⁺': '-', 'K⁺': '-', 'NH₄⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-', 'CO₃²⁻': '-', 'NO₃⁻': '-' },
  'Dil. HCl': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Zn²⁺': '-', 'Ca²⁺': '-', 'Ba²⁺': '-', 'Na⁺': '-', 'K⁺': '-', 'NH₄⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-', 'CO₃²⁻': '✓', 'NO₃⁻': '-' },
  'Dil. H₂SO₄': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Zn²⁺': '-', 'Ca²⁺': '✓', 'Ba²⁺': '✓', 'Na⁺': '-', 'K⁺': '-', 'NH₄⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '-', 'CO₃²⁻': '✓', 'NO₃⁻': '-' },
  'BaCl₂': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Zn²⁺': '-', 'Ca²⁺': '-', 'Ba²⁺': '-', 'Na⁺': '-', 'K⁺': '-', 'NH₄⁺': '-', 'Cl⁻': '-', 'SO₄²⁻': '✓', 'CO₃²⁻': '✓', 'NO₃⁻': '-' },
  'AgNO₃': { 'Cu²⁺': '-', 'Fe³⁺': '-', 'Al³⁺': '-', 'Zn²⁺': '-', 'Ca²⁺': '-', 'Ba²⁺': '-', 'Na⁺': '-', 'K⁺': '-', 'NH₄⁺': '-', 'Cl⁻': '✓', 'SO₄²⁻': '-', 'CO₃²⁻': '✓', 'NO₃⁻': '-' },
};

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  INITIAL_TEST_TUBES,
  MATRIX_CELLS,
  SOLUBILITY_MATRIX_IONS,
  SOLUBILITY_MATRIX_REAGENTS,
  getObservedFlameEmission,
  simulateReagentAddition,
} from './saltChemistry';
import { UNKNOWN_SALTS, evaluateUnknownSalt } from './unknownSalts';
import { TestTubeState } from '../types/salt';

function makeTube(overrides: Partial<TestTubeState>): TestTubeState {
  return {
    id: 99,
    label: 'Test Tube',
    cation: 'Na+',
    anion: 'Cl-',
    saltName: 'Sodium Chloride (NaCl)',
    fluidVolumeMl: 4.5,
    fluidColorHex: '#f1f5f9',
    fluidThreeColor: 0xf1f5f9,
    hasPrecipitate: false,
    precipitate: null,
    addedReagents: [],
    isFlameActive: false,
    hasFlameTested: false,
    temperatureC: 25.0,
    ...overrides,
  };
}

describe('saltChemistry qualitative wet-test reactions', () => {
  it('Dil_H2SO4 precipitates dense white BaSO4 with Ba2+', () => {
    const tube = makeTube({ cation: 'Ba2+', anion: 'Cl-', saltName: 'Barium Chloride (BaCl₂)' });
    const { updatedTube, reactionDescription } = simulateReagentAddition(tube, 'Dil_H2SO4', 'dropwise');

    assert.equal(updatedTube.hasPrecipitate, true);
    assert.equal(updatedTube.precipitate?.formula, 'BaSO₄');
    assert.equal(updatedTube.precipitate?.texture, 'dense');
    assert.equal(updatedTube.precipitate?.dissolvesInExcess, false);
    assert.match(reactionDescription, /BaSO₄/);

    // Subsequent Dil_HCl confirms BaSO4 remains insoluble
    const acidConfirm = simulateReagentAddition(updatedTube, 'Dil_HCl', 'excess');
    assert.equal(acidConfirm.updatedTube.hasPrecipitate, true);
    assert.equal(acidConfirm.updatedTube.precipitate?.formula, 'BaSO₄');
    assert.match(acidConfirm.reactionDescription, /INSOLUBLE/i);
  });

  it('Dil_H2SO4 forms faint white CaSO4 with Ca2+ (and converts Ca(OH)2 to CaSO4)', () => {
    const caTube = makeTube({ cation: 'Ca2+', anion: 'Cl-', saltName: 'Calcium Chloride (CaCl₂)' });
    const direct = simulateReagentAddition(caTube, 'Dil_H2SO4', 'dropwise');

    assert.equal(direct.updatedTube.hasPrecipitate, true);
    assert.equal(direct.updatedTube.precipitate?.formula, 'CaSO₄');
    assert.match(direct.reactionDescription, /faint white/i);

    // Precipitate Ca(OH)2 first, then neutralize with Dil_H2SO4
    const withHydroxide = simulateReagentAddition(caTube, 'NaOH', 'dropwise');
    assert.equal(withHydroxide.updatedTube.precipitate?.formula, 'Ca(OH)₂');

    const neutralized = simulateReagentAddition(withHydroxide.updatedTube, 'Dil_H2SO4', 'excess');
    assert.equal(neutralized.updatedTube.hasPrecipitate, true);
    assert.equal(neutralized.updatedTube.precipitate?.formula, 'CaSO₄');
    assert.match(neutralized.reactionDescription, /CaSO₄/);
  });

  it('Dil_H2SO4 causes CO3^2- effervescence once and sets carbonateConsumed to block repeat effervescence', () => {
    const carbonateTube = makeTube({
      cation: 'Na+',
      anion: 'CO3_2-',
      saltName: 'Sodium Carbonate (Na₂CO₃)',
    });

    const first = simulateReagentAddition(carbonateTube, 'Dil_H2SO4', 'dropwise');
    assert.equal(first.updatedTube.hasEffervescence, true);
    assert.equal(first.updatedTube.carbonateConsumed, true);
    assert.match(first.updatedTube.effervescenceGas ?? '', /CO₂/);
    assert.match(first.reactionDescription, /effervescence/i);

    // Adding Dil_H2SO4 or Dil_HCl again must not cause repeat effervescence
    const second = simulateReagentAddition(first.updatedTube, 'Dil_H2SO4', 'excess');
    assert.equal(second.updatedTube.hasEffervescence, false);
    assert.equal(second.updatedTube.carbonateConsumed, true);
    assert.match(second.reactionDescription, /No further effervescence/i);

    // Adding BaCl2 after acid consumption must not precipitate BaCO3
    const third = simulateReagentAddition(second.updatedTube, 'BaCl2', 'dropwise');
    assert.equal(third.updatedTube.hasPrecipitate, false);
    assert.match(third.reactionDescription, /No BaCO₃ precipitate/i);
  });

  it('Dil_H2SO4 provides Brown Ring confirmatory note for NO3- salts', () => {
    const nitrateTube = makeTube({
      cation: 'Na+',
      anion: 'NO3-',
      saltName: 'Sodium Nitrate (NaNO₃)',
    });

    const { updatedTube, reactionDescription } = simulateReagentAddition(
      nitrateTube,
      'Dil_H2SO4',
      'dropwise'
    );
    assert.equal(updatedTube.hasPrecipitate, false);
    assert.match(reactionDescription, /Brown Ring Test/i);
    assert.match(reactionDescription, /\[Fe\(H₂O\)₅\(NO\)\]²⁺/);
  });

  it('Al(OH)3 dissolves in excess NaOH (amphoteric) but remains insoluble in excess NH4OH', () => {
    const alTube = makeTube({
      cation: 'Al3+',
      anion: 'SO4_2-',
      saltName: 'Aluminum Sulfate (Al₂(SO₄)₃)',
    });

    const dropwiseNaoh = simulateReagentAddition(alTube, 'NaOH', 'dropwise');
    assert.equal(dropwiseNaoh.updatedTube.hasPrecipitate, true);
    assert.equal(dropwiseNaoh.updatedTube.precipitate?.formula, 'Al(OH)₃');

    const excessNaoh = simulateReagentAddition(dropwiseNaoh.updatedTube, 'NaOH', 'excess');
    assert.equal(excessNaoh.updatedTube.hasPrecipitate, false);
    assert.equal(excessNaoh.updatedTube.precipitate, null);
    assert.match(excessNaoh.reactionDescription, /\[Al\(OH\)₄\]⁻/);

    const excessNh4oh = simulateReagentAddition(alTube, 'NH4OH', 'excess');
    assert.equal(excessNh4oh.updatedTube.hasPrecipitate, true);
    assert.equal(excessNh4oh.updatedTube.precipitate?.formula, 'Al(OH)₃');
    assert.match(excessNh4oh.reactionDescription, /INSOLUBLE/i);
  });

  it('Zn(OH)2 dissolves in both excess NaOH and excess NH4OH', () => {
    const znTube = makeTube({
      cation: 'Zn2+',
      anion: 'SO4_2-',
      saltName: 'Zinc Sulfate (ZnSO₄)',
    });

    const dropwiseNaoh = simulateReagentAddition(znTube, 'NaOH', 'dropwise');
    assert.equal(dropwiseNaoh.updatedTube.hasPrecipitate, true);
    assert.equal(dropwiseNaoh.updatedTube.precipitate?.formula, 'Zn(OH)₂');

    const excessNaoh = simulateReagentAddition(dropwiseNaoh.updatedTube, 'NaOH', 'excess');
    assert.equal(excessNaoh.updatedTube.hasPrecipitate, false);
    assert.equal(excessNaoh.updatedTube.precipitate, null);
    assert.match(excessNaoh.reactionDescription, /\[Zn\(OH\)₄\]²⁻/);

    const excessNh4oh = simulateReagentAddition(znTube, 'NH4OH', 'excess');
    assert.equal(excessNh4oh.updatedTube.hasPrecipitate, false);
    assert.equal(excessNh4oh.updatedTube.precipitate, null);
    assert.match(excessNh4oh.reactionDescription, /\[Zn\(NH₃\)₄\]²⁺/);
  });

  it('Cu2+ forms light blue Cu(OH)2 with dropwise NH4OH and dissolves into deep blue [Cu(NH3)4]2+ in excess', () => {
    const cuTube = makeTube({
      cation: 'Cu2+',
      anion: 'SO4_2-',
      saltName: 'Copper(II) Sulfate (CuSO₄)',
    });

    const dropwise = simulateReagentAddition(cuTube, 'NH4OH', 'dropwise');
    assert.equal(dropwise.updatedTube.hasPrecipitate, true);
    assert.equal(dropwise.updatedTube.precipitate?.formula, 'Cu(OH)₂');

    const excess = simulateReagentAddition(dropwise.updatedTube, 'NH4OH', 'excess');
    assert.equal(excess.updatedTube.hasPrecipitate, false);
    assert.equal(excess.updatedTube.precipitate, null);
    assert.equal(excess.updatedTube.fluidColorHex, '#0c4a6e');
    assert.match(excess.reactionDescription, /\[Cu\(NH₃\)₄\]²⁺/);
  });

  it('INITIAL_TEST_TUBES Tube 3 starts as clean aqueous BaCl2 with no precipitate or added reagents', () => {
    const tube3 = INITIAL_TEST_TUBES.find((t) => t.id === 3);
    assert.ok(tube3, 'Tube 3 should exist');
    assert.equal(tube3.cation, 'Ba2+');
    assert.equal(tube3.anion, 'Cl-');
    assert.equal(tube3.hasPrecipitate, false);
    assert.equal(tube3.precipitate, null);
    assert.deepEqual(tube3.addedReagents, []);
  });

  it('tracks multi-precipitate state so excess NH4OH dissolves Cu(OH)2 without erasing BaSO4', () => {
    const cuTube = makeTube({
      cation: 'Cu2+',
      anion: 'SO4_2-',
      saltName: 'Copper(II) Sulfate (CuSO₄)',
    });

    const step1 = simulateReagentAddition(cuTube, 'BaCl2', 'dropwise');
    assert.equal(step1.updatedTube.precipitates?.length, 1);
    assert.equal(step1.updatedTube.precipitates?.[0].formula, 'BaSO₄');

    const step2 = simulateReagentAddition(step1.updatedTube, 'NH4OH', 'dropwise');
    assert.equal(step2.updatedTube.precipitates?.length, 2);

    const step3 = simulateReagentAddition(step2.updatedTube, 'NH4OH', 'excess');
    assert.equal(step3.updatedTube.precipitates?.length, 1);
    assert.equal(step3.updatedTube.precipitates?.[0].formula, 'BaSO₄');
    assert.equal(step3.updatedTube.hasPrecipitate, true);
    assert.equal(step3.updatedTube.fluidColorHex, '#0c4a6e');
    assert.match(step3.reactionDescription, /BaSO₄.*remains/i);
  });

  it('escalates repeated dropwise additions (>= 3) into excess stoichiometry', () => {
    const alTube = makeTube({
      cation: 'Al3+',
      anion: 'SO4_2-',
      saltName: 'Aluminum Sulfate (Al₂(SO₄)₃)',
    });
    const d1 = simulateReagentAddition(alTube, 'NaOH', 'dropwise');
    assert.equal(d1.updatedTube.hasPrecipitate, true);
    const d2 = simulateReagentAddition(d1.updatedTube, 'NaOH', 'dropwise');
    assert.equal(d2.updatedTube.hasPrecipitate, true);
    const d3 = simulateReagentAddition(d2.updatedTube, 'NaOH', 'dropwise');
    assert.equal(d3.updatedTube.hasPrecipitate, false);
    assert.match(d3.reactionDescription, /\[Al\(OH\)₄\]⁻/);
    assert.match(d3.reactionDescription, /cumulative aliquots reached excess/i);
  });

  it('supports Brown Ring test, expanded solubility matrix, Bunsen safety masking, and 8 unknown salts', () => {
    const no3Tube = makeTube({ cation: 'Na+', anion: 'NO3-', saltName: 'Sodium Nitrate (NaNO₃)' });
    const pos = simulateReagentAddition(no3Tube, 'BrownRing', 'dropwise');
    assert.match(pos.reactionDescription, /POSITIVE Brown Ring Test/i);

    const clTube = makeTube({ cation: 'Na+', anion: 'Cl-', saltName: 'Sodium Chloride (NaCl)' });
    const neg = simulateReagentAddition(clTube, 'BrownRing', 'dropwise');
    assert.match(neg.reactionDescription, /Negative Brown Ring Test/i);

    for (const ion of ['Ca²⁺', 'Na⁺', 'K⁺', 'NH₄⁺', 'NO₃⁻']) {
      assert.ok(SOLUBILITY_MATRIX_IONS.includes(ion), `Missing ion ${ion} in matrix`);
    }
    assert.ok(SOLUBILITY_MATRIX_REAGENTS.includes('Dil. H₂SO₄'));
    assert.equal(MATRIX_CELLS['Dil. H₂SO₄']['Ba²⁺'], '✓');
    assert.equal(MATRIX_CELLS['Dil. H₂SO₄']['Ca²⁺'], '✓');

    const masked = getObservedFlameEmission('Cu2+', 10);
    assert.equal(masked.wavelengthNm, 0);
    assert.match(masked.label, /Safety Flame/i);
    const open = getObservedFlameEmission('Cu2+', 65);
    assert.equal(open.wavelengthNm, 515.2);

    const unknownCodes = Object.values(UNKNOWN_SALTS).map((s) => s.code).sort();
    assert.deepEqual(unknownCodes, [
      'SAMPLE-X01',
      'SAMPLE-X02',
      'SAMPLE-X03',
      'SAMPLE-X04',
      'SAMPLE-X05',
      'SAMPLE-X06',
      'SAMPLE-X07',
      'SAMPLE-X08',
    ]);
  });
});

describe('evaluateUnknownSalt canonical flame matching and rubric scoring', () => {
  it('matches "Green" to both Emerald Green (Cu2+) and Apple Green (Ba2+)', () => {
    const cuRes = evaluateUnknownSalt('mystery_x1', 'Cu2+', 'SO4_2-', 'Green');
    assert.equal(cuRes.flameCorrect, true);
    assert.equal(cuRes.score, 100);
    assert.equal(cuRes.grade, 'Chief Forensic Chemist');

    const baRes = evaluateUnknownSalt('mystery_x3', 'Ba2+', 'Cl-', 'Green');
    assert.equal(baRes.flameCorrect, true);
    assert.equal(baRes.score, 100);
  });

  it('matches "Red" to Brick Red (Ca2+)', () => {
    const caRes = evaluateUnknownSalt('mystery_x4', 'Ca2+', 'Cl-', 'Red');
    assert.equal(caRes.flameCorrect, true);
    assert.equal(caRes.score, 100);
    assert.equal(caRes.passed, true);
  });

  it('matches "No Characteristic Flame Color" to Colorless/None without false-matching unrelated words containing "no"', () => {
    for (const validNoFlame of ['Colorless', 'None', 'No Characteristic Flame Color', 'N/A', 'no color']) {
      const res = evaluateUnknownSalt('mystery_x2', 'Fe3+', 'Cl-', validNoFlame);
      assert.equal(res.flameCorrect, true, `Expected "${validNoFlame}" to match Fe3+ no-flame`);
      assert.equal(res.score, 100);
    }

    for (const falsePositive of ['unknown', 'monochrome', 'snow', 'nano', 'dino']) {
      const res = evaluateUnknownSalt('mystery_x2', 'Fe3+', 'Cl-', falsePositive);
      assert.equal(res.flameCorrect, false, `Expected "${falsePositive}" NOT to match no-flame`);
      assert.equal(res.score, 90);
      assert.equal(res.grade, 'Senior Analytical Chemist');
    }
  });
});

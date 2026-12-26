import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SOLUTE_PROFILES,
  INITIAL_CRYSTALLIZATION_STATE,
  calculateMaxSoluteCapacityG,
  calculateTheoreticalYield,
  evaluateCrystallizationPurity,
} from './crystallizationChemistry';
import {
  UNKNOWN_CRYSTALLIZATIONS,
  evaluateUnknownCrystallization,
} from './unknownCrystallizations';
import { CrystallizationSolute, CrystallizationState } from '../types/crystallization';

const ALL_SOLUTES: CrystallizationSolute[] = [
  'copper_sulfate',
  'benzoic_acid',
  'potassium_nitrate',
  'potassium_alum',
];

describe('crystallizationChemistry solubility curves and yield math', () => {
  it('solubility curves increase monotonically with temperature and clamp outside [0, 100] C', () => {
    for (const solute of ALL_SOLUTES) {
      const curve = SOLUTE_PROFILES[solute].solubilityCurve;
      const s0 = curve(0);
      const s25 = curve(25);
      const s60 = curve(60);
      const s100 = curve(100);

      assert.ok(s0 > 0, `${solute} should have positive solubility at 0 C`);
      assert.ok(s0 < s25 && s25 < s60 && s60 < s100, `${solute} solubility must rise with temperature`);
      assert.equal(curve(-25), s0, `${solute} should clamp below 0 C`);
      assert.equal(curve(140), s100, `${solute} should clamp above 100 C`);
    }
  });

  it('calculateMaxSoluteCapacityG scales proportionally with solvent volume', () => {
    const cap50 = calculateMaxSoluteCapacityG('potassium_nitrate', 60, 50);
    const cap100 = calculateMaxSoluteCapacityG('potassium_nitrate', 60, 100);
    assert.ok(Math.abs(cap100 - 2 * cap50) < 1e-9);
  });

  it('calculateTheoreticalYield conserves pure solute mass and never returns negative yield', () => {
    const y = calculateTheoreticalYield('copper_sulfate', 32.0, 82.5, 28.0, 4.0);
    assert.ok(Math.abs(y.pureSoluteMassG - 26.4) < 1e-9);
    assert.ok(y.theoreticalMaxCrystalsG > 0);
    assert.ok(Math.abs(y.theoreticalMaxCrystalsG + y.unrecoverableInSolventG - y.pureSoluteMassG) < 1e-9);

    // Excess solvent at high temp -> 0 theoretical crystal yield (clamped, never negative)
    const zeroYield = calculateTheoreticalYield('copper_sulfate', 5.0, 82.5, 500.0, 90.0);
    assert.equal(zeroYield.theoreticalMaxCrystalsG, 0);
    assert.equal(zeroYield.theoreticalMaxRecoveryPct, 0);
  });
});

describe('evaluateCrystallizationPurity grading and technique rules', () => {
  it('returns Grade D and 0% purity when collectedMassG is 0.00 g', () => {
    const res = evaluateCrystallizationPurity(
      'copper_sulfate',
      'slow_bench',
      true,
      true,
      0.0,
      32.0,
      true,
      0.0
    );

    assert.equal(res.purityPct, 0);
    assert.equal(res.grade, 'D');
    assert.equal(res.crystalHabitRating, 'Amorphous Slurry');
    assert.equal(res.meltingPointObservedC, 0);
    assert.ok(res.feedback.some((f) => /No crystals were collected/i.test(f)));
  });

  it('does not penalize potassium_nitrate (soluble impurity) for skipping hot filtration', () => {
    const skippedHotFilter = evaluateCrystallizationPurity(
      'potassium_nitrate',
      'slow_bench',
      true,
      false,
      18.0,
      30.0,
      true,
      0.0
    );
    const withHotFilter = evaluateCrystallizationPurity(
      'potassium_nitrate',
      'slow_bench',
      true,
      true,
      18.0,
      30.0,
      true,
      0.0
    );

    assert.equal(skippedHotFilter.purityPct, withHotFilter.purityPct);
    assert.equal(skippedHotFilter.grade, 'S');
    assert.ok(skippedHotFilter.purityPct >= 98.0);
    assert.ok(
      skippedHotFilter.feedback.some((f) => /hot gravity filtration is not required/i.test(f))
    );
  });

  it('penalizes insoluble-grit solute for skipping hot filtration and rewards slow cooling + cold wash', () => {
    const optimal = evaluateCrystallizationPurity(
      'copper_sulfate',
      'slow_bench',
      true,
      true,
      18.0,
      32.0,
      true,
      0.0
    );
    const poor = evaluateCrystallizationPurity(
      'copper_sulfate',
      'ice_bath',
      false,
      false,
      18.0,
      32.0,
      false,
      0.0
    );

    assert.ok(optimal.purityPct >= 98.0);
    assert.equal(optimal.grade, 'S');
    assert.equal(optimal.crystalHabitRating, 'Pristine Gem-Quality');

    assert.ok(poor.purityPct < optimal.purityPct - 15);
    assert.ok(poor.feedback.some((f) => /Insoluble particulates/i.test(f)));
    assert.equal(optimal.verificationMode, 'hydrate_assay');
    // Insoluble grit does NOT depress inorganic hydrate melting point
    assert.equal(poor.meltingPointObservedC, optimal.meltingPointObservedC);
  });

  it('fits benzoic_acid and potassium_alum curves to CRC values and models NaCl co-crystallization below 17 mL', () => {
    const ba = SOLUTE_PROFILES.benzoic_acid.solubilityCurve;
    assert.ok(Math.abs(ba(0) - 0.17) < 0.01);
    assert.ok(Math.abs(ba(20) - 0.29) < 0.01);
    assert.ok(ba(95) >= 6.7 && ba(100) <= 6.85);

    const alum = SOLUTE_PROFILES.potassium_alum.solubilityCurve;
    assert.ok(Math.abs(alum(0) - 5.7) < 0.05);
    assert.ok(Math.abs(alum(20) - 11.4) < 0.05);

    const baRes = evaluateCrystallizationPurity(
      'benzoic_acid',
      'ice_bath',
      false,
      false,
      3.0,
      5.0,
      false,
      0.0
    );
    assert.equal(baRes.verificationMode, 'capillary_mp');
    assert.ok(baRes.meltingPointObservedC < SOLUTE_PROFILES.benzoic_acid.meltingPointPureC);

    // Insoluble charcoal grit alone (slow cooling + seed + cold wash, hot filter skipped vs performed)
    // must NOT depress benzoic acid's capillary melting point
    const baFiltered = evaluateCrystallizationPurity('benzoic_acid', 'slow_bench', true, true, 3.0, 5.0, true, 0.0);
    const baUnfiltered = evaluateCrystallizationPurity('benzoic_acid', 'slow_bench', true, false, 3.0, 5.0, true, 0.0);
    assert.equal(baUnfiltered.meltingPointObservedC, baFiltered.meltingPointObservedC);

    // KNO3 with 30g crude (80% pure -> 6g NaCl impurity): below 16.8 mL, NaCl exceeds 35.7 g/100 mL at 0 C
    const safeVol = evaluateCrystallizationPurity(
      'potassium_nitrate',
      'slow_bench',
      true,
      false,
      18.0,
      30.0,
      true,
      0.0,
      25.0
    );
    assert.equal(safeVol.coCrystallizedImpurityG, 0);

    const overBoiled = evaluateCrystallizationPurity(
      'potassium_nitrate',
      'slow_bench',
      true,
      false,
      18.0,
      30.0,
      true,
      0.0,
      12.0
    );
    assert.ok(overBoiled.coCrystallizedImpurityG > 1.5);
    assert.ok(overBoiled.purityPct < safeVol.purityPct);
    assert.ok(overBoiled.feedback.some((f) => /co-crystallize/i.test(f)));
  });
});

describe('unknownCrystallizations CRYST-X1..X3 50/30/20 grading', () => {
  it('defines CRYST-X1..X3 with blind display names', () => {
    const entries = Object.values(UNKNOWN_CRYSTALLIZATIONS);
    assert.deepEqual(
      entries.map((e) => e.code).sort(),
      ['CRYST-X1', 'CRYST-X2', 'CRYST-X3']
    );
    for (const entry of entries) {
      assert.doesNotMatch(entry.displayName, /Copper|Potassium|Benzoic/i);
    }
  });

  it('awards 50/30/20 points for accurate identification, high purity, and strong recovery yield', () => {
    const sample = UNKNOWN_CRYSTALLIZATIONS.cryst_x1;
    const optimalState: CrystallizationState = {
      ...INITIAL_CRYSTALLIZATION_STATE,
      solute: sample.trueSolute,
      crudeMassG: sample.crudeMassG,
      solventVolumeMl: sample.initialSolventMl,
      temperatureC: 4.0,
      minTempReachedC: 4.0,
      coolingMode: 'slow_bench',
      hasSeedCrystal: true,
      isHotFiltered: true,
      hasColdWash: true,
      collectedCrystalMassG: 18.5,
      crystallizedMassG: 18.5,
      hotFilterLossG: 0,
    };

    const perfect = evaluateUnknownCrystallization('cryst_x1', 'copper_sulfate', optimalState);
    assert.equal(perfect.identificationCorrect, true);
    assert.equal(perfect.identificationScore, 50);
    assert.equal(perfect.purityScore, 30);
    assert.equal(perfect.yieldScore, 20);
    assert.equal(perfect.score, 100);
    assert.equal(perfect.passed, true);
    assert.equal(perfect.grade, 'Master Recrystallization Analyst');

    // Wrong identification loses all 50 identification pts and cannot pass
    const wrongId = evaluateUnknownCrystallization('cryst_x1', 'benzoic_acid', optimalState);
    assert.equal(wrongId.identificationCorrect, false);
    assert.equal(wrongId.identificationScore, 0);
    assert.equal(wrongId.score, 50);
    assert.equal(wrongId.passed, false);

    // Correct ID with 0 g collected gets 50/0/0 and fails
    const emptyYieldState: CrystallizationState = {
      ...optimalState,
      collectedCrystalMassG: 0,
      crystallizedMassG: 0,
    };
    const noCrystals = evaluateUnknownCrystallization('cryst_x2', 'potassium_nitrate', {
      ...emptyYieldState,
      solute: 'potassium_nitrate',
      crudeMassG: UNKNOWN_CRYSTALLIZATIONS.cryst_x2.crudeMassG,
    });
    assert.equal(noCrystals.identificationScore, 50);
    assert.equal(noCrystals.purityScore, 0);
    assert.equal(noCrystals.yieldScore, 0);
    assert.equal(noCrystals.score, 50);
    assert.equal(noCrystals.passed, false);
  });
});

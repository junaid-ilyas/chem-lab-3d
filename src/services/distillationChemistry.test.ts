import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ATM_PRESSURE_MMHG,
  BINARY_MIXTURES,
  INITIAL_DISTILLATION_STATE,
  advanceDistillationPhysics,
  antoineVaporPressureMmHg,
  computeActivityCoefficients,
  computeMixtureMolarVolume,
  createInitialDistillationState,
  solveOverheadStageVle,
  solveSingleStageVle,
} from './distillationChemistry';
import {
  UNKNOWN_DISTILLATIONS,
  evaluateUnknownDistillation,
} from './unknownDistillations';

describe('distillationChemistry VLE, Antoine, Margules, and azeotrope physics', () => {
  it('Antoine equation yields ~760 mmHg at pure component boiling points', () => {
    for (const mixture of Object.values(BINARY_MIXTURES)) {
      const pVol = antoineVaporPressureMmHg(mixture.volatile.antoine, mixture.volatile.bpC);
      const pLess = antoineVaporPressureMmHg(mixture.lessVolatile.antoine, mixture.lessVolatile.bpC);
      assert.ok(
        Math.abs(pVol - ATM_PRESSURE_MMHG) < 12,
        `${mixture.volatile.name} vapor pressure at bp should be ~760 mmHg (got ${pVol.toFixed(1)})`
      );
      assert.ok(
        Math.abs(pLess - ATM_PRESSURE_MMHG) < 12,
        `${mixture.lessVolatile.name} vapor pressure at bp should be ~760 mmHg (got ${pLess.toFixed(1)})`
      );
    }
  });

  it('3-suffix Margules activity coefficients equal 1 at pure limits and reproduce EtOH-H2O azeotrope (~78.15 C)', () => {
    const etohWater = BINARY_MIXTURES.ethanol_water;

    const pure1 = computeActivityCoefficients(etohWater, 1);
    const pure2 = computeActivityCoefficients(etohWater, 0);
    assert.ok(Math.abs(pure1.gamma1 - 1) < 1e-9);
    assert.ok(Math.abs(pure2.gamma2 - 1) < 1e-9);

    const mid = computeActivityCoefficients(etohWater, 0.5);
    assert.ok(mid.gamma1 > 1 && mid.gamma2 > 1, 'EtOH-H2O exhibits positive deviation from Raoult law');

    // Minimum-boiling azeotrope cleanly at x1 = 0.894 +/- 0.003, T = 78.15 +/- 0.08 C (< pure ethanol 78.37 C)
    const azeo = solveSingleStageVle('ethanol_water', 0.894);
    assert.ok(
      Math.abs(azeo.bubbleTempC - 78.15) < 0.08,
      `Expected EtOH-H2O azeotrope at 78.15 +/- 0.08 C, got ${azeo.bubbleTempC.toFixed(3)} C`
    );
    assert.ok(
      azeo.bubbleTempC < etohWater.volatile.bpC,
      'Azeotrope boiling point must be below pure ethanol boiling point'
    );
    assert.ok(
      Math.abs(azeo.y1 - 0.894) < 0.003,
      `At azeotrope y1 should equal x1 (0.894 +/- 0.003), got ${azeo.y1.toFixed(5)}`
    );

    // 5-stage fractional column enriches ethanol toward the azeotrope ceiling, never reaching pure 1.0 ethanol
    const simple35 = solveOverheadStageVle('ethanol_water', 0.35, 'simple');
    const frac35 = solveOverheadStageVle('ethanol_water', 0.35, 'fractional');
    assert.ok(
      frac35.overheadY1 > simple35.overheadY1 && frac35.overheadY1 < 0.92,
      `Expected fractional EtOH overheadY1 between ${simple35.overheadY1.toFixed(4)} and 0.92, got ${frac35.overheadY1.toFixed(4)}`
    );
    const frac85 = solveOverheadStageVle('ethanol_water', 0.85, 'fractional');
    assert.ok(
      frac85.overheadY1 >= 0.84 && frac85.overheadY1 < 0.92,
      `Expected fractional EtOH at x1=0.85 to stall at azeotropic ceiling (<0.92), got ${frac85.overheadY1.toFixed(4)}`
    );
    assert.ok(Math.abs(frac85.headTempC - 78.15) < 0.5);
  });

  it('computes overhead vapor dew-point headTempC accurately for simple vs fractional columns', () => {
    const simple = solveOverheadStageVle('acetone_water', 0.5, 'simple');
    const fractional = solveOverheadStageVle('acetone_water', 0.5, 'fractional');

    // Simple 1-stage: vapor leaves pot at pot bubble point (which is its dew point)
    assert.equal(simple.headTempC, simple.potBubbleTempC);

    // Fractional 5-stage: overhead vapor is richer in volatile acetone and condenses at a lower dew point
    assert.ok(fractional.overheadY1 > simple.overheadY1);
    assert.ok(fractional.headTempC < fractional.potBubbleTempC);
    assert.ok(fractional.headTempC >= BINARY_MIXTURES.acetone_water.volatile.bpC - 0.5);
  });

  it('higher finite reflux ratio R yields strictly higher overhead volatile purity and slower takeoff rate', () => {
    assert.equal(INITIAL_DISTILLATION_STATE.refluxRatio, 3.0);

    for (const mixtureId of ['acetone_water', 'hexane_toluene'] as const) {
      const simple = solveOverheadStageVle(mixtureId, 0.35, 'simple', 8.0);
      const lowR = solveOverheadStageVle(mixtureId, 0.35, 'fractional', 0.5);
      const midR = solveOverheadStageVle(mixtureId, 0.35, 'fractional', 3.0);
      const highR = solveOverheadStageVle(mixtureId, 0.35, 'fractional', 8.0);

      assert.ok(
        lowR.overheadY1 > simple.overheadY1,
        `${mixtureId}: fractional R=0.5 (${lowR.overheadY1.toFixed(4)}) should exceed simple (${simple.overheadY1.toFixed(4)})`
      );
      assert.ok(
        midR.overheadY1 > lowR.overheadY1,
        `${mixtureId}: R=3.0 (${midR.overheadY1.toFixed(4)}) should exceed R=0.5 (${lowR.overheadY1.toFixed(4)})`
      );
      assert.ok(
        highR.overheadY1 > midR.overheadY1,
        `${mixtureId}: R=8.0 (${highR.overheadY1.toFixed(4)}) should exceed R=3.0 (${midR.overheadY1.toFixed(4)})`
      );
      assert.ok(
        highR.headTempC < lowR.headTempC,
        `${mixtureId}: higher R should condense at lower dew-point headTempC`
      );
    }

    // Verify lower R gives faster takeoff rate 1 / (1 + 0.18 * R) when boiling
    const baseBoiling = {
      ...createInitialDistillationState('acetone_water', 'fractional', 0.5, 50.0),
      hasBoilingChips: true,
      isCondenserWaterOn: true,
      heaterPowerPct: 80,
      potTempC: 65,
      vaporFrontProgress: 1.0,
      isBoiling: true,
    };
    const fastTakeoff = advanceDistillationPhysics({ ...baseBoiling, refluxRatio: 0.5 }, 0.2);
    const slowTakeoff = advanceDistillationPhysics({ ...baseBoiling, refluxRatio: 8.0 }, 0.2);
    assert.ok(
      fastTakeoff.condensateFlowRateMlPerSec > slowTakeoff.condensateFlowRateMlPerSec,
      `Expected R=0.5 flow (${fastTakeoff.condensateFlowRateMlPerSec.toFixed(3)}) > R=8.0 flow (${slowTakeoff.condensateFlowRateMlPerSec.toFixed(3)})`
    );
  });

  it('conserves volume and volatile moles during mole-weighted Rayleigh distillation and triggers dry-boil interlock', () => {
    let state = createInitialDistillationState('acetone_water', 'fractional', 0.5, 50.0);
    state = {
      ...state,
      hasBoilingChips: true,
      isCondenserWaterOn: true,
      heaterPowerPct: 80,
      activeReceiver: 'forerun',
    };

    const initMolarVol = computeMixtureMolarVolume('acetone_water', state.initialVolatileMoleFrac);
    const initTotalMoles = state.initialChargeMl / initMolarVol;
    const initVolatileMoles = initTotalMoles * state.initialVolatileMoleFrac;

    // Advance physics until ~15 mL distilled, switching to heart cut after 4 mL
    for (let i = 0; i < 400; i++) {
      if (state.totalDistilledMl >= 4.0 && state.activeReceiver === 'forerun') {
        state = { ...state, activeReceiver: 'heart' };
      }
      state = advanceDistillationPhysics(state, 0.25);
      if (state.totalDistilledMl >= 15.0) break;
    }

    assert.ok(state.totalDistilledMl >= 14.5, 'Should distill at least 14.5 mL');
    assert.ok(state.potVolatileMoleFrac < 0.5, 'Pot should deplete in more-volatile acetone');
    assert.ok(state.receivers.heart.volumeMl > 5.0, 'Heart receiver should accumulate condensate');
    assert.ok(state.receivers.heart.volatileMoleFrac > 0.85, 'Fractional heart cut should be highly enriched');

    // Volume conservation: pot + distilled == initial charge
    assert.ok(
      Math.abs(state.potVolumeMl + state.totalDistilledMl - state.initialChargeMl) < 1e-6
    );

    // Mole-weighted volatile conservation across pot + all receiver cuts
    const potMoles =
      state.potVolumeMl / computeMixtureMolarVolume('acetone_water', state.potVolatileMoleFrac);
    let volatileMolesAfter = potMoles * state.potVolatileMoleFrac;
    for (const cut of Object.values(state.receivers)) {
      if (cut.volumeMl > 0) {
        const cutMoles = cut.volumeMl / computeMixtureMolarVolume('acetone_water', cut.volatileMoleFrac);
        volatileMolesAfter += cutMoles * cut.volatileMoleFrac;
      }
    }
    const relativeMoleError = Math.abs(volatileMolesAfter - initVolatileMoles) / initVolatileMoles;
    assert.ok(
      relativeMoleError < 0.0005,
      `Volatile moles should be conserved within 0.05% (got ${(relativeMoleError * 100).toFixed(6)}%)`
    );

    // Dry-boil safety interlock at <= 6.0 mL pot heel
    const nearDry = advanceDistillationPhysics({ ...state, potVolumeMl: 6.0, heaterPowerPct: 70 }, 0.25);
    assert.equal(nearDry.isDrySafeStop, true);
    assert.equal(nearDry.heaterPowerPct, 0);
    assert.equal(nearDry.isBoiling, false);
  });
});

describe('unknownDistillations blind display names and evaluation rubric', () => {
  it('exposes blind displayName strings that do not leak component identities', () => {
    const samples = Object.values(UNKNOWN_DISTILLATIONS);
    assert.deepEqual(
      samples.map((s) => s.code).sort(),
      ['DIST-X1', 'DIST-X2', 'DIST-X3']
    );
    for (const s of samples) {
      assert.doesNotMatch(s.displayName, /Acetone|Ethanol|Hexane|Toluene|Methanol|Water/i);
    }
  });

  it('scores 40/35/25 rubric, applies safety penalties, and validates submission bounds', () => {
    const baseState = createInitialDistillationState('acetone_water', 'fractional', 0.42, 50.0);
    const goodState = {
      ...baseState,
      hasBoilingChips: true,
      isCondenserWaterOn: true,
      receivers: {
        ...baseState.receivers,
        heart: {
          ...baseState.receivers.heart,
          volumeMl: 10.0,
          volatileMoleFrac: 0.94,
        },
      },
    };

    const perfect = evaluateUnknownDistillation('unknown_d1', 'acetone_water', 42, goodState);
    assert.equal(perfect.systemCorrect, true);
    assert.equal(perfect.compositionPoints, 35);
    assert.equal(perfect.separationPoints, 25);
    assert.equal(perfect.score, 100);
    assert.equal(perfect.passed, true);
    assert.equal(perfect.grade, 'Distinction (Analytical Grade)');

    // Safety penalties: vapor loss > 1.0 (-5) and bumping > 0 (-4) -> 91
    const penalized = evaluateUnknownDistillation('unknown_d1', 'acetone_water', 42, {
      ...goodState,
      uncondensedVaporLossMl: 1.5,
      bumpingEvents: 1,
    });
    assert.equal(penalized.score, 91);

    // Wrong mixture loses 40 system pts
    const wrongSystem = evaluateUnknownDistillation('unknown_d1', 'ethanol_water', 42, goodState);
    assert.equal(wrongSystem.systemCorrect, false);
    assert.equal(wrongSystem.score, 60);
    assert.equal(wrongSystem.passed, false);

    // Out-of-bounds percentage rejected by Zod schema
    assert.throws(() => evaluateUnknownDistillation('unknown_d1', 'acetone_water', 0, goodState));
    assert.throws(() => evaluateUnknownDistillation('unknown_d1', 'acetone_water', 100, goodState));
  });

  it('allows DIST-X2 (ethanol_water azeotrope) to earn 100/100 via N=5 high-reflux heart-cutting while keeping simple distillation below full credit', () => {
    const sample = UNKNOWN_DISTILLATIONS.unknown_d2;

    // Simulate fractional N=5 high-reflux run (R=8.0) on DIST-X2
    let fracState = createInitialDistillationState(
      sample.trueMixtureId,
      'fractional',
      sample.trueInitialVolatileMoleFrac,
      sample.initialChargeMl,
      8.0
    );
    fracState = {
      ...fracState,
      hasBoilingChips: true,
      isCondenserWaterOn: true,
      heaterPowerPct: 80,
      activeReceiver: 'forerun',
    };

    for (let i = 0; i < 1200; i++) {
      if (fracState.totalDistilledMl >= 2.0 && fracState.totalDistilledMl < 10.0) {
        fracState = { ...fracState, activeReceiver: 'heart' };
      } else if (fracState.totalDistilledMl >= 10.0) {
        fracState = { ...fracState, activeReceiver: 'tail' };
        break;
      }
      fracState = advanceDistillationPhysics(fracState, 0.25);
    }

    const fracEval = evaluateUnknownDistillation('unknown_d2', 'ethanol_water', 35, fracState);
    assert.equal(fracEval.separationPoints, 25);
    assert.equal(fracEval.score, 100);
    assert.equal(fracEval.grade, 'Distinction (Analytical Grade)');

    // Simulate simple N=1 run on DIST-X2: should NOT earn full 25/25 separation points
    let simpleState = createInitialDistillationState(
      sample.trueMixtureId,
      'simple',
      sample.trueInitialVolatileMoleFrac,
      sample.initialChargeMl
    );
    simpleState = {
      ...simpleState,
      hasBoilingChips: true,
      isCondenserWaterOn: true,
      heaterPowerPct: 80,
      activeReceiver: 'forerun',
    };
    for (let i = 0; i < 1200; i++) {
      if (simpleState.totalDistilledMl >= 2.0 && simpleState.totalDistilledMl < 10.0) {
        simpleState = { ...simpleState, activeReceiver: 'heart' };
      } else if (simpleState.totalDistilledMl >= 10.0) {
        break;
      }
      simpleState = advanceDistillationPhysics(simpleState, 0.25);
    }

    const simpleEval = evaluateUnknownDistillation('unknown_d2', 'ethanol_water', 35, simpleState);
    assert.ok(
      simpleEval.separationPoints < 25,
      `Simple distillation on DIST-X2 should not earn full 25 separation pts (got ${simpleEval.separationPoints})`
    );
  });
});

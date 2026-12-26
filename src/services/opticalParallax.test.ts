import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  APPARENT_ERROR_COEFFICIENT,
  REAR_TICK_SHIFT_FACTOR,
  calculateParallax,
} from './opticalParallax';

describe('opticalParallax calculateParallax', () => {
  it('returns zero error and aligned status at 0.0 degrees', () => {
    const res = calculateParallax(25.0, 0.0);

    assert.equal(res.viewingAngleDeg, 0);
    assert.equal(res.isAligned, true);
    assert.equal(res.alignmentStatus, 'aligned');
    assert.equal(res.apparentVolumeErrorMl === 0, true);
    assert.equal(res.apparentReadingMl, 25.0);
    assert.equal(res.rearTickShiftPx === 0, true);
    assert.equal(res.meniscusYShiftPx === 0, true);
  });

  it('respects the +/-0.35 degree alignment tolerance boundary', () => {
    assert.equal(calculateParallax(25.0, 0.35).isAligned, true);
    assert.equal(calculateParallax(25.0, -0.35).isAligned, true);
    assert.equal(calculateParallax(25.0, 0.35).alignmentStatus, 'aligned');

    assert.equal(calculateParallax(25.0, 0.36).isAligned, false);
    assert.equal(calculateParallax(25.0, 0.36).alignmentStatus, 'gazing_down');
    assert.equal(calculateParallax(25.0, -0.36).isAligned, false);
    assert.equal(calculateParallax(25.0, -0.36).alignmentStatus, 'gazing_up');
  });

  it('produces opposite signed parallax errors and pixel shifts for above vs below eye level', () => {
    const down = calculateParallax(25.0, 2.5);
    const up = calculateParallax(25.0, -2.5);

    const expectedMag = Math.round(2.5 * APPARENT_ERROR_COEFFICIENT * 100) / 100;

    // Looking downward (+angle) reads artificially LOW (negative error)
    assert.equal(down.alignmentStatus, 'gazing_down');
    assert.equal(down.apparentVolumeErrorMl, -expectedMag);
    assert.ok(down.apparentReadingMl < 25.0);
    assert.equal(down.rearTickShiftPx, 2.5 * REAR_TICK_SHIFT_FACTOR);
    assert.ok(down.meniscusYShiftPx < 0);

    // Looking upward (-angle) reads artificially HIGH (positive error)
    assert.equal(up.alignmentStatus, 'gazing_up');
    assert.equal(up.apparentVolumeErrorMl, expectedMag);
    assert.ok(up.apparentReadingMl > 25.0);
    assert.equal(up.rearTickShiftPx, -2.5 * REAR_TICK_SHIFT_FACTOR);
    assert.ok(up.meniscusYShiftPx > 0);

    // Exact antisymmetry
    assert.equal(down.apparentVolumeErrorMl, -up.apparentVolumeErrorMl);
    assert.equal(down.rearTickShiftPx, -up.rearTickShiftPx);
    assert.equal(down.meniscusYShiftPx, -up.meniscusYShiftPx);
  });

  it('clamps viewing angle to [-5.0, +5.0] degrees and apparent reading to [0, 50] mL', () => {
    const extremeDown = calculateParallax(25.0, 12.0);
    const maxDown = calculateParallax(25.0, 5.0);
    assert.equal(extremeDown.viewingAngleDeg, 5.0);
    assert.equal(extremeDown.apparentVolumeErrorMl, maxDown.apparentVolumeErrorMl);
    assert.equal(extremeDown.rearTickShiftPx, maxDown.rearTickShiftPx);

    const extremeUp = calculateParallax(25.0, -18.0);
    const maxUp = calculateParallax(25.0, -5.0);
    assert.equal(extremeUp.viewingAngleDeg, -5.0);
    assert.equal(extremeUp.apparentVolumeErrorMl, maxUp.apparentVolumeErrorMl);

    // Reading bounds [0, 50] mL
    const floorClamped = calculateParallax(0.02, 5.0);
    assert.equal(floorClamped.apparentReadingMl, 0);

    const ceilClamped = calculateParallax(49.98, -5.0);
    assert.equal(ceilClamped.apparentReadingMl, 50);
  });

  it('produces non-zero apparent reading bias above the 1.5 degree integrity penalty threshold', () => {
    const withinSafeDispense = calculateParallax(25.0, 1.5);
    const excessiveTilt = calculateParallax(25.0, 2.0);
    const upwardTilt = calculateParallax(25.0, -2.0);

    assert.equal(withinSafeDispense.isAligned, false);
    assert.ok(Math.abs(excessiveTilt.apparentVolumeErrorMl) > Math.abs(withinSafeDispense.apparentVolumeErrorMl));
    assert.ok(excessiveTilt.apparentReadingMl < 25.0);
    assert.ok(upwardTilt.apparentReadingMl > 25.0);

    // Cumulative reading with 1 burette refill (50.0 mL + column reading)
    const refilledApparent = Number((50.0 + calculateParallax(25.0, -2.0).apparentReadingMl).toFixed(2));
    assert.ok(refilledApparent > 75.0 && refilledApparent < 76.0);
  });
});

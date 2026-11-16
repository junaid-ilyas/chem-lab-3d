import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateTitrationPh, getIndicatorColor, INDICATOR_PROFILES } from './chemistryKinetics';

test('HCl titration pH follows activity-corrected reference points', () => {
  const options = [25, 0.1, 0.1, 'hydrochloric_acid'] as const;

  assert.ok(Math.abs(calculateTitrationPh(0, ...options) - 1.107) < 0.001);
  assert.ok(Math.abs(calculateTitrationPh(24.9, ...options) - 3.784) < 0.002);
  assert.ok(Math.abs(calculateTitrationPh(25, ...options) - 7) < 1e-10);
  assert.ok(Math.abs(calculateTitrationPh(25.1, ...options) - 10.215) < 0.002);
});

test('weak-acid pH reflects acetate equilibrium and activity at 25 C', () => {
  const options = [25, 0.092, 0.1, 'acetic_acid'] as const;

  assert.ok(Math.abs(calculateTitrationPh(0, 25, 0.092, 0.1, options[3]) - 2.900) < 0.002);
  assert.ok(Math.abs(calculateTitrationPh(11.5, ...options) - 4.686) < 0.002);
  assert.ok(Math.abs(calculateTitrationPh(23, ...options) - 8.635) < 0.002);
  assert.ok(Math.abs(calculateTitrationPh(23.1, ...options) - 10.234) < 0.002);
});

test('sample A live pH includes activity correction', () => {
  assert.ok(
    Math.abs(calculateTitrationPh(4.05, 25, 0.084, 0.1, 'hydrochloric_acid') - 1.331) < 0.002
  );
});

test('invalid inputs and unsupported ionic strength are rejected', () => {
  assert.throws(() => calculateTitrationPh(-1), RangeError);
  assert.throws(() => calculateTitrationPh(0, 0), RangeError);
  assert.throws(() => calculateTitrationPh(0, 25, 1, 0.1), /ionic strengths up to 0.5 mol\/L/);
});

test('all 5 titration indicators are registered with expected color transitions', () => {
  const keys = Object.keys(INDICATOR_PROFILES);
  assert.deepEqual(keys.sort(), [
    'bromothymol_blue',
    'kmno4',
    'methyl_orange',
    'phenolphthalein',
    'starch',
  ]);
  assert.equal(getIndicatorColor('bromothymol_blue', 4.0).hex, '#fde047');
  assert.equal(getIndicatorColor('bromothymol_blue', 7.0).hex, '#10b981');
  assert.equal(getIndicatorColor('bromothymol_blue', 9.0).hex, '#2563eb');
});

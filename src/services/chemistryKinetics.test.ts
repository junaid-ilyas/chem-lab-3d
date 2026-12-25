import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACID_PROFILES,
  calculateEquivalenceVolume,
  calculateTitrationPh,
  generateTheoreticalCurve,
  getEquivalenceVolumes,
  getIndicatorColor,
  INDICATOR_PROFILES,
} from './chemistryKinetics';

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

test('strong and weak AcidType aliases match hydrochloric_acid and acetic_acid', () => {
  assert.equal(
    calculateEquivalenceVolume(25, 0.1, 0.1, 'strong'),
    calculateEquivalenceVolume(25, 0.1, 0.1, 'hydrochloric_acid')
  );
  assert.equal(
    calculateTitrationPh(12.5, 25, 0.1, 0.1, 'weak'),
    calculateTitrationPh(12.5, 25, 0.1, 0.1, 'acetic_acid')
  );
});

test('H2SO4 diprotic titration has 2x equivalence volume and steep acidic-to-alkaline jump', () => {
  const veq = calculateEquivalenceVolume(25, 0.1, 0.1, 'diprotic');
  assert.ok(Math.abs(veq - 50.0) < 1e-9);

  const phStart = calculateTitrationPh(0, 25, 0.1, 0.1, 'diprotic');
  const phPreEq = calculateTitrationPh(49.5, 25, 0.1, 0.1, 'diprotic');
  const phAtEq = calculateTitrationPh(50.0, 25, 0.1, 0.1, 'diprotic');
  const phPostEq = calculateTitrationPh(50.5, 25, 0.1, 0.1, 'diprotic');

  assert.ok(phStart < 1.2, `Expected strongly acidic start, got ${phStart}`);
  assert.ok(phPreEq < 4.0, `Expected acidic pre-equivalence pH, got ${phPreEq}`);
  assert.ok(phAtEq > 6.8 && phAtEq < 7.3, `Expected near-neutral equivalence pH, got ${phAtEq}`);
  assert.ok(phPostEq > 10.0, `Expected alkaline post-equivalence jump, got ${phPostEq}`);
});

test('H3PO4 triprotic titration shows 1x/2x/3x equivalence markers and stepped buffer pHs near pKa1 and pKa2', () => {
  const veqs = getEquivalenceVolumes(25, 0.1, 0.1, 'triprotic');
  assert.deepEqual(veqs, [25, 50, 75]);
  assert.equal(calculateEquivalenceVolume(25, 0.1, 0.1, 'triprotic'), 75);

  const phHalfEq1 = calculateTitrationPh(12.5, 25, 0.1, 0.1, 'triprotic');
  const phEq1 = calculateTitrationPh(25.0, 25, 0.1, 0.1, 'triprotic');
  const phHalfEq2 = calculateTitrationPh(37.5, 25, 0.1, 0.1, 'triprotic');
  const phEq2 = calculateTitrationPh(50.0, 25, 0.1, 0.1, 'triprotic');

  assert.ok(Math.abs(phHalfEq1 - 2.15) < 0.35, `Expected 1st buffer near pKa1=2.15, got ${phHalfEq1}`);
  assert.ok(phEq1 > 4.2 && phEq1 < 5.2, `Expected 1st equivalence inflection ~4.7, got ${phEq1}`);
  assert.ok(Math.abs(phHalfEq2 - 7.20) < 0.35, `Expected 2nd buffer near pKa2=7.20, got ${phHalfEq2}`);
  assert.ok(phEq2 > 9.0 && phEq2 < 10.5, `Expected 2nd equivalence inflection ~9.7, got ${phEq2}`);

  const curve = generateTheoreticalCurve(25, 85, 85, 'triprotic', 0.1, 0.1);
  assert.equal(curve.length, 86);
  assert.ok(curve[curve.length - 1].ph > 11.5);
});

test('redox_oxalate titration has 2:5 stoichiometric equivalence (10.0 mL), acidic medium, and self-indicating KMnO4 colors', () => {
  const veq = calculateEquivalenceVolume(25, 0.1, 0.1, 'redox_oxalate');
  assert.ok(Math.abs(veq - 10.0) < 1e-9);

  const phStart = calculateTitrationPh(0, 25, 0.1, 0.1, 'redox_oxalate');
  const phAtEq = calculateTitrationPh(10.0, 25, 0.1, 0.1, 'redox_oxalate');
  assert.ok(phStart >= 0.9 && phStart <= 1.2, `Expected acidic medium ~1.0 at start, got ${phStart}`);
  assert.ok(phAtEq >= 0.9 && phAtEq <= 1.3, `Expected acidic medium ~1.0-1.2 at endpoint, got ${phAtEq}`);

  const beforeColor = getIndicatorColor('kmno4', phStart, false, {
    dispensedVolume: 5.0,
    equivalenceVolume: veq,
  });
  const endpointColor = getIndicatorColor('kmno4', phAtEq, false, {
    dispensedVolume: 10.05,
    equivalenceVolume: veq,
  });
  const overshootColor = getIndicatorColor('kmno4', phAtEq, false, {
    dispensedVolume: 13.0,
    equivalenceVolume: veq,
  });

  assert.equal(beforeColor.hex, '#f5f2e9');
  assert.equal(endpointColor.hex, '#f5d0fe');
  assert.equal(overshootColor.hex, '#7e22ce');
});

test('ACID_PROFILES diprotic and triprotic initialPh and equivalencePh match Davies solver outputs', () => {
  const diproticInitial = calculateTitrationPh(0, 25, 0.1, 0.1, 'diprotic');
  const diproticEq = calculateTitrationPh(50, 25, 0.1, 0.1, 'diprotic');
  assert.ok(
    Math.abs(ACID_PROFILES.diprotic.initialPh - diproticInitial) < 0.02,
    `Expected diprotic initialPh ~${diproticInitial.toFixed(2)}, got ${ACID_PROFILES.diprotic.initialPh}`
  );
  assert.ok(
    Math.abs(ACID_PROFILES.diprotic.equivalencePh - diproticEq) < 0.02,
    `Expected diprotic equivalencePh ~${diproticEq.toFixed(2)}, got ${ACID_PROFILES.diprotic.equivalencePh}`
  );

  const triproticInitial = calculateTitrationPh(0, 25, 0.1, 0.1, 'triprotic');
  const triproticEq1 = calculateTitrationPh(25, 25, 0.1, 0.1, 'triprotic');
  assert.ok(
    Math.abs(ACID_PROFILES.triprotic.initialPh - triproticInitial) < 0.02,
    `Expected triprotic initialPh ~${triproticInitial.toFixed(2)}, got ${ACID_PROFILES.triprotic.initialPh}`
  );
  assert.ok(
    Math.abs(ACID_PROFILES.triprotic.equivalencePh - triproticEq1) < 0.02,
    `Expected triprotic equivalencePh ~${triproticEq1.toFixed(2)}, got ${ACID_PROFILES.triprotic.equivalencePh}`
  );
});

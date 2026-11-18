import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EvaluateTitrationRequestSchema,
  buildFallbackTitrationEvaluation,
} from './titrationEvaluation';

test('EvaluateTitrationRequestSchema applies defaults and validates bounds', () => {
  const parsed = EvaluateTitrationRequestSchema.parse({
    dispensedVolume: 25.0,
    theoreticalVeq: 25.0,
  });
  assert.equal(parsed.dispensedVolume, 25.0);
  assert.equal(parsed.integrityScore, 100);
  assert.throws(() =>
    EvaluateTitrationRequestSchema.parse({ dispensedVolume: -2 })
  );
});

test('buildFallbackTitrationEvaluation scores weak and strong acid runs deterministically', () => {
  const strongInput = EvaluateTitrationRequestSchema.parse({
    acidType: 'hydrochloric_acid',
    dispensedVolume: 25.0,
    theoreticalVeq: 25.0,
  });
  const strongResult = buildFallbackTitrationEvaluation(strongInput);
  assert.equal(strongResult.grade, 'A');
  assert.equal(strongResult.score, 100);

  const weakInput = EvaluateTitrationRequestSchema.parse({
    acidType: 'acetic_acid',
    analyte: '25.00 mL of 0.100 M CH3COOH',
    dispensedVolume: 27.0,
    theoreticalVeq: 25.0,
    theoreticalEqPh: 8.64,
  });
  const weakResult = buildFallbackTitrationEvaluation(weakInput);
  assert.equal(weakResult.grade, 'B');
  assert.equal(weakResult.score, 84);
  assert.match(weakResult.summary, /8\.64/);
});

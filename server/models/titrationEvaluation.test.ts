import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EvaluateTitrationRequestSchema,
  TitrationEvaluationResponseSchema,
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
  assert.throws(() =>
    EvaluateTitrationRequestSchema.parse({
      experimentName: 'a'.repeat(200),
    })
  );
  assert.throws(() =>
    EvaluateTitrationRequestSchema.parse({
      actionLog: Array.from({ length: 101 }, () => 'step'),
    })
  );
});

test('buildFallbackTitrationEvaluation scores weak and strong acid runs deterministically and honors indicatorUsed', () => {
  const strongInput = EvaluateTitrationRequestSchema.parse({
    acidType: 'hydrochloric_acid',
    dispensedVolume: 25.0,
    theoreticalVeq: 25.0,
    indicatorUsed: 'bromothymol_blue',
  });
  const strongResult = buildFallbackTitrationEvaluation(strongInput);
  assert.equal(strongResult.grade, 'A');
  assert.equal(strongResult.score, 100);
  assert.match(strongResult.indicatorMechanism, /Bromothymol Blue/i);
  assert.doesNotMatch(strongResult.indicatorMechanism, /Phenolphthalein/i);
  assert.equal(TitrationEvaluationResponseSchema.safeParse(strongResult).success, true);

  const weakInput = EvaluateTitrationRequestSchema.parse({
    acidType: 'acetic_acid',
    analyte: '25.00 mL of 0.100 M CH3COOH',
    dispensedVolume: 27.0,
    theoreticalVeq: 25.0,
    theoreticalEqPh: 8.64,
    indicatorUsed: 'methyl_orange',
  });
  const weakResult = buildFallbackTitrationEvaluation(weakInput);
  assert.equal(weakResult.grade, 'B');
  assert.equal(weakResult.score, 84);
  assert.match(weakResult.summary, /8\.64/);
  assert.match(weakResult.indicatorMechanism, /Methyl Orange/i);
  assert.equal(TitrationEvaluationResponseSchema.safeParse(weakResult).success, true);
});

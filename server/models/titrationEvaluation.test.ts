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

test('EvaluateTitrationRequestSchema and fallback evaluation support diprotic, triprotic, and redox_oxalate analytes', () => {
  const diprotic = EvaluateTitrationRequestSchema.parse({
    acidType: 'diprotic',
    analyte: '25.00 mL of 0.100 M H2SO4',
    dispensedVolume: 50.0,
    theoreticalVeq: 50.0,
    indicatorUsed: 'phenolphthalein',
  });
  const diproticRes = buildFallbackTitrationEvaluation(diprotic);
  assert.equal(diproticRes.score, 100);
  assert.match(diproticRes.stoichiometry, /H2SO4.*2 NaOH/);
  assert.equal(TitrationEvaluationResponseSchema.safeParse(diproticRes).success, true);

  const triprotic = EvaluateTitrationRequestSchema.parse({
    acidType: 'triprotic',
    analyte: '25.00 mL of 0.100 M H3PO4',
    dispensedVolume: 75.0,
    theoreticalVeq: 75.0,
    indicatorUsed: 'phenolphthalein',
  });
  const triproticRes = buildFallbackTitrationEvaluation(triprotic);
  assert.equal(triproticRes.score, 100);
  assert.match(triproticRes.stoichiometry, /H3PO4.*3 NaOH/);
  assert.equal(TitrationEvaluationResponseSchema.safeParse(triproticRes).success, true);

  const redox = EvaluateTitrationRequestSchema.parse({
    acidType: 'redox_oxalate',
    analyte: '25.00 mL of 0.100 M H2C2O4',
    titrant: '0.100 M KMnO4',
    dispensedVolume: 10.0,
    theoreticalVeq: 10.0,
    finalPh: 1.15,
    indicatorUsed: 'kmno4',
  });
  const redoxRes = buildFallbackTitrationEvaluation(redox);
  assert.equal(redoxRes.score, 100);
  assert.match(redoxRes.stoichiometry, /2 MnO4-.*5 C2O4\^2-/);
  assert.match(redoxRes.indicatorMechanism, /optimal redox self-indicator/i);
  assert.equal(TitrationEvaluationResponseSchema.safeParse(redoxRes).success, true);
});

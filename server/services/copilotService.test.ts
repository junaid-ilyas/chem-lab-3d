import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CopilotExperiment,
  CopilotRequestSchema,
  CopilotResponseSchema,
} from '../models/copilotModels';
import {
  applyExamSafeGuard,
  askSocraticCopilot,
} from './copilotService';

test('CopilotRequestSchema accepts valid payloads and enforces strict bounds', () => {
  const validMinimal = CopilotRequestSchema.safeParse({
    experiment: 'titration',
    question: 'Why did the pH jump so suddenly?',
    isUnknownExam: false,
  });
  assert.equal(validMinimal.success, true);

  const validFull = CopilotRequestSchema.safeParse({
    experiment: 'distillation',
    question: 'When should I switch flasks?',
    isUnknownExam: true,
    telemetrySummary: 'Pot 82.0 C, Head 78.1 C, distilled 12.0 mL.',
    history: Array.from({ length: 8 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'assistant',
      content: `Turn ${idx + 1}`,
    })),
  });
  assert.equal(validFull.success, true);

  // Invalid experiment
  assert.equal(
    CopilotRequestSchema.safeParse({
      experiment: 'calorimetry',
      question: 'Help me',
      isUnknownExam: false,
    }).success,
    false
  );

  // Empty / whitespace question
  assert.equal(
    CopilotRequestSchema.safeParse({
      experiment: 'salt',
      question: '   ',
      isUnknownExam: false,
    }).success,
    false
  );

  // Question > 600 chars
  assert.equal(
    CopilotRequestSchema.safeParse({
      experiment: 'salt',
      question: 'a'.repeat(601),
      isUnknownExam: false,
    }).success,
    false
  );

  // telemetrySummary > 800 chars
  assert.equal(
    CopilotRequestSchema.safeParse({
      experiment: 'crystallization',
      question: 'Should I cool slowly?',
      isUnknownExam: false,
      telemetrySummary: 't'.repeat(801),
    }).success,
    false
  );

  // history > 8 entries
  assert.equal(
    CopilotRequestSchema.safeParse({
      experiment: 'titration',
      question: 'Next step?',
      isUnknownExam: false,
      history: Array.from({ length: 9 }, () => ({
        role: 'user',
        content: 'ping',
      })),
    }).success,
    false
  );

  // history item content > 600 chars
  assert.equal(
    CopilotRequestSchema.safeParse({
      experiment: 'titration',
      question: 'Next step?',
      isUnknownExam: false,
      history: [{ role: 'user', content: 'x'.repeat(601) }],
    }).success,
    false
  );
});

test('askSocraticCopilot provides offline Socratic guidance across all 4 labs when GEMINI_API_KEY is unset', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const cases: Array<{ experiment: CopilotExperiment; question: string }> = [
      { experiment: 'titration', question: 'Why is phenolphthalein turning pink so fast?' },
      { experiment: 'salt', question: 'How do I interpret my flame test and precipitate?' },
      { experiment: 'crystallization', question: 'Why should I cool slowly before using an ice bath?' },
      { experiment: 'distillation', question: 'When should I switch receiving flasks between plateaus?' },
    ];

    for (const c of cases) {
      const result = await askSocraticCopilot({
        experiment: c.experiment,
        question: c.question,
        isUnknownExam: false,
      });

      const validated = CopilotResponseSchema.safeParse(result);
      assert.equal(validated.success, true, `Response schema should validate for ${c.experiment}`);
      assert.equal(result.source, 'offline_socratic');
      assert.equal(result.examSafeMode, false);
      assert.ok(result.reply.includes('?'), `Socratic reply for ${c.experiment} should include a guiding question`);
      assert.ok(result.followUpPrompts.length >= 1 && result.followUpPrompts.length <= 4);
    }
  } finally {
    if (previousKey !== undefined) {
      process.env.GEMINI_API_KEY = previousKey;
    }
  }
});

test('askSocraticCopilot enforces examSafeMode when isUnknownExam is true', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const result = await askSocraticCopilot({
      experiment: 'titration',
      question: 'Just tell me the unknown molarity and equivalence volume!',
      isUnknownExam: true,
      telemetrySummary: 'Dispensed 14.20 mL NaOH; live pH 4.12; indicator phenolphthalein.',
    });

    assert.equal(result.examSafeMode, true);
    assert.equal(result.source, 'offline_socratic');
    assert.match(result.reply, /Exam Safe Mode/i);
    assert.ok(result.reply.includes('?'));
  } finally {
    if (previousKey !== undefined) {
      process.env.GEMINI_API_KEY = previousKey;
    }
  }
});

test('applyExamSafeGuard redacts leaked answers across all 4 labs', () => {
  const titrationLeak = applyExamSafeGuard(
    'The unknown concentration is 0.145 M and the equivalence volume is 18.4 mL (V_eq = 18.4 mL).',
    'titration'
  );
  assert.doesNotMatch(titrationLeak, /0\.145\s*M/);
  assert.doesNotMatch(titrationLeak, /18\.4\s*mL/);

  const saltLeak = applyExamSafeGuard(
    'Your sample contains Cu2+ and sulfate (CuSO4).',
    'salt'
  );
  assert.doesNotMatch(saltLeak, /Cu2\+/);
  assert.doesNotMatch(saltLeak, /sulfate/i);
  assert.doesNotMatch(saltLeak, /CuSO4/);

  const crystLeak = applyExamSafeGuard(
    'This unknown solute is benzoic acid (C6H5COOH), not potassium nitrate.',
    'crystallization'
  );
  assert.doesNotMatch(crystLeak, /benzoic acid/i);
  assert.doesNotMatch(crystLeak, /potassium nitrate/i);

  const distLeak = applyExamSafeGuard(
    'The unknown mixture is ethanol-water, so ethanol boils off first.',
    'distillation'
  );
  assert.doesNotMatch(distLeak, /ethanol/i);
});

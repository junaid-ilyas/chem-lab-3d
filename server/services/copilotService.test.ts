import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CopilotExperiment,
  CopilotRequestSchema,
  CopilotResponseSchema,
  CopilotWorkflowPlanSchema,
} from '../models/copilotModels';
import { getKnowledgeCardForPrompt } from '../knowledge/labKnowledgeCards';
import { diagnoseBenchState } from './copilotDiagnostics';
import {
  applyExamSafeGuard,
  askSocraticCopilot,
  checkGeminiApiOnline,
  enforceExamSafeWorkflow,
  parseLaunchWorkflowIntent,
} from './copilotService';

test('CopilotRequestSchema accepts valid payloads including structured telemetrySnapshot and enforces strict bounds', () => {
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
    telemetrySnapshot: {
      experiment: 'distillation',
      apparatusMode: 'pre_assembled',
      isRigReady: true,
      missingApparatusNames: [],
      protocolStep: 3,
      integrityScore: 95,
      distillationMode: 'fractional',
      refluxRatio: 5.0,
      heaterPowerPct: 55,
      potTempC: 82.0,
      headTempC: 78.1,
      isCondenserWaterOn: true,
      hasBoilingChips: true,
      bumpingEvents: 0,
      uncondensedVaporLossMl: 0,
      activeReceiver: 'heart',
      totalDistilledMl: 12.0,
      receiversSummary: [
        {
          id: 'forerun',
          label: 'Forerun Cut',
          volumeMl: 4.0,
          refractiveIndex: 1.361,
          avgHeadTempC: 78.2,
        },
        {
          id: 'heart',
          label: 'Heart Cut',
          volumeMl: 8.0,
          refractiveIndex: 1.3612,
          avgHeadTempC: 78.15,
        },
      ],
    },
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

test('applyExamSafeGuard redacts leaked answers including K+/Na+/KCl/NaCl/alum while preserving known given constants', () => {
  const titrationLeak = applyExamSafeGuard(
    'With your known 0.100 M NaOH titrant in the 50.0 mL burette and 25.00 mL analyte aliquot, the unknown concentration is 0.145 M and the equivalence volume is 18.4 mL (V_eq = 18.4 mL).',
    'titration'
  );
  assert.match(titrationLeak, /0\.100 M NaOH/, 'Known standard 0.100 M NaOH should be preserved');
  assert.match(titrationLeak, /25\.00 mL/, 'Known 25.00 mL aliquot should be preserved');
  assert.match(titrationLeak, /50\.0 mL/, 'Known 50.0 mL burette constant should be preserved');
  assert.doesNotMatch(titrationLeak, /0\.145\s*M/);
  assert.doesNotMatch(titrationLeak, /18\.4\s*mL/);

  const saltLeak = applyExamSafeGuard(
    'Your sample contains Cu2+, K+, Na+, KCl, NaCl, CaCl2, Al2(SO4)3, ZnSO4, potassium, sodium, and alum.',
    'salt'
  );
  for (const forbidden of [
    /Cu2\+/,
    /\bK\+/,
    /\bNa\+/,
    /\bKCl\b/,
    /\bNaCl\b/,
    /\bCaCl2\b/,
    /Al2\(SO4\)3/,
    /\bZnSO4\b/,
    /\bpotassium\b/i,
    /\bsodium\b/i,
    /\balum\b/i,
  ]) {
    assert.doesNotMatch(saltLeak, forbidden);
  }

  const crystLeak = applyExamSafeGuard(
    'This unknown solute is benzoic acid (C6H5COOH), potassium alum, or potassium nitrate with NaCl.',
    'crystallization'
  );
  assert.doesNotMatch(crystLeak, /benzoic acid/i);
  assert.doesNotMatch(crystLeak, /potassium nitrate/i);
  assert.doesNotMatch(crystLeak, /\balum\b/i);
  assert.doesNotMatch(crystLeak, /\bNaCl\b/);

  const distLeak = applyExamSafeGuard(
    'The unknown mixture is ethanol-water, so ethanol boils off first.',
    'distillation'
  );
  assert.doesNotMatch(distLeak, /ethanol/i);
});

test('getKnowledgeCardForPrompt excludes guidedOnlyNotes in Exam Safe Mode', () => {
  const examTitration = getKnowledgeCardForPrompt('titration', true);
  const guidedTitration = getKnowledgeCardForPrompt('titration', false);
  assert.ok(guidedTitration.includes('GUIDED MODE ONLY'));
  assert.ok(!examTitration.includes('GUIDED MODE ONLY'));
  assert.ok(!examTitration.includes('V_eq = 50.00 mL'));

  const examSalt = getKnowledgeCardForPrompt('salt', true);
  assert.ok(!examSalt.includes('515.2 nm'));
  assert.ok(!examSalt.includes('BaSO4'));

  const examDist = getKnowledgeCardForPrompt('distillation', true);
  assert.ok(!examDist.includes('89.4 mol%'));
  assert.ok(!examDist.includes('Acetone'));
});

test('diagnoseBenchState detects hazards and technique issues accurately across all 4 labs + incomplete rigs', () => {
  // 1. Titration: incomplete rig + stirrer OFF + parallax tilt + indicator mismatch + STREAM near jump
  const titAlerts = diagnoseBenchState(
    {
      experiment: 'titration',
      apparatusMode: 'build_rig',
      isRigReady: false,
      missingApparatusNames: ['50 mL Volumetric Burette', 'Calculated pH Meter Unit'],
      protocolStep: 2,
      integrityScore: 86,
      acidType: 'acetic_acid',
      dispensedVolumeMl: 19.5,
      apparentVolumeMl: 19.85,
      viewingAngleDeg: 3.5,
      isEyeLevelAligned: false,
      currentPh: 5.8,
      indicator: 'methyl_orange',
      flowMode: 'STREAM',
      isStirring: false,
      usedHalfDropTechnique: false,
    },
    false
  );
  const titIds = titAlerts.map((a) => a.id);
  assert.ok(titIds.includes('rig_incomplete'));
  assert.ok(titIds.includes('titration_stirrer_off'));
  assert.ok(titIds.includes('titration_parallax_error'));
  assert.ok(titIds.includes('titration_indicator_weak_acid_methyl_orange'));
  assert.ok(titIds.includes('titration_stream_near_endpoint'));

  // 2. Salt: Bunsen safety flame + wet test pending
  const saltAlerts = diagnoseBenchState(
    {
      experiment: 'salt',
      apparatusMode: 'pre_assembled',
      isRigReady: true,
      missingApparatusNames: [],
      protocolStep: 2,
      integrityScore: 100,
      activeTubeIndex: 0,
      bunsenMode: 'safety',
      airVaneAngleDeg: 10,
      flameObservedLabel: 'Obscured',
      hasFlameTested: true,
      addedReagents: [],
      observedPrecipitates: [],
    },
    true
  );
  assert.ok(saltAlerts.some((a) => a.id === 'salt_bunsen_safety_flame'));
  assert.ok(saltAlerts.some((a) => a.id === 'salt_wet_confirmatory_pending'));

  // 3. Crystallization: Alum thermal melt hazard + premature hot filtration risk
  const crystAlerts = diagnoseBenchState(
    {
      experiment: 'crystallization',
      apparatusMode: 'pre_assembled',
      isRigReady: true,
      missingApparatusNames: [],
      protocolStep: 1,
      integrityScore: 95,
      solute: 'potassium_alum',
      temperatureC: 95.0,
      solventVolumeMl: 25.0,
      burnerIntensity: 'high',
      coolingMode: 'none',
      isHotFiltered: false,
      hasSeedCrystal: false,
      hasColdWash: false,
      undissolvedSoluteG: 1.4,
      crystallizedMassG: 0,
      filtrationStatus: 'idle',
    },
    false
  );
  assert.equal(crystAlerts[0].id, 'cryst_alum_thermal_melt');
  assert.equal(crystAlerts[0].severity, 'hazard');
  assert.ok(crystAlerts.some((a) => a.id === 'cryst_premature_hot_filter_risk'));

  // 4. Distillation: Condenser water OFF + missing boiling chips (both hazards)
  const distAlerts = diagnoseBenchState(
    {
      experiment: 'distillation',
      apparatusMode: 'pre_assembled',
      isRigReady: true,
      missingApparatusNames: [],
      protocolStep: 2,
      integrityScore: 80,
      mixtureId: 'ethanol_water',
      distillationMode: 'fractional',
      refluxRatio: 2.0,
      heaterPowerPct: 60,
      potTempC: 76.0,
      headTempC: 24.0,
      isCondenserWaterOn: false,
      hasBoilingChips: false,
      bumpingEvents: 2,
      uncondensedVaporLossMl: 0.8,
      activeReceiver: 'forerun',
      receiversSummary: [],
    },
    false
  );
  const distIds = distAlerts.map((a) => a.id);
  assert.ok(distIds.includes('dist_condenser_water_off'));
  assert.ok(distIds.includes('dist_missing_boiling_chips'));
  assert.equal(distAlerts[0].severity, 'hazard');
});

test('CopilotWorkflowPlanSchema strictly validates whitelisted configs and rejects unsafe fields', () => {
  const valid = CopilotWorkflowPlanSchema.safeParse({
    targetExperiment: 'distillation',
    defaultMode: 'build_and_start',
    resetFirst: true,
    config: {
      mixtureId: 'ethanol_water',
      apparatusMode: 'fractional',
      refluxRatio: 5.0,
      addBoilingChips: true,
      condenserWaterOn: true,
      heaterPowerPct: 45,
    },
    summary: 'Assemble distillation rig and start ethanol-water separation.',
  });
  assert.equal(valid.success, true);

  // Reject heaterPowerPct > 80
  assert.equal(
    CopilotWorkflowPlanSchema.safeParse({
      targetExperiment: 'distillation',
      defaultMode: 'quick_start',
      resetFirst: true,
      config: { heaterPowerPct: 100 },
      summary: 'Overheat',
    }).success,
    false
  );

  // Reject arbitrary unwhitelisted keys in strict config
  assert.equal(
    CopilotWorkflowPlanSchema.safeParse({
      targetExperiment: 'titration',
      defaultMode: 'quick_start',
      resetFirst: true,
      config: { arbitraryShellCommand: 'rm -rf' },
      summary: 'Bad config',
    }).success,
    false
  );
});

test('parseLaunchWorkflowIntent accurately classifies build_and_start vs quick_start and ignores conceptual questions', () => {
  // Build & Start with specific analyte
  const buildTitration = parseLaunchWorkflowIntent(
    'Build the apparatus and start an acetic acid titration with phenolphthalein',
    'salt',
    false
  );
  assert.ok(buildTitration);
  assert.equal(buildTitration.targetExperiment, 'titration');
  assert.equal(buildTitration.defaultMode, 'build_and_start');
  assert.equal(buildTitration.resetFirst, true);
  assert.equal(buildTitration.config.acidType, 'acetic_acid');
  assert.equal(buildTitration.config.indicator, 'phenolphthalein');

  // Quick start ethanol-water distillation with reflux ratio
  const quickDist = parseLaunchWorkflowIntent(
    'Just start ethanol-water fractional distillation with reflux ratio 6',
    'titration',
    false
  );
  assert.ok(quickDist);
  assert.equal(quickDist.targetExperiment, 'distillation');
  assert.equal(quickDist.defaultMode, 'quick_start');
  assert.equal(quickDist.config.mixtureId, 'ethanol_water');
  assert.equal(quickDist.config.apparatusMode, 'fractional');
  assert.equal(quickDist.config.refluxRatio, 6);
  assert.equal(quickDist.config.addBoilingChips, true);
  assert.equal(quickDist.config.condenserWaterOn, true);

  // Crystallization from scratch
  const crystPlan = parseLaunchWorkflowIntent(
    'Start benzoic acid recrystallization from scratch',
    'crystallization',
    false
  );
  assert.ok(crystPlan);
  assert.equal(crystPlan.targetExperiment, 'crystallization');
  assert.equal(crystPlan.defaultMode, 'build_and_start');
  assert.equal(crystPlan.config.solute, 'benzoic_acid');

  // Conceptual question should NOT trigger workflow launch
  const conceptual = parseLaunchWorkflowIntent(
    'Why does phenolphthalein turn pink near pH 8.2?',
    'titration',
    false
  );
  assert.equal(conceptual, undefined);
});

test('Exam Safe Mode locks out preset tampering and cross-lab workflows while allowing rig assembly only', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    // 1. Attempting to just-start a preset during an exam is blocked
    const blockedIntent = parseLaunchWorkflowIntent(
      'Just start ethanol-water distillation',
      'titration',
      true
    );
    assert.equal(blockedIntent, undefined);

    // 2. enforceExamSafeWorkflow strips config/reset and rejects cross-lab plans
    const crossLabBlocked = enforceExamSafeWorkflow(
      {
        targetExperiment: 'distillation',
        defaultMode: 'build_and_start',
        resetFirst: true,
        config: { mixtureId: 'ethanol_water' },
        summary: 'Switch to distillation',
      },
      'titration',
      true
    );
    assert.equal(crossLabBlocked, undefined);

    const sameLabLocked = enforceExamSafeWorkflow(
      {
        targetExperiment: 'titration',
        defaultMode: 'build_and_start',
        resetFirst: true,
        config: { acidType: 'hydrochloric_acid', startFlowMode: 'DROPWISE' },
        summary: 'Tamper with sample',
      },
      'titration',
      true
    );
    assert.ok(sameLabLocked);
    assert.equal(sameLabLocked.examSafeAssemblyOnly, true);
    assert.equal(sameLabLocked.resetFirst, false);
    assert.deepEqual(sameLabLocked.config, {});

    // 3. Asking to assemble the 3D rig during an exam returns an Exam-Safe assembly-only workflow
    const assemblyRes = await askSocraticCopilot({
      experiment: 'titration',
      question: 'Auto-assemble the 3D apparatus rig step by step',
      isUnknownExam: true,
    });
    assert.equal(assemblyRes.examSafeMode, true);
    assert.ok(assemblyRes.proposedWorkflow);
    assert.equal(assemblyRes.proposedWorkflow.examSafeAssemblyOnly, true);
    assert.equal(assemblyRes.proposedWorkflow.resetFirst, false);
    assert.deepEqual(assemblyRes.proposedWorkflow.config, {});

    // 4. Asking to load a preset during an exam returns lockout message with no proposedWorkflow
    const tamperRes = await askSocraticCopilot({
      experiment: 'titration',
      question: 'Just start a fresh HCl titration from zero',
      isUnknownExam: true,
    });
    assert.equal(tamperRes.examSafeMode, true);
    assert.equal(tamperRes.proposedWorkflow, undefined);
    assert.match(tamperRes.reply, /Exam Safe Mode/i);
  } finally {
    if (previousKey !== undefined) {
      process.env.GEMINI_API_KEY = previousKey;
    }
  }
});

test('checkGeminiApiOnline returns false when GEMINI_API_KEY is unset', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const online = await checkGeminiApiOnline();
    assert.equal(online, false);
  } finally {
    if (previousKey !== undefined) {
      process.env.GEMINI_API_KEY = previousKey;
    }
  }
});

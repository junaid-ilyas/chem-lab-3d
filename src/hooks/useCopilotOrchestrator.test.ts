import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canStageItem,
  getAllSlotIds,
  getBaseAnchorIds,
  isRigReady,
} from '../services/apparatusRig';
import { ExperimentType } from '../types/lab';
import {
  computeAssemblySequence,
  sanitizeWorkflowForExamMode,
} from './useCopilotOrchestrator';

test('computeAssemblySequence produces a valid DAG mount order reaching rig readiness for all 4 experiments', () => {
  const experiments: ExperimentType[] = [
    'titration',
    'salt',
    'crystallization',
    'distillation',
  ];

  for (const exp of experiments) {
    const base = getBaseAnchorIds(exp);
    const sequence = computeAssemblySequence(exp, base);
    const allSlots = getAllSlotIds(exp);

    assert.ok(sequence.length > 0, `${exp} should have non-empty assembly sequence`);
    assert.equal(
      base.length + sequence.length,
      allSlots.length,
      `${exp} sequence should cover every remaining apparatus slot`
    );

    const staged = [...base];
    sequence.forEach((step, idx) => {
      assert.equal(step.stepIndex, idx + 1);
      assert.equal(step.totalSteps, sequence.length);
      const check = canStageItem(exp, staged, step.slotId);
      assert.equal(
        check.allowed,
        true,
        `${exp} step ${step.stepIndex} (${step.slotId}) must satisfy prerequisites: ${check.reason ?? ''}`
      );
      staged.push(step.slotId);
    });

    const readiness = isRigReady(exp, staged);
    assert.equal(readiness.ready, true, `${exp} rig must be ready after full sequence`);
    assert.deepEqual(readiness.missingIds, []);
  }
});

test('computeAssemblySequence resumes cleanly from a partially assembled rig without duplicating slots', () => {
  const partial = ['retort_stand', 'burette_clamp', 'erlenmeyer'];
  const remaining = computeAssemblySequence('titration', partial);
  const remainingIds = remaining.map((s) => s.slotId);

  assert.ok(!remainingIds.includes('retort_stand'));
  assert.ok(!remainingIds.includes('burette_clamp'));
  assert.ok(!remainingIds.includes('erlenmeyer'));
  assert.ok(remainingIds.includes('burette'));
  assert.ok(remainingIds.includes('ph_electrode'));
  assert.ok(remainingIds.includes('ph_meter'));
  assert.ok(
    remainingIds.indexOf('ph_electrode') < remainingIds.indexOf('ph_meter'),
    'ph_electrode must mount before ph_meter'
  );
});

test('sanitizeWorkflowForExamMode enforces client-side Exam Safe lockout', () => {
  const crossLab = sanitizeWorkflowForExamMode(
    {
      targetExperiment: 'distillation',
      defaultMode: 'quick_start',
      resetFirst: true,
      config: { mixtureId: 'ethanol_water', heaterPowerPct: 45 },
      summary: 'Start distillation',
    },
    'titration',
    true
  );
  assert.equal(crossLab, null, 'Cross-lab navigation must be blocked in Exam Safe Mode');

  const sameLab = sanitizeWorkflowForExamMode(
    {
      targetExperiment: 'titration',
      defaultMode: 'quick_start',
      resetFirst: true,
      config: { acidType: 'acetic_acid', startFlowMode: 'DROPWISE' },
      summary: 'Start titration',
    },
    'titration',
    true
  );
  assert.ok(sameLab);
  assert.equal(sameLab.examSafeAssemblyOnly, true);
  assert.equal(sameLab.defaultMode, 'build_and_start');
  assert.equal(sameLab.resetFirst, false);
  assert.deepEqual(sameLab.config, {});

  const guided = sanitizeWorkflowForExamMode(
    {
      targetExperiment: 'distillation',
      defaultMode: 'quick_start',
      resetFirst: true,
      config: { mixtureId: 'ethanol_water', heaterPowerPct: 45 },
      summary: 'Start distillation',
    },
    'titration',
    false
  );
  assert.ok(guided);
  assert.equal(guided.targetExperiment, 'distillation');
  assert.equal(guided.defaultMode, 'quick_start');
  assert.equal(guided.config.mixtureId, 'ethanol_water');
});

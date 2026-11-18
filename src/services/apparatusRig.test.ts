import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ExperimentType } from '../types/lab';
import {
  canRemoveItem,
  canStageItem,
  getAllSlotIds,
  getBaseAnchorIds,
  getExperimentRigSlots,
  getNextAssemblyItem,
  isRigReady,
} from './apparatusRig';

const ALL_EXPERIMENTS: ExperimentType[] = [
  'titration',
  'salt',
  'crystallization',
  'distillation',
];

describe('apparatusRig dependency DAG', () => {
  it('enforces prerequisites and reverse-unmount safety on titration', () => {
    const initial = getBaseAnchorIds('titration');
    assert.deepEqual(initial, ['retort_stand']);

    // Cannot mount burette without burette_clamp
    const blocked = canStageItem('titration', initial, 'burette');
    assert.equal(blocked.allowed, false);
    assert.deepEqual(blocked.missingIds, ['burette_clamp']);

    // Can mount burette_clamp onto retort_stand, then burette
    const clampAllowed = canStageItem('titration', initial, 'burette_clamp');
    assert.equal(clampAllowed.allowed, true);
    const withClamp = [...initial, 'burette_clamp'];
    assert.equal(canStageItem('titration', withClamp, 'burette').allowed, true);

    // Cannot remove burette_clamp while burette is mounted
    const withBurette = [...withClamp, 'burette'];
    const removeClampBlocked = canRemoveItem('titration', withBurette, 'burette_clamp');
    assert.equal(removeClampBlocked.allowed, false);
    assert.deepEqual(removeClampBlocked.dependentIds, ['burette']);
  });

  it('auto-assembles every experiment from base anchor to ready rig', () => {
    for (const exp of ALL_EXPERIMENTS) {
      let staged = getBaseAnchorIds(exp);
      const totalSlots = getExperimentRigSlots(exp).length;
      let steps = 0;

      while (steps < 20) {
        const next = getNextAssemblyItem(exp, staged);
        if (!next) break;
        staged = [...staged, next.id];
        steps += 1;
      }

      assert.equal(staged.length, totalSlots, `${exp} should assemble every slot`);
      assert.equal(isRigReady(exp, staged).ready, true, `${exp} should become ready`);
      assert.deepEqual(
        new Set(staged),
        new Set(getAllSlotIds(exp)),
        `${exp} assembled set matches manifest`
      );
    }
  });

  it('rejects running readiness when required slots are missing', () => {
    const distillationPartial = ['heating_mantle', 'boiling_flask'];
    const check = isRigReady('distillation', distillationPartial);
    assert.equal(check.ready, false);
    assert.ok(check.missingIds.includes('liebig_condenser'));
  });
});

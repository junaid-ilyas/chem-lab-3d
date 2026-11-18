import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ApparatusMode,
  ApparatusSlot,
  canRemoveItem,
  canStageItem,
  getAllSlotIds,
  getBaseAnchorIds,
  getExperimentRigSlots,
  getNextAssemblyItem,
  isRigReady,
} from '../services/apparatusRig';
import { audioEngine } from '../services/audioEngine';
import { ExperimentType } from '../types/lab';

export interface ApparatusBuilderController {
  experiment: ExperimentType;
  mode: ApparatusMode;
  slots: ApparatusSlot[];
  stagedIds: string[];
  nextRecommendedSlot: ApparatusSlot | null;
  readyCheck: { ready: boolean; missingIds: string[]; missingNames: string[] };
  blockedReason: string | null;
  lastPlacedId: string | null;
  setMode: (mode: ApparatusMode) => void;
  toggleItem: (itemId: string) => void;
  autoAssembleNext: () => void;
  assembleAll: () => void;
  resetRig: () => void;
  clearBlockedReason: () => void;
}

export function useApparatusBuilder(experiment: ExperimentType): ApparatusBuilderController {
  const [mode, setModeState] = useState<ApparatusMode>('pre_assembled');
  const [stagedIds, setStagedIds] = useState<string[]>(() => getAllSlotIds(experiment));
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [lastPlacedId, setLastPlacedId] = useState<string | null>(null);

  const slots = useMemo(() => getExperimentRigSlots(experiment), [experiment]);

  // Reset cleanly when switching experiment route
  useEffect(() => {
    setModeState('pre_assembled');
    setStagedIds(getAllSlotIds(experiment));
    setBlockedReason(null);
    setLastPlacedId(null);
  }, [experiment]);

  const setMode = useCallback(
    (nextMode: ApparatusMode) => {
      setModeState(nextMode);
      setBlockedReason(null);
      setLastPlacedId(null);
      if (nextMode === 'pre_assembled') {
        setStagedIds(getAllSlotIds(experiment));
      } else {
        setStagedIds(getBaseAnchorIds(experiment));
      }
      audioEngine.playStopcockClick();
    },
    [experiment]
  );

  const toggleItem = useCallback(
    (itemId: string) => {
      if (mode === 'pre_assembled') {
        setBlockedReason('Switch to Build Rig mode above to assemble or unmount pieces.');
        return;
      }

      setBlockedReason(null);
      const isCurrentlyStaged = stagedIds.includes(itemId);

      if (!isCurrentlyStaged) {
        const check = canStageItem(experiment, stagedIds, itemId);
        if (!check.allowed) {
          setBlockedReason(check.reason ?? 'Mount prerequisite equipment first.');
          return;
        }
        setStagedIds((prev) => [...prev, itemId]);
        setLastPlacedId(itemId);
        audioEngine.playGlassClink();
      } else {
        const check = canRemoveItem(experiment, stagedIds, itemId);
        if (!check.allowed) {
          setBlockedReason(check.reason ?? 'Remove dependent apparatus first.');
          return;
        }
        setStagedIds((prev) => prev.filter((id) => id !== itemId));
        setLastPlacedId(null);
        audioEngine.playStopcockClick();
      }
    },
    [experiment, mode, stagedIds]
  );

  const autoAssembleNext = useCallback(() => {
    if (mode !== 'build_rig') {
      setModeState('build_rig');
      const base = getBaseAnchorIds(experiment);
      const next = getNextAssemblyItem(experiment, base);
      if (next) {
        setStagedIds([...base, next.id]);
        setLastPlacedId(next.id);
      } else {
        setStagedIds(base);
      }
      setBlockedReason(null);
      audioEngine.playGlassClink();
      return;
    }

    const next = getNextAssemblyItem(experiment, stagedIds);
    if (!next) {
      setBlockedReason(null);
      return;
    }
    setBlockedReason(null);
    setStagedIds((prev) => [...prev, next.id]);
    setLastPlacedId(next.id);
    audioEngine.playGlassClink();
  }, [experiment, mode, stagedIds]);

  const assembleAll = useCallback(() => {
    setBlockedReason(null);
    setStagedIds(getAllSlotIds(experiment));
    setLastPlacedId(null);
    audioEngine.playGlassClink();
  }, [experiment]);

  const resetRig = useCallback(() => {
    setModeState('build_rig');
    setStagedIds(getBaseAnchorIds(experiment));
    setBlockedReason(null);
    setLastPlacedId(null);
    audioEngine.playStopcockClick();
  }, [experiment]);

  const clearBlockedReason = useCallback(() => setBlockedReason(null), []);

  const nextRecommendedSlot = useMemo(
    () => (mode === 'build_rig' ? getNextAssemblyItem(experiment, stagedIds) : null),
    [experiment, mode, stagedIds]
  );

  const readyCheck = useMemo(
    () => isRigReady(experiment, stagedIds),
    [experiment, stagedIds]
  );

  return {
    experiment,
    mode,
    slots,
    stagedIds,
    nextRecommendedSlot,
    readyCheck,
    blockedReason,
    lastPlacedId,
    setMode,
    toggleItem,
    autoAssembleNext,
    assembleAll,
    resetRig,
    clearBlockedReason,
  };
}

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
  loadRig: (mode: ApparatusMode, stagedIds: string[]) => void;
  /** Atomically mounts a single slot in build_rig mode (safe inside async step sequences). */
  stageSlotAtomic: (itemId: string) => void;
  clearBlockedReason: () => void;
  /** Drag-and-drop: piece currently held in hand (null when nothing is being dragged). */
  draggingId: string | null;
  /** Drag-and-drop: whether the current drag is mounting an unstaged piece or unmounting a staged piece. */
  dragAction: 'mount' | 'unmount' | null;
  /** Drag-and-drop: whether the held piece is hovering over the bench drop zone. */
  isOverBench: boolean;
  /** Drag-and-drop: whether a dragged staged piece is hovering over the catalog unmount drop zone. */
  isOverUnmountZone: boolean;
  beginDrag: (itemId: string) => void;
  setOverBench: (over: boolean) => void;
  setOverUnmountZone: (over: boolean) => void;
  endDrag: () => void;
  /** Mounts a piece onto the bench (drop handler). Returns true when it was accepted. */
  placeItem: (itemId: string) => boolean;
  /** Unmounts an already-staged removable piece from the bench. Returns true when removed. */
  removeItem: (itemId: string) => boolean;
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

  const loadRig = useCallback(
    (nextMode: ApparatusMode, nextStagedIds: string[]) => {
      const validIds = new Set(getAllSlotIds(experiment));
      const base = getBaseAnchorIds(experiment);
      const filtered = Array.from(
        new Set([...base, ...nextStagedIds.filter((id) => validIds.has(id))])
      );
      setModeState(nextMode);
      setStagedIds(nextMode === 'pre_assembled' ? getAllSlotIds(experiment) : filtered);
      setBlockedReason(null);
      setLastPlacedId(null);
      audioEngine.playGlassClink();
    },
    [experiment]
  );

  const stageSlotAtomic = useCallback(
    (itemId: string) => {
      setModeState('build_rig');
      setBlockedReason(null);
      setStagedIds((prev) => {
        if (prev.includes(itemId)) return prev;
        const check = canStageItem(experiment, prev, itemId);
        if (!check.allowed) return prev;
        return [...prev, itemId];
      });
      setLastPlacedId(itemId);
      audioEngine.playGlassClink();
    },
    [experiment]
  );

  const clearBlockedReason = useCallback(() => setBlockedReason(null), []);

  // ---- Drag-and-drop bench placement & drag-to-unmount ----
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isOverBench, setIsOverBench] = useState(false);
  const [isOverUnmountZone, setIsOverUnmountZone] = useState(false);

  const beginDrag = useCallback((itemId: string) => {
    setBlockedReason(null);
    setDraggingId(itemId);
    setIsOverBench(false);
    setIsOverUnmountZone(false);
  }, []);

  const setOverBench = useCallback((over: boolean) => {
    setIsOverBench((prev) => (prev === over ? prev : over));
  }, []);

  const setOverUnmountZone = useCallback((over: boolean) => {
    setIsOverUnmountZone((prev) => (prev === over ? prev : over));
  }, []);

  const endDrag = useCallback(() => {
    setDraggingId(null);
    setIsOverBench(false);
    setIsOverUnmountZone(false);
  }, []);

  const placeItem = useCallback(
    (itemId: string): boolean => {
      if (mode !== 'build_rig') {
        setBlockedReason('Switch to Build Rig mode above to assemble or unmount pieces.');
        return false;
      }
      if (stagedIds.includes(itemId)) return false;
      const check = canStageItem(experiment, stagedIds, itemId);
      if (!check.allowed) {
        setBlockedReason(check.reason ?? 'Mount prerequisite equipment first.');
        return false;
      }
      setBlockedReason(null);
      setStagedIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
      setLastPlacedId(itemId);
      audioEngine.playGlassClink();
      return true;
    },
    [experiment, mode, stagedIds]
  );

  const removeItem = useCallback(
    (itemId: string): boolean => {
      if (mode !== 'build_rig') {
        setBlockedReason('Switch to Build Rig mode above to assemble or unmount pieces.');
        return false;
      }
      if (!stagedIds.includes(itemId)) return false;
      const check = canRemoveItem(experiment, stagedIds, itemId);
      if (!check.allowed) {
        setBlockedReason(check.reason ?? 'Remove dependent apparatus first.');
        return false;
      }
      setBlockedReason(null);
      setStagedIds((prev) => prev.filter((id) => id !== itemId));
      setLastPlacedId(null);
      audioEngine.playStopcockClick();
      return true;
    },
    [experiment, mode, stagedIds]
  );

  useEffect(() => {
    setDraggingId(null);
    setIsOverBench(false);
    setIsOverUnmountZone(false);
  }, [experiment, mode]);

  const dragAction: 'mount' | 'unmount' | null = useMemo(() => {
    if (!draggingId) return null;
    return stagedIds.includes(draggingId) ? 'unmount' : 'mount';
  }, [draggingId, stagedIds]);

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
    loadRig,
    stageSlotAtomic,
    clearBlockedReason,
    draggingId,
    dragAction,
    isOverBench,
    isOverUnmountZone,
    beginDrag,
    setOverBench,
    setOverUnmountZone,
    endDrag,
    placeItem,
    removeItem,
  };
}

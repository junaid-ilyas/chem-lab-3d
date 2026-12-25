import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpFromLine,
  Bookmark,
  CheckCircle2,
  FolderOpen,
  GripVertical,
  Hand,
  Layers,
  Lock,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApparatusBuilderController } from '../hooks/useApparatusBuilder';
import { apiClient, SavedRigRecord } from '../services/apiClient';
import { ApparatusSlot, canRemoveItem, canStageItem } from '../services/apparatusRig';
import { audioEngine } from '../services/audioEngine';
import {
  clearLiveApparatusDrag,
  setLiveApparatusDrag,
} from '../services/rigPlacementAnimator';
import { ApparatusModelPreview } from './ApparatusModelPreview';

interface ApparatusCatalogProps {
  isOpen: boolean;
  builder: ApparatusBuilderController;
  onClose?: () => void;
}

/** Pixels the pointer must travel before a press turns into a drag (keeps taps as clicks). */
const DRAG_THRESHOLD_PX = 6;
/** Dimensions of the free-floating equipment model held in hand. */
const GHOST_SIZE = 124;
const GHOST_GRAB_X = GHOST_SIZE / 2;
const GHOST_GRAB_Y = GHOST_SIZE / 2;
export const BENCH_DROPZONE_ATTR = 'data-bench-dropzone';
export const UNMOUNT_DROPZONE_ATTR = 'data-unmount-dropzone';

interface DragSession {
  item: ApparatusSlot;
  action: 'mount' | 'unmount';
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  tilt: number;
  originRect: DOMRect;
  active: boolean;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function isPointOverBench(x: number, y: number): boolean {
  const el = document.elementFromPoint(x, y);
  return !!el?.closest(`[${BENCH_DROPZONE_ATTR}]`);
}

function isPointOverUnmountZone(x: number, y: number): boolean {
  const el = document.elementFromPoint(x, y);
  return !!el?.closest(`[${UNMOUNT_DROPZONE_ATTR}]`);
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function ghostTransform(x: number, y: number, tilt: number, extra = ''): string {
  return `translate3d(${x - GHOST_GRAB_X}px, ${y - GHOST_GRAB_Y}px, 0) rotate(${tilt}deg) ${extra}`.trim();
}

export const ApparatusCatalog: React.FC<ApparatusCatalogProps> = ({ isOpen, builder, onClose }) => {
  const { user } = useAuth();
  const drawerRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dragRef = useRef<DragSession | null>(null);
  const suppressClickRef = useRef(false);
  const ghostRef = useRef<HTMLDivElement>(null);
  const [ghostItem, setGhostItem] = useState<ApparatusSlot | null>(null);
  const [ghostAction, setGhostAction] = useState<'mount' | 'unmount'>('mount');
  const [isSettling, setIsSettling] = useState(false);

  // Saved Rigs state (for authenticated accounts)
  const [savedRigs, setSavedRigs] = useState<SavedRigRecord[]>([]);
  const [rigNameInput, setRigNameInput] = useState('');
  const [rigBusy, setRigBusy] = useState(false);
  const [rigNotice, setRigNotice] = useState<string | null>(null);
  const [showSavedRigs, setShowSavedRigs] = useState(false);

  const { endDrag, autoAssembleNext, resetRig, mode, nextRecommendedSlot, slots, experiment } = builder;

  useEffect(() => {
    if (!isOpen || !user) {
      if (!user) setSavedRigs([]);
      return;
    }
    let cancelled = false;
    apiClient
      .listSavedRigs(experiment)
      .then((res) => {
        if (!cancelled) setSavedRigs(res.rigs);
      })
      .catch(() => {
        if (!cancelled) setSavedRigs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, user, experiment]);

  const handleSaveCurrentRig = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = rigNameInput.trim();
    if (trimmed.length < 2) {
      setRigNotice('Enter a rig name (at least 2 chars).');
      return;
    }
    setRigBusy(true);
    setRigNotice(null);
    try {
      const res = await apiClient.createSavedRig({
        experiment: builder.experiment,
        name: trimmed,
        mode: builder.mode,
        stagedIds: builder.stagedIds,
      });
      setSavedRigs((prev) => [res.rig, ...prev]);
      setRigNameInput('');
      setRigNotice(`Saved "${res.rig.name}".`);
    } catch (err) {
      setRigNotice(err instanceof Error ? err.message : 'Unable to save rig.');
    } finally {
      setRigBusy(false);
    }
  };

  const handleDeleteSavedRig = async (rigId: string) => {
    try {
      await apiClient.deleteSavedRig(rigId);
      setSavedRigs((prev) => prev.filter((r) => r.id !== rigId));
    } catch (err) {
      setRigNotice(err instanceof Error ? err.message : 'Unable to delete rig.');
    }
  };

  // Position the held equipment model under the pointer the moment it mounts.
  useLayoutEffect(() => {
    const d = dragRef.current;
    if (ghostItem && d && ghostRef.current) {
      ghostRef.current.style.transform = ghostTransform(d.x, d.y, d.tilt, 'scale(1.06)');
    }
  }, [ghostItem]);

  const finishGhost = useCallback(
    (outcome: 'placed' | 'returned') => {
      const el = ghostRef.current;
      const d = dragRef.current;
      dragRef.current = null;
      document.body.style.removeProperty('cursor');
      clearLiveApparatusDrag();
      endDrag();

      if (!el || !d) {
        setGhostItem(null);
        return;
      }

      // When placed onto the 3D bench, the real 3D model is already visible in the scene,
      // so we can dismiss the 2D held model immediately without double-rendering.
      if (outcome === 'placed') {
        setGhostItem(null);
        setIsSettling(false);
        return;
      }

      setIsSettling(true);
      const reduce = prefersReducedMotion();
      const from = el.style.transform;
      const to = `translate3d(${d.originRect.left + (d.originRect.width - GHOST_SIZE) / 2}px, ${
        d.originRect.top + (d.originRect.height - GHOST_SIZE) / 2
      }px, 0) rotate(0deg) scale(0.72)`;
      const anim = el.animate(
        [
          { transform: from, opacity: 1 },
          { transform: to, opacity: 0.25 },
        ],
        {
          duration: reduce ? 1 : 260,
          easing: 'cubic-bezier(.2,.8,.2,1)',
          fill: 'forwards',
        }
      );
      anim.onfinish = () => {
        setGhostItem(null);
        setIsSettling(false);
      };
    },
    [endDrag]
  );

  // Escape cancels a drag; closing the drawer mid-drag cleans up.
  useEffect(() => {
    if (!ghostItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dragRef.current?.active) finishGhost('returned');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ghostItem, finishGhost]);

  // Keyboard navigation inside the catalog:
  // ArrowDown / ArrowUp move focus across equipment cards; M mounts next recommended; R resets rig.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const drawer = drawerRef.current;
        const active = document.activeElement;
        if (!drawer || !active || !drawer.contains(active)) return;
        const cards = cardRefs.current.slice(0, slots.length).filter((el): el is HTMLButtonElement => !!el);
        if (cards.length === 0) return;

        e.preventDefault();
        const currentIdx = cards.indexOf(active as HTMLButtonElement);
        let nextIdx: number;
        if (currentIdx === -1) {
          nextIdx = e.key === 'ArrowDown' ? 0 : cards.length - 1;
        } else {
          nextIdx =
            e.key === 'ArrowDown'
              ? (currentIdx + 1) % cards.length
              : (currentIdx - 1 + cards.length) % cards.length;
        }
        cards[nextIdx]?.focus();
        return;
      }

      if ((e.key === 'm' || e.key === 'M') && !e.repeat) {
        if (mode === 'build_rig' && nextRecommendedSlot) {
          e.preventDefault();
          autoAssembleNext();
        }
        return;
      }

      if ((e.key === 'r' || e.key === 'R') && !e.repeat) {
        if (mode === 'build_rig') {
          e.preventDefault();
          resetRig();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, mode, nextRecommendedSlot, slots.length, autoAssembleNext, resetRig]);

  useEffect(() => {
    if (isOpen) return;
    if (dragRef.current) {
      dragRef.current = null;
      document.body.style.removeProperty('cursor');
      clearLiveApparatusDrag();
      endDrag();
    }
    setGhostItem(null);
    setIsSettling(false);
  }, [isOpen, endDrag]);

  useEffect(
    () => () => {
      if (dragRef.current?.active) {
        document.body.style.removeProperty('cursor');
        clearLiveApparatusDrag();
        endDrag();
      }
    },
    [endDrag]
  );

  if (!isOpen) return null;

  const stagedSet = new Set(builder.stagedIds);
  const totalSlots = builder.slots.length;
  const stagedCount = builder.stagedIds.length;
  const isBuildRig = builder.mode === 'build_rig';

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>, item: ApparatusSlot) => {
    if (!isBuildRig || isSettling) return;
    const isStaged = stagedSet.has(item.id);
    if (isStaged && item.isBaseAnchor) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClickRef.current = false;
    dragRef.current = {
      item,
      action: isStaged ? 'unmount' : 'mount',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      tilt: 0,
      originRect: e.currentTarget.getBoundingClientRect(),
      active: false,
    };
    try {
      // Keep receiving moves even when the pointer leaves the drawer for the 3D bench.
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* unsupported pointer */
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;

    const isUnmount = d.action === 'unmount';
    const allowed = isUnmount
      ? canRemoveItem(builder.experiment, builder.stagedIds, d.item.id).allowed
      : canStageItem(builder.experiment, builder.stagedIds, d.item.id).allowed;

    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
      d.active = true;
      suppressClickRef.current = true;
      document.body.style.cursor = 'grabbing';
      d.x = e.clientX;
      d.y = e.clientY;
      const overBench = !isUnmount && isPointOverBench(d.x, d.y);
      const overUnmount = isUnmount && isPointOverUnmountZone(d.x, d.y);
      setGhostAction(d.action);
      setGhostItem(d.item);
      builder.beginDrag(d.item.id);
      builder.setOverBench(overBench);
      builder.setOverUnmountZone(overUnmount);
      setLiveApparatusDrag({
        slotId: d.item.id,
        action: d.action,
        allowed,
        overBench,
        clientX: d.x,
        clientY: d.y,
      });
      audioEngine.playStopcockClick();
      return;
    }

    // Glassware sways slightly in the direction of travel, then settles upright.
    const dx = e.clientX - d.x;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!prefersReducedMotion()) {
      const targetTilt = Math.max(-14, Math.min(14, dx * 1.05));
      d.tilt = d.tilt * 0.75 + targetTilt * 0.25;
    }
    if (ghostRef.current) {
      ghostRef.current.style.transform = ghostTransform(d.x, d.y, d.tilt, 'scale(1.06)');
    }
    const overBench = !isUnmount && isPointOverBench(d.x, d.y);
    const overUnmount = isUnmount && isPointOverUnmountZone(d.x, d.y);
    builder.setOverBench(overBench);
    builder.setOverUnmountZone(overUnmount);
    setLiveApparatusDrag({
      slotId: d.item.id,
      action: d.action,
      allowed,
      overBench,
      clientX: d.x,
      clientY: d.y,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.active) {
      dragRef.current = null; // plain tap -> onClick handles it
      return;
    }
    if (d.action === 'unmount') {
      const overUnmount = isPointOverUnmountZone(e.clientX, e.clientY);
      const removed = overUnmount && builder.removeItem(d.item.id);
      if (!overUnmount) {
        builder.clearBlockedReason();
      }
      finishGhost(removed ? 'placed' : 'returned');
      return;
    }
    const overBench = isPointOverBench(e.clientX, e.clientY);
    const placed = overBench && builder.placeItem(d.item.id);
    if (!overBench) {
      builder.clearBlockedReason();
    }
    finishGhost(placed ? 'placed' : 'returned');
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (d.active) finishGhost('returned');
    else dragRef.current = null;
  };

  const renderSlotCard = (item: ApparatusSlot, index: number) => {
    const isStaged = stagedSet.has(item.id);
    const isNext = builder.nextRecommendedSlot?.id === item.id;
    const stageCheck = canStageItem(builder.experiment, builder.stagedIds, item.id);
    const isLocked = isBuildRig && !isStaged && !stageCheck.allowed;
    const isRemovableStaged = isBuildRig && isStaged && !item.isBaseAnchor;
    const isDraggable = isBuildRig && (!isStaged || isRemovableStaged);
    const isLifted = builder.draggingId === item.id || (isSettling && ghostItem?.id === item.id);

    return (
      <button
        type="button"
        key={item.id}
        ref={(el) => {
          cardRefs.current[index] = el;
        }}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          builder.toggleItem(item.id);
        }}
        onPointerDown={(e) => handlePointerDown(e, item)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onDragStart={(e) => e.preventDefault()}
        aria-roledescription={isDraggable ? 'draggable apparatus' : undefined}
        title={
          isRemovableStaged
            ? 'Click to unmount, or drag to the "Drop here to unmount" header zone'
            : isDraggable
              ? 'Grab and drag equipment model onto the 3D bench (or click)'
              : undefined
        }
        style={isDraggable ? { touchAction: 'pan-y' } : undefined}
        className={`w-full text-left p-3 rounded-lg border transition-all flex flex-col gap-2 group select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
          isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
        } ${
          isLifted
            ? 'border-dashed border-neutral-400 bg-[#ede7d8]/55 opacity-45 scale-[0.98]'
            : isNext
              ? 'border-[#d94813] bg-white shadow-xs ring-1 ring-[#d94813]/25'
              : isStaged
                ? 'border-[#cdc7b5] bg-white hover:border-neutral-900'
                : isLocked
                  ? 'border-[#ddd7c7] bg-[#ede7d8]/75 opacity-85 hover:border-amber-600'
                  : 'border-[#cdc7b5] bg-[#f8f6f0] hover:border-neutral-900'
        }`}
      >
        <div className="flex items-start justify-between gap-1.5">
          <div>
            <div className="text-xs font-mono font-bold text-neutral-950">{item.name}</div>
            <div className="text-[9px] font-mono font-semibold text-neutral-500 uppercase tracking-wide">
              {item.category} &middot; {item.material}
            </div>
          </div>

          {isStaged ? (
            <span className="flex items-center gap-1 text-[9px] font-mono font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0 border border-emerald-300">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>{item.isBaseAnchor ? 'Base' : 'Staged'}</span>
            </span>
          ) : isNext ? (
            <span className="text-[9px] font-mono font-bold text-[#d94813] bg-orange-50 px-1.5 py-0.5 rounded shrink-0 border border-[#d94813]/40">
              Next Step
            </span>
          ) : isLocked ? (
            <span className="flex items-center gap-1 text-[9px] font-mono font-semibold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded shrink-0 border border-amber-300">
              <Lock className="w-2.5 h-2.5" />
              <span>Locked</span>
            </span>
          ) : (
            <span className="flex items-center gap-0.5 text-[9px] font-mono font-semibold text-neutral-700 bg-[#ede7d8] px-1.5 py-0.5 rounded shrink-0 border border-[#cdc7b5]">
              <GripVertical className="w-2.5 h-2.5" />
              <span>Grab</span>
            </span>
          )}
        </div>

        <div
          className={`w-full h-20 bg-[#f8f6f0] rounded border border-[#e5dfce] flex items-center justify-center text-neutral-800 transition-transform ${
            isLifted ? 'opacity-20 scale-90' : 'group-hover:scale-105'
          }`}
        >
          <ApparatusModelPreview id={item.id} size="card" />
        </div>

        <div className="text-[10px] font-mono text-neutral-600 leading-tight">{item.spec}</div>

        {isLocked && stageCheck.missingNames.length > 0 && (
          <div className="text-[9px] font-mono text-amber-800 bg-amber-50/80 px-2 py-1 rounded border border-amber-200">
            Requires: {stageCheck.missingNames.join(', ')}
          </div>
        )}
      </button>
    );
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`lg:hidden absolute inset-0 z-20 bg-black/25 backdrop-blur-[1px] transition-opacity ${
          builder.draggingId ? 'pointer-events-none opacity-0' : ''
        }`}
      />
      <motion.aside
        ref={drawerRef}
        id="apparatus-catalog-drawer"
        aria-label="Apparatus equipment catalog"
        initial={{ x: -280, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -280, opacity: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="lab-panel-contain absolute lg:static inset-y-0 left-0 z-30 w-72 max-w-[85vw] bg-[#f5f2e9] border-r border-[#cdc7b5] h-full flex flex-col shrink-0 overflow-y-auto overscroll-contain shadow-xl"
      >
        {/* Header & Mode Switcher */}
        <div className="px-4 py-3 border-b border-[#cdc7b5] bg-[#eae5d8] shrink-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-neutral-800" />
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-900">
                APPARATUS RIG
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono font-bold bg-[#ded8c7] text-neutral-900 px-1.5 py-0.5 rounded border border-[#cdc7b5] tabular-nums">
                {stagedCount}/{totalSlots} STAGED
              </span>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close apparatus catalog"
                  className="lg:hidden p-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] text-neutral-700 hover:text-neutral-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Dual Mode Switcher */}
          <div
            role="group"
            aria-label="Apparatus assembly mode"
            className="grid grid-cols-2 gap-1 bg-[#ded8c7] p-0.5 rounded-lg border border-[#cdc7b5] text-[10px] font-mono"
          >
            <button
              type="button"
              aria-pressed={builder.mode === 'pre_assembled'}
              onClick={() => builder.setMode('pre_assembled')}
              className={`py-1.5 rounded font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                builder.mode === 'pre_assembled'
                  ? 'bg-[#141416] text-white'
                  : 'text-neutral-700 hover:text-neutral-950'
              }`}
            >
              Pre-Assembled
            </button>
            <button
              type="button"
              aria-pressed={builder.mode === 'build_rig'}
              onClick={() => builder.setMode('build_rig')}
              className={`py-1.5 rounded font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                builder.mode === 'build_rig'
                  ? 'bg-[#d94813] text-white'
                  : 'text-neutral-700 hover:text-neutral-950'
              }`}
            >
              Build Rig
            </button>
          </div>

        {isBuildRig && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!builder.nextRecommendedSlot}
              onClick={builder.autoAssembleNext}
              className="flex-1 py-1.5 px-2 rounded bg-[#141416] hover:bg-neutral-800 disabled:opacity-45 text-white text-[10px] font-mono font-bold flex items-center justify-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>{builder.nextRecommendedSlot ? 'Auto-Assemble Next' : 'Rig Complete'}</span>
            </button>
            <button
              type="button"
              onClick={builder.resetRig}
              title="Reset bench down to base anchor (R)"
              aria-label="Reset rig to base stand"
              className="p-1.5 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] text-neutral-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isBuildRig && builder.dragAction === 'unmount' && builder.draggingId && (
          (() => {
            const removeCheck = canRemoveItem(builder.experiment, builder.stagedIds, builder.draggingId);
            const unmountZoneProps = { [UNMOUNT_DROPZONE_ATTR]: '' };
            return (
              <div
                {...unmountZoneProps}
                role="region"
                aria-label="Drop here to unmount apparatus"
                className={`rounded-lg border-2 border-dashed px-3 py-2.5 text-[10px] font-mono font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  !removeCheck.allowed
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : builder.isOverUnmountZone
                      ? 'border-red-600 bg-red-100 text-red-900 shadow-inner'
                      : 'border-red-400/80 bg-red-50/80 text-red-800'
                }`}
              >
                {!removeCheck.allowed ? (
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                ) : (
                  <ArrowUpFromLine className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {!removeCheck.allowed
                    ? `Remove ${removeCheck.dependentNames[0] ?? 'dependent'} first`
                    : builder.isOverUnmountZone
                      ? 'Release to unmount'
                      : 'Drop here to unmount'}
                </span>
              </div>
            );
          })()
        )}

        {isBuildRig && builder.dragAction !== 'unmount' && (
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-600 leading-tight">
              <Hand className="w-3 h-3 shrink-0 text-[#d94813]" />
              <span>Drag to bench to mount, drag staged piece here to unmount, or click.</span>
            </p>
            <p className="text-[9px] font-mono text-neutral-500 uppercase tracking-wide">
              Keys: ↑↓ Navigate · M Mount next · R Reset
            </p>
          </div>
        )}
      </div>

      {/* Prerequisite / Blocked Feedback */}
      {builder.blockedReason && (
        <div
          role="status"
          aria-live="polite"
          className="mx-3 mt-3 p-2.5 rounded-lg border border-amber-400 bg-amber-50 text-[11px] font-mono text-amber-950 flex items-start gap-2"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
          <span>{builder.blockedReason}</span>
        </div>
      )}

      {/* Equipment Slots */}
      <div className="p-3 space-y-2.5 flex-1 overflow-y-auto overscroll-contain">
        {builder.slots.map((item, index) => renderSlotCard(item, index))}
      </div>

      {/* Saved Rigs Footer Panel */}
      <div className="border-t border-[#cdc7b5] bg-[#eae5d8] px-3 py-2.5 shrink-0 space-y-2">
        <button
          type="button"
          onClick={() => setShowSavedRigs((prev) => !prev)}
          aria-expanded={showSavedRigs}
          className="w-full flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-900 hover:text-[#d94813] transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 text-[#d94813]" />
            Saved Rigs {user ? `(${savedRigs.length})` : ''}
          </span>
          <span className="text-neutral-600">{showSavedRigs ? 'Hide' : 'Manage'}</span>
        </button>

        {showSavedRigs && (
          <div className="space-y-2 pt-1">
            {!user ? (
              <p className="text-[10px] font-mono text-neutral-700 leading-snug">
                <Link to="/login" className="text-[#d94813] font-bold hover:underline">
                  Sign in
                </Link>{' '}
                to save and reload custom bench rigs.
              </p>
            ) : (
              <>
                <form onSubmit={handleSaveCurrentRig} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={rigNameInput}
                    onChange={(e) => setRigNameInput(e.target.value)}
                    placeholder="Rig name (e.g. Partial Setup)"
                    aria-label="Saved rig name"
                    maxLength={80}
                    className="flex-1 min-w-0 rounded border border-[#cdc7b5] bg-[#f5f2e9] px-2 py-1 text-[11px] font-mono text-neutral-900 focus:outline-none focus:border-[#141416]"
                  />
                  <button
                    type="submit"
                    disabled={rigBusy}
                    className="px-2.5 py-1 rounded bg-[#141416] text-white text-[10px] font-mono font-bold hover:bg-neutral-800 disabled:opacity-50 shrink-0"
                  >
                    {rigBusy ? '...' : 'Save'}
                  </button>
                </form>

                {rigNotice && (
                  <p role="status" aria-live="polite" className="text-[10px] font-mono text-neutral-800">
                    {rigNotice}
                  </p>
                )}

                {savedRigs.length === 0 ? (
                  <p className="text-[10px] font-mono text-neutral-600">
                    No saved rigs for this experiment yet.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-32 overflow-y-auto overscroll-contain pr-0.5">
                    {savedRigs.map((rig) => (
                      <div
                        key={rig.id}
                        className="flex items-center justify-between gap-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] px-2 py-1"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            builder.loadRig(rig.mode, rig.stagedIds);
                            setRigNotice(`Loaded "${rig.name}".`);
                          }}
                          className="flex-1 min-w-0 text-left flex items-center gap-1.5 text-[10px] font-mono text-neutral-900 hover:text-[#d94813] truncate"
                          title={`Load ${rig.name} (${rig.stagedIds.length} staged)`}
                        >
                          <FolderOpen className="w-3 h-3 shrink-0 text-[#d94813]" />
                          <span className="truncate font-semibold">{rig.name}</span>
                          <span className="text-neutral-500 shrink-0">({rig.stagedIds.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSavedRig(rig.id)}
                          aria-label={`Delete saved rig ${rig.name}`}
                          className="p-0.5 text-neutral-500 hover:text-red-700 shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {ghostItem &&
        createPortal(
          (() => {
            const isUnmount = ghostAction === 'unmount';
            const stageCheck = canStageItem(builder.experiment, builder.stagedIds, ghostItem.id);
            const removeCheck = canRemoveItem(builder.experiment, builder.stagedIds, ghostItem.id);
            const over = builder.isOverBench && !isSettling;
            // When over the 3D bench and prerequisites are satisfied, the real 3D Three.js model
            // takes over directly under the cursor inside the WebGL scene.
            const handedOffTo3DScene = !isUnmount && over && stageCheck.allowed;

            return (
              <div
                ref={ghostRef}
                aria-hidden="true"
                style={{ width: GHOST_SIZE, height: GHOST_SIZE, willChange: 'transform' }}
                className="fixed left-0 top-0 z-[1000] pointer-events-none select-none flex flex-col items-center justify-center"
              >
                <div
                  style={{
                    filter:
                      'drop-shadow(0 18px 20px rgba(20, 20, 22, 0.38)) drop-shadow(0 4px 6px rgba(20, 20, 22, 0.22))',
                  }}
                  className={`transition-all duration-150 flex flex-col items-center ${
                    handedOffTo3DScene ? 'opacity-0 scale-75' : 'opacity-100 scale-100'
                  }`}
                >
                  <ApparatusModelPreview id={ghostItem.id} size="held" />

                  {isUnmount ? (
                    !removeCheck.allowed ? (
                      <span className="-mt-1 px-2 py-0.5 rounded-full bg-amber-950/90 text-amber-100 border border-amber-400/70 text-[9px] font-mono font-bold whitespace-nowrap shadow-md">
                        Remove {removeCheck.dependentNames[0] ?? 'dependent'} first
                      </span>
                    ) : builder.isOverUnmountZone ? (
                      <span className="-mt-1 px-2 py-0.5 rounded-full bg-red-700/95 text-white border border-red-300 text-[9px] font-mono font-bold whitespace-nowrap shadow-md">
                        Release to unmount
                      </span>
                    ) : null
                  ) : !stageCheck.allowed ? (
                    <span className="-mt-1 px-2 py-0.5 rounded-full bg-amber-950/90 text-amber-100 border border-amber-400/70 text-[9px] font-mono font-bold whitespace-nowrap shadow-md">
                      Needs {stageCheck.missingNames[0] ?? 'prerequisite'}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })(),
          document.body
        )}
      </motion.aside>
    </>
  );
};

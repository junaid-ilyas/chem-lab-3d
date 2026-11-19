import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  GripVertical,
  Hand,
  Layers,
  Lock,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { ApparatusBuilderController } from '../hooks/useApparatusBuilder';
import { ApparatusSlot, canStageItem } from '../services/apparatusRig';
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

interface DragSession {
  item: ApparatusSlot;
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

function ghostTransform(x: number, y: number, tilt: number, extra = ''): string {
  return `translate3d(${x - GHOST_GRAB_X}px, ${y - GHOST_GRAB_Y}px, 0) rotate(${tilt}deg) ${extra}`.trim();
}

export const ApparatusCatalog: React.FC<ApparatusCatalogProps> = ({ isOpen, builder, onClose }) => {
  const dragRef = useRef<DragSession | null>(null);
  const suppressClickRef = useRef(false);
  const ghostRef = useRef<HTMLDivElement>(null);
  const [ghostItem, setGhostItem] = useState<ApparatusSlot | null>(null);
  const [isSettling, setIsSettling] = useState(false);
  const { endDrag } = builder;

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
    if (!isBuildRig || stagedSet.has(item.id) || isSettling) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClickRef.current = false;
    dragRef.current = {
      item,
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

    const check = canStageItem(builder.experiment, builder.stagedIds, d.item.id);

    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
      d.active = true;
      suppressClickRef.current = true;
      document.body.style.cursor = 'grabbing';
      d.x = e.clientX;
      d.y = e.clientY;
      const overBench = isPointOverBench(d.x, d.y);
      setGhostItem(d.item);
      builder.beginDrag(d.item.id);
      builder.setOverBench(overBench);
      setLiveApparatusDrag({
        slotId: d.item.id,
        allowed: check.allowed,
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
    const overBench = isPointOverBench(d.x, d.y);
    builder.setOverBench(overBench);
    setLiveApparatusDrag({
      slotId: d.item.id,
      allowed: check.allowed,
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

  const renderSlotCard = (item: ApparatusSlot) => {
    const isStaged = stagedSet.has(item.id);
    const isNext = builder.nextRecommendedSlot?.id === item.id;
    const stageCheck = canStageItem(builder.experiment, builder.stagedIds, item.id);
    const isLocked = isBuildRig && !isStaged && !stageCheck.allowed;
    const isDraggable = isBuildRig && !isStaged;
    const isLifted = builder.draggingId === item.id || (isSettling && ghostItem?.id === item.id);

    return (
      <button
        type="button"
        key={item.id}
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
        title={isDraggable ? 'Grab and drag equipment model onto the 3D bench (or click)' : undefined}
        style={isDraggable ? { touchAction: 'pan-y' } : undefined}
        className={`w-full text-left p-3 rounded-lg border transition-all flex flex-col gap-2 group select-none ${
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
        id="apparatus-catalog-drawer"
        aria-label="Apparatus equipment catalog"
        initial={{ x: -280, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -280, opacity: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="lab-panel-contain absolute lg:static inset-y-0 left-0 z-30 w-72 max-w-[85vw] bg-[#f5f2e9] border-r border-[#cdc7b5] h-full flex flex-col shrink-0 overflow-y-auto shadow-xl"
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
                  className="lg:hidden p-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] text-neutral-700 hover:text-neutral-950 transition-colors"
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
              className={`py-1.5 rounded font-bold transition-colors ${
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
              className={`py-1.5 rounded font-bold transition-colors ${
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
              className="flex-1 py-1.5 px-2 rounded bg-[#141416] hover:bg-neutral-800 disabled:opacity-45 text-white text-[10px] font-mono font-bold flex items-center justify-center gap-1 transition-colors"
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>{builder.nextRecommendedSlot ? 'Auto-Assemble Next' : 'Rig Complete'}</span>
            </button>
            <button
              type="button"
              onClick={builder.resetRig}
              title="Reset bench down to base anchor"
              aria-label="Reset rig to base stand"
              className="p-1.5 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] text-neutral-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isBuildRig && (
          <p className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-600 leading-tight">
            <Hand className="w-3 h-3 shrink-0 text-[#d94813]" />
            <span>Grab an equipment model and drag it onto the 3D rig (or tap).</span>
          </p>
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
      <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
        {builder.slots.map(renderSlotCard)}
      </div>

      {ghostItem &&
        createPortal(
          (() => {
            const check = canStageItem(builder.experiment, builder.stagedIds, ghostItem.id);
            const over = builder.isOverBench && !isSettling;
            // When over the 3D bench and prerequisites are satisfied, the real 3D Three.js model
            // takes over directly under the cursor inside the WebGL scene.
            const handedOffTo3DScene = over && check.allowed;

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

                  {!check.allowed && (
                    <span className="-mt-1 px-2 py-0.5 rounded-full bg-amber-950/90 text-amber-100 border border-amber-400/70 text-[9px] font-mono font-bold whitespace-nowrap shadow-md">
                      Needs {check.missingNames[0] ?? 'prerequisite'}
                    </span>
                  )}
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

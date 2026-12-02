import * as THREE from 'three';
import type { Camera, Object3D } from 'three';
import { audioEngine } from './audioEngine';

export interface SocketScreenProjection {
  /** Viewport clientX of the 3D mounting socket. */
  clientX: number;
  /** Viewport clientY of the 3D mounting socket. */
  clientY: number;
  /** Canvas-local X in CSS pixels. */
  localX: number;
  /** Canvas-local Y in CSS pixels. */
  localY: number;
  /** Whether the 3D piece is currently locked into the magnetic snap zone. */
  snapped: boolean;
  /** Screen distance in px from cursor to 3D mounting socket. */
  distancePx: number;
}

export interface LiveApparatusDragState {
  slotId: string | null;
  action: 'mount' | 'unmount';
  allowed: boolean;
  overBench: boolean;
  clientX: number;
  clientY: number;
  socket: SocketScreenProjection | null;
}

const liveDragState: LiveApparatusDragState = {
  slotId: null,
  action: 'mount',
  allowed: false,
  overBench: false,
  clientX: 0,
  clientY: 0,
  socket: null,
};

const activeSettlingUntil = new Map<string, number>();
const listeners = new Set<() => void>();

let viewportResizeEpoch = 0;
if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    viewportResizeEpoch++;
  });
}

function notifyListeners() {
  for (const fn of listeners) fn();
}

export function setLiveApparatusDrag(patch: Partial<LiveApparatusDragState>): void {
  let changed = false;
  if (patch.slotId !== undefined && patch.slotId !== liveDragState.slotId) {
    liveDragState.slotId = patch.slotId;
    liveDragState.socket = null;
    changed = true;
  }
  if (patch.action !== undefined && patch.action !== liveDragState.action) {
    liveDragState.action = patch.action;
    if (patch.action === 'unmount') liveDragState.socket = null;
    changed = true;
  }
  if (patch.allowed !== undefined && patch.allowed !== liveDragState.allowed) {
    liveDragState.allowed = patch.allowed;
    changed = true;
  }
  if (patch.overBench !== undefined && patch.overBench !== liveDragState.overBench) {
    liveDragState.overBench = patch.overBench;
    if (!patch.overBench) liveDragState.socket = null;
    changed = true;
  }
  if (patch.clientX !== undefined) liveDragState.clientX = patch.clientX;
  if (patch.clientY !== undefined) liveDragState.clientY = patch.clientY;
  if (changed) notifyListeners();
}

export function clearLiveApparatusDrag(): void {
  if (
    liveDragState.slotId !== null ||
    liveDragState.action !== 'mount' ||
    liveDragState.overBench ||
    liveDragState.socket !== null
  ) {
    liveDragState.slotId = null;
    liveDragState.action = 'mount';
    liveDragState.allowed = false;
    liveDragState.overBench = false;
    liveDragState.socket = null;
    notifyListeners();
  }
}

export function getLiveApparatusDrag(): Readonly<LiveApparatusDragState> {
  return liveDragState;
}

export function subscribeLiveApparatusDrag(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * True while the user is actively carrying an allowed piece over the 3D workbench.
 * Used by each 3D canvas's `hasPiece(id)` helper so the real 3D model renders live
 * in the scene under the user's cursor before they even release the mouse button.
 */
export function isSlotLivePreviewed(slotId: string): boolean {
  return (
    liveDragState.slotId === slotId &&
    liveDragState.action === 'mount' &&
    liveDragState.overBench &&
    liveDragState.allowed
  );
}

/** True while a freshly dropped piece is completing its settle animation. */
export function isSlotSettling(slotId: string, now = performance.now()): boolean {
  const until = activeSettlingUntil.get(slotId);
  return until !== undefined && now < until;
}

export interface RigSlotTarget {
  id: string;
  objects: Array<Object3D | null | undefined>;
  /** 3D world center / mounting socket of this piece on the bench. */
  anchor: [number, number, number];
}

export type RigPlacementInput = RigSlotTarget | Object3D | null | undefined;

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface SlotTrack {
  seeded: boolean;
  visible: boolean;
  startedAt: number;
  wasLiveDragging: boolean;
  wasSnapped: boolean;
  dragOffset: Vec3;
  releaseOffset: Vec3;
  appliedObjects: Array<{ obj: Object3D; dx: number; dy: number; dz: number }>;
}

export interface RigPlacementAnimator {
  /**
   * Call after `renderer.render` (and defensively at the top of each frame).
   * Removes the temporary 3D drag/settle offset so the canvas's own positioning
   * code always works against true resting coordinates.
   */
  restore: () => void;
  /**
   * Call right before `renderer.render`. Moves any piece currently being dragged
   * over the bench to follow the user's cursor in 3D space (with magnetic socket
   * attraction), and settles newly dropped pieces into their mounted socket.
   */
  apply: (
    targets: RigPlacementInput[],
    camera?: Camera,
    domElement?: HTMLElement | null,
    now?: number
  ) => void;
}

const DEFAULT_DROP_HEIGHT = 0.55;
const DEFAULT_DURATION_MS = 620;
/** Screen distance (px) within which the 3D model magnetically locks into its socket. */
const SNAP_LOCK_PX = 46;
/** Screen distance (px) within which magnetic pull begins guiding the 3D model to its socket. */
const SNAP_PULL_PX = 124;

/** 1 → 0 with a subtle damped settle that never dips below the resting socket. */
function settleCurve(p: number): number {
  const decay = Math.pow(1 - p, 2.35);
  return decay * Math.abs(Math.cos(p * Math.PI * 1.2));
}

function isSlotTarget(item: RigPlacementInput): item is RigSlotTarget {
  return !!item && typeof item === 'object' && 'id' in item && 'objects' in item && 'anchor' in item;
}

export function createRigPlacementAnimator(options?: {
  dropHeight?: number;
  durationMs?: number;
}): RigPlacementAnimator {
  const dropHeight = options?.dropHeight ?? DEFAULT_DROP_HEIGHT;
  const duration = options?.durationMs ?? DEFAULT_DURATION_MS;
  const reduceMotion =
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const slotTracks = new Map<string, SlotTrack>();
  const legacyTracks = new Map<
    Object3D,
    { visible: boolean; startedAt: number; appliedOffset: number }
  >();

  const _anchorWorld = new THREE.Vector3();
  const _proj = new THREE.Vector3();
  const _cursorWorld = new THREE.Vector3();

  let cachedRect: DOMRect | null = null;
  let cachedRectEl: HTMLElement | null = null;
  let cachedResizeEpoch = -1;
  let prevNow = 0;

  function getOrCreateSlotTrack(id: string): SlotTrack {
    let t = slotTracks.get(id);
    if (!t) {
      t = {
        seeded: false,
        visible: false,
        startedAt: -Infinity,
        wasLiveDragging: false,
        wasSnapped: false,
        dragOffset: { x: 0, y: 0, z: 0 },
        releaseOffset: { x: 0, y: dropHeight, z: 0 },
        appliedObjects: [],
      };
      slotTracks.set(id, t);
    }
    return t;
  }

  return {
    restore() {
      for (const track of slotTracks.values()) {
        if (track.appliedObjects.length > 0) {
          for (const entry of track.appliedObjects) {
            entry.obj.position.x -= entry.dx;
            entry.obj.position.y -= entry.dy;
            entry.obj.position.z -= entry.dz;
          }
          track.appliedObjects.length = 0;
        }
      }
      for (const [obj, track] of legacyTracks) {
        if (track.appliedOffset !== 0) {
          obj.position.y -= track.appliedOffset;
          track.appliedOffset = 0;
        }
      }
    },

    apply(targets, camera, domElement, now = performance.now()) {
      const deltaSec = prevNow > 0 ? Math.min(Math.max((now - prevNow) / 1000, 0), 0.1) : 1 / 60;
      prevNow = now;

      for (const item of targets) {
        if (!item) continue;

        if (!isSlotTarget(item)) {
          // Legacy fallback if a raw Object3D is passed
          const obj = item;
          let track = legacyTracks.get(obj);
          if (!track) {
            legacyTracks.set(obj, { visible: obj.visible, startedAt: -Infinity, appliedOffset: 0 });
            continue;
          }
          if (obj.visible && !track.visible && !reduceMotion) {
            track.startedAt = now;
          }
          track.visible = obj.visible;
          if (!obj.visible) continue;
          const p = (now - track.startedAt) / duration;
          if (p >= 0 && p < 1) {
            const offset = dropHeight * settleCurve(p);
            obj.position.y += offset;
            track.appliedOffset = offset;
          }
          continue;
        }

        const slot = item;
        const validObjects = slot.objects.filter((o): o is Object3D => !!o);
        const anyVisible = validObjects.some((o) => o.visible);
        const track = getOrCreateSlotTrack(slot.id);

        if (!track.seeded) {
          track.seeded = true;
          track.visible = anyVisible;
          continue;
        }

        const livePreview = isSlotLivePreviewed(slot.id);

        if (livePreview && anyVisible && camera && domElement) {
          if (
            !cachedRect ||
            cachedRectEl !== domElement ||
            cachedResizeEpoch !== viewportResizeEpoch ||
            !track.wasLiveDragging
          ) {
            cachedRect = domElement.getBoundingClientRect();
            cachedRectEl = domElement;
            cachedResizeEpoch = viewportResizeEpoch;
          }
          const rect = cachedRect;
          if (rect.width > 0 && rect.height > 0) {
            _anchorWorld.set(slot.anchor[0], slot.anchor[1], slot.anchor[2]);
            _proj.copy(_anchorWorld).project(camera);
            if (_proj.z > 1) {
              if (liveDragState.socket !== null) {
                liveDragState.socket = null;
                notifyListeners();
              }
              continue;
            }

            const socketLocalX = (_proj.x * 0.5 + 0.5) * rect.width;
            const socketLocalY = (-_proj.y * 0.5 + 0.5) * rect.height;
            const socketClientX = rect.left + socketLocalX;
            const socketClientY = rect.top + socketLocalY;

            const cursorLocalX = liveDragState.clientX - rect.left;
            const cursorLocalY = liveDragState.clientY - rect.top;
            const distPx = Math.hypot(
              liveDragState.clientX - socketClientX,
              liveDragState.clientY - socketClientY
            );
            const snapped = distPx <= SNAP_LOCK_PX;

            // Project cursor onto the 3D plane at the mounting socket's camera depth
            const cursorNdcX = (cursorLocalX / rect.width) * 2 - 1;
            const cursorNdcY = -(cursorLocalY / rect.height) * 2 + 1;
            _cursorWorld.set(cursorNdcX, cursorNdcY, _proj.z).unproject(camera);

            const rawDx = _cursorWorld.x - _anchorWorld.x;
            const rawDy = _cursorWorld.y - _anchorWorld.y;
            const rawDz = _cursorWorld.z - _anchorWorld.z;

            // Magnetic pull toward the 3D mounting socket when close
            let pull = 1;
            if (snapped) {
              pull = 0;
            } else if (distPx < SNAP_PULL_PX) {
              const u = (distPx - SNAP_LOCK_PX) / (SNAP_PULL_PX - SNAP_LOCK_PX);
              pull = u * u * (3 - 2 * u);
            }

            const targetDx = rawDx * pull;
            const targetDy = rawDy * pull;
            const targetDz = rawDz * pull;

            if (!track.wasLiveDragging) {
              track.dragOffset.x = targetDx;
              track.dragOffset.y = targetDy;
              track.dragOffset.z = targetDz;
            } else {
              const lambda = snapped ? 28 : 38;
              track.dragOffset.x = THREE.MathUtils.damp(track.dragOffset.x, targetDx, lambda, deltaSec);
              track.dragOffset.y = THREE.MathUtils.damp(track.dragOffset.y, targetDy, lambda, deltaSec);
              track.dragOffset.z = THREE.MathUtils.damp(track.dragOffset.z, targetDz, lambda, deltaSec);
            }

            if (snapped && !track.wasSnapped) {
              audioEngine.playStopcockClick();
            }
            track.wasSnapped = snapped;
            track.wasLiveDragging = true;

            for (const obj of validObjects) {
              if (!obj.visible) continue;
              obj.position.x += track.dragOffset.x;
              obj.position.y += track.dragOffset.y;
              obj.position.z += track.dragOffset.z;
              track.appliedObjects.push({
                obj,
                dx: track.dragOffset.x,
                dy: track.dragOffset.y,
                dz: track.dragOffset.z,
              });
            }

            const prevSocket = liveDragState.socket;
            const socketChanged =
              !prevSocket ||
              prevSocket.snapped !== snapped ||
              Math.abs(prevSocket.clientX - socketClientX) > 0.5 ||
              Math.abs(prevSocket.clientY - socketClientY) > 0.5;

            liveDragState.socket = {
              clientX: socketClientX,
              clientY: socketClientY,
              localX: socketLocalX,
              localY: socketLocalY,
              snapped,
              distancePx: distPx,
            };
            if (socketChanged) notifyListeners();
            continue;
          }
        }

        // Transition out of live drag (either dropped onto the bench or dragged back off)
        if (track.wasLiveDragging) {
          track.wasLiveDragging = false;
          track.wasSnapped = false;
          if (anyVisible && !reduceMotion) {
            const dist3d = Math.hypot(
              track.dragOffset.x,
              track.dragOffset.y,
              track.dragOffset.z
            );
            if (dist3d < 0.09) {
              // Released while magnetically seated in socket: subtle vertical seat-in tap
              track.releaseOffset = { x: 0, y: 0.14, z: 0 };
            } else {
              // Glide smoothly from exact 3D release point into the mounted socket
              track.releaseOffset = {
                x: track.dragOffset.x,
                y: track.dragOffset.y,
                z: track.dragOffset.z,
              };
            }
            track.startedAt = now;
            activeSettlingUntil.set(slot.id, now + duration);
          }
          track.visible = anyVisible;
        } else {
          // Mounted via click / Auto-Assemble Next
          if (anyVisible && !track.visible && !reduceMotion) {
            track.releaseOffset = { x: 0, y: dropHeight, z: 0 };
            track.startedAt = now;
            activeSettlingUntil.set(slot.id, now + duration);
          }
          track.visible = anyVisible;
        }

        if (!anyVisible) continue;

        const p = (now - track.startedAt) / duration;
        if (p >= 0 && p < 1) {
          const s = settleCurve(p);
          const dx = track.releaseOffset.x * s;
          const dy = track.releaseOffset.y * s;
          const dz = track.releaseOffset.z * s;
          for (const obj of validObjects) {
            if (!obj.visible) continue;
            obj.position.x += dx;
            obj.position.y += dy;
            obj.position.z += dz;
            track.appliedObjects.push({ obj, dx, dy, dz });
          }
        }
      }
    },
  };
}

import React, { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, CheckCircle2, Lock } from 'lucide-react';
import { ApparatusBuilderController } from '../hooks/useApparatusBuilder';
import { canRemoveItem, canStageItem } from '../services/apparatusRig';
import {
  getLiveApparatusDrag,
  SocketScreenProjection,
  subscribeLiveApparatusDrag,
} from '../services/rigPlacementAnimator';
import { BENCH_DROPZONE_ATTR } from './ApparatusCatalog';

interface BenchDropZoneProps {
  builder: ApparatusBuilderController;
}

/**
 * Full-viewport drop target shown over the 3D bench while a piece of apparatus
 * is being carried from the catalog. When an allowed piece enters the 3D bench,
 * the actual 3D WebGL model tracks the pointer in 3D space and this overlay
 * displays a 3D socket target reticle at the exact projected mounting location.
 */
export const BenchDropZone: React.FC<BenchDropZoneProps> = ({ builder }) => {
  const [socket, setSocket] = useState<SocketScreenProjection | null>(() =>
    getLiveApparatusDrag().socket
  );

  useEffect(() => {
    if (!builder.draggingId) {
      setSocket(null);
      return;
    }
    const sync = () => {
      const live = getLiveApparatusDrag();
      setSocket(live.socket ? { ...live.socket } : null);
    };
    sync();
    return subscribeLiveApparatusDrag(sync);
  }, [builder.draggingId]);

  if (!builder.draggingId) return null;

  const item = builder.slots.find((s) => s.id === builder.draggingId);
  if (!item) return null;

  const isUnmounting = builder.dragAction === 'unmount';

  if (isUnmounting) {
    const removeCheck = canRemoveItem(builder.experiment, builder.stagedIds, item.id);
    const overUnmount = builder.isOverUnmountZone;
    const tone = !removeCheck.allowed
      ? 'border-amber-500/60 bg-amber-300/5'
      : overUnmount
        ? 'border-red-500/70 bg-red-400/[0.05]'
        : 'border-[#141416]/30 bg-[#141416]/[0.02]';

    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[60] pointer-events-none p-3"
      >
        <div
          className={`relative w-full h-full rounded-2xl border-2 border-dashed transition-colors duration-150 ${tone}`}
        >
          <div className="absolute top-4 left-1/2 -translate-x-1/2 max-w-[calc(100%-2rem)] pointer-events-none">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-sm text-[11px] font-mono font-semibold whitespace-nowrap overflow-hidden text-ellipsis ${
                !removeCheck.allowed
                  ? 'bg-amber-50 border-amber-400 text-amber-950'
                  : overUnmount
                    ? 'bg-red-600 border-red-700 text-white'
                    : 'bg-[#f5f2e9]/95 border-[#cdc7b5] text-[#141416]'
              }`}
            >
              {!removeCheck.allowed ? (
                <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
              ) : (
                <ArrowUpFromLine className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {!removeCheck.allowed
                  ? `Remove ${removeCheck.dependentNames.join(' & ')} first`
                  : overUnmount
                    ? `Release to unmount ${item.name}`
                    : `Drop ${item.name} onto the catalog unmount zone to remove`}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const check = canStageItem(builder.experiment, builder.stagedIds, item.id);
  const over = builder.isOverBench;
  const allowed = check.allowed;
  const snapped = !!(allowed && over && socket?.snapped);

  const tone = !allowed
    ? over
      ? 'border-amber-500/80 bg-amber-400/10'
      : 'border-amber-500/50 bg-amber-300/5'
    : snapped
      ? 'border-emerald-500 bg-emerald-400/[0.06]'
      : over
        ? 'border-emerald-500/70 bg-transparent'
        : 'border-[#141416]/40 bg-[#141416]/[0.03]';

  const dropZoneProps = { [BENCH_DROPZONE_ATTR]: '' };

  return (
    <div
      {...dropZoneProps}
      aria-hidden="true"
      className="absolute inset-0 z-[60] pointer-events-auto p-3"
    >
      <div
        className={`relative w-full h-full rounded-2xl border-2 border-dashed transition-colors duration-150 ${tone}`}
      >
        {/* Projected 3D Mounting Socket Target Reticle */}
        {allowed && over && socket && (
          <div
            style={{
              left: `${socket.localX - 12}px`,
              top: `${socket.localY - 12}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
          >
            <div
              className={`relative flex items-center justify-center rounded-full transition-all duration-150 ${
                snapped
                  ? 'w-20 h-20 border-2 border-emerald-500 bg-emerald-400/20 shadow-[0_0_24px_rgba(16,185,129,0.45)] scale-95'
                  : 'w-24 h-24 border-2 border-dashed border-[#d94813] bg-[#d94813]/10 animate-pulse'
              }`}
            >
              <div
                className={`w-3 h-3 rounded-full transition-colors ${
                  snapped ? 'bg-emerald-500' : 'bg-[#d94813]'
                }`}
              />
            </div>
            <span
              className={`mt-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider shadow-sm whitespace-nowrap border ${
                snapped
                  ? 'bg-emerald-950/90 text-emerald-200 border-emerald-400'
                  : 'bg-[#141416]/85 text-[#f5f2e9] border-[#cdc7b5]/50'
              }`}
            >
              {snapped ? 'Socket Locked · Release' : 'Mount Socket'}
            </span>
          </div>
        )}

        {/* Fallback bench target before cursor enters 3D viewport */}
        {(!over || !allowed) && (
          <div className="absolute left-1/2 bottom-[18%] -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
            <div
              className={`w-40 h-10 rounded-[50%] border-2 transition-all duration-200 ${
                !allowed
                  ? 'border-amber-500/70 bg-amber-400/10'
                  : 'border-[#141416]/40 bg-[#141416]/5 animate-pulse'
              }`}
            />
          </div>
        )}

        {/* Top status pill */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 max-w-[calc(100%-2rem)] pointer-events-none">
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-sm text-[11px] font-mono font-semibold whitespace-nowrap overflow-hidden text-ellipsis ${
              !allowed
                ? 'bg-amber-50 border-amber-400 text-amber-950'
                : snapped
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : over
                    ? 'bg-emerald-50/95 border-emerald-500 text-emerald-950'
                    : 'bg-[#f5f2e9]/95 border-[#cdc7b5] text-[#141416]'
            }`}
          >
            {!allowed ? (
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
            ) : snapped ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-white" />
            ) : (
              <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {!allowed
                ? `Mount ${check.missingNames.join(' & ')} first`
                : snapped
                  ? `${item.name} aligned in socket — release to lock`
                  : over
                    ? `Guide 3D ${item.name} to socket (or release to mount)`
                    : `Drag ${item.name} onto the 3D bench`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

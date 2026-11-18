import React from 'react';
import { Layers, Sparkles, Wrench } from 'lucide-react';
import { ApparatusBuilderController } from '../hooks/useApparatusBuilder';
import { BenchDropZone } from './BenchDropZone';

interface RigStatusBannerProps {
  builder: ApparatusBuilderController;
  onOpenDrawer: () => void;
}

export const RigStatusBanner: React.FC<RigStatusBannerProps> = ({ builder, onOpenDrawer }) => {
  if (builder.mode !== 'build_rig') return null;

  const stagedCount = builder.stagedIds.length;
  const totalCount = builder.slots.length;

  return (
    <>
    <BenchDropZone builder={builder} />
    <div
      role="status"
      aria-live="polite"
      className="absolute bottom-3 left-4 z-20 pointer-events-auto max-w-[calc(100%-2rem)]"
    >
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9]/95 shadow-sm text-[11px] font-mono text-[#141416]">
        <Wrench className="w-3.5 h-3.5 text-[#d94813] shrink-0" />
        <span className="font-bold whitespace-nowrap">
          Rig {stagedCount}/{totalCount}
        </span>

        {!builder.readyCheck.ready ? (
          <span className="text-neutral-700 hidden md:inline">
            Missing: {builder.readyCheck.missingNames.slice(0, 2).join(', ')}
            {builder.readyCheck.missingNames.length > 2
              ? ` +${builder.readyCheck.missingNames.length - 2}`
              : ''}
          </span>
        ) : (
          <span className="text-emerald-800 font-semibold whitespace-nowrap">Ready to run</span>
        )}

        {builder.nextRecommendedSlot && (
          <button
            type="button"
            onClick={builder.autoAssembleNext}
            className="px-2 py-0.5 rounded bg-[#141416] hover:bg-neutral-800 text-white font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>Snap {builder.nextRecommendedSlot.name}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenDrawer}
          className="px-2 py-0.5 rounded border border-[#cdc7b5] bg-[#eae5d8] hover:bg-[#ded8c7] text-[#141416] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
        >
          <Layers className="w-3 h-3" />
          <span>Catalog</span>
        </button>
      </div>
    </div>
    </>
  );
};

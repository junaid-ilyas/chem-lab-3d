import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Layers, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { ApparatusBuilderController } from '../hooks/useApparatusBuilder';
import { ApparatusSlot, canStageItem } from '../services/apparatusRig';

interface ApparatusCatalogProps {
  isOpen: boolean;
  builder: ApparatusBuilderController;
}

function SlotGlyph({ id }: { id: string }) {
  switch (id) {
    case 'retort_stand':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <line x1="8" y1="42" x2="40" y2="42" strokeWidth="4" />
          <line x1="16" y1="42" x2="16" y2="6" strokeWidth="2.5" />
        </svg>
      );
    case 'burette_clamp':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <line x1="12" y1="24" x2="32" y2="24" strokeWidth="2.5" />
          <rect x="8" y="19" width="7" height="10" rx="1" fill="#262626" />
          <path d="M 32 18 C 38 18 38 30 32 30" stroke="#b91c1c" strokeWidth="2.4" />
        </svg>
      );
    case 'burette':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <rect x="21" y="4" width="6" height="30" rx="1" />
          <line x1="22" y1="9" x2="26" y2="9" />
          <line x1="22" y1="14" x2="26" y2="14" />
          <line x1="22" y1="19" x2="26" y2="19" />
          <circle cx="24" cy="37" r="3" fill="#ea580c" />
          <line x1="24" y1="40" x2="24" y2="46" />
        </svg>
      );
    case 'erlenmeyer':
    case 'boiling_flask':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <path d="M 21 6 L 27 6 L 27 14 L 38 38 L 10 38 L 21 14 Z" />
          <line x1="19" y1="6" x2="29" y2="6" strokeWidth="3" />
          <path d="M 14 34 L 34 34" stroke="#ea580c" strokeWidth="2" strokeDasharray="2 2" />
        </svg>
      );
    case 'ph_electrode':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <rect x="22" y="6" width="4" height="28" rx="1" fill="#1e293b" />
          <circle cx="24" cy="38" r="4" fill="#38bdf8" />
          <path d="M 24 6 Q 32 2 38 8" strokeWidth="2" />
        </svg>
      );
    case 'ph_meter':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <rect x="10" y="8" width="28" height="32" rx="2" fill="#e2ded4" />
          <rect x="14" y="12" width="20" height="16" rx="1" fill="#edf3eb" stroke="#1e293b" />
          <circle cx="18" cy="34" r="2" fill="#0f172a" />
          <circle cx="24" cy="34" r="2" fill="#0f172a" />
          <circle cx="30" cy="34" r="2" fill="#0f172a" />
        </svg>
      );
    case 'liebig_condenser':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <rect x="10" y="20" width="28" height="8" rx="1" transform="rotate(-30 24 24)" />
          <line x1="4" y1="24" x2="44" y2="24" transform="rotate(-30 24 24)" strokeWidth="1.5" />
        </svg>
      );
    case 'bunsen_burner':
    case 'heating_mantle':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <rect x="14" y="38" width="20" height="4" fill="#262626" />
          <line x1="24" y1="38" x2="24" y2="18" strokeWidth="4" />
          <path d="M 24 16 Q 28 8 24 4 Q 20 8 24 16" fill="#38bdf8" stroke="#0284c7" />
        </svg>
      );
    case 'tube_rack':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <rect x="8" y="34" width="32" height="5" rx="1" fill="#d6c6a8" />
          <rect x="12" y="10" width="5" height="24" rx="2.5" />
          <rect x="21.5" y="10" width="5" height="24" rx="2.5" />
          <rect x="31" y="10" width="5" height="24" rx="2.5" />
        </svg>
      );
    case 'buchner_funnel':
    case 'receiver_manifold':
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <polygon points="14,10 34,10 28,22 20,22" fill="#f5f5f4" />
          <path d="M 20 22 L 28 22 L 34 40 L 14 40 Z" />
        </svg>
      );
    default:
      return (
        <svg className="w-10 h-10 stroke-neutral-900 fill-none" viewBox="0 0 48 48" strokeWidth="2">
          <rect x="12" y="12" width="24" height="26" rx="2" fill="#e0f2fe" />
          <line x1="10" y1="12" x2="38" y2="12" strokeWidth="2.5" />
        </svg>
      );
  }
}

export const ApparatusCatalog: React.FC<ApparatusCatalogProps> = ({ isOpen, builder }) => {
  if (!isOpen) return null;

  const stagedSet = new Set(builder.stagedIds);
  const totalSlots = builder.slots.length;
  const stagedCount = builder.stagedIds.length;
  const isBuildRig = builder.mode === 'build_rig';

  const renderSlotCard = (item: ApparatusSlot) => {
    const isStaged = stagedSet.has(item.id);
    const isNext = builder.nextRecommendedSlot?.id === item.id;
    const stageCheck = canStageItem(builder.experiment, builder.stagedIds, item.id);
    const isLocked = isBuildRig && !isStaged && !stageCheck.allowed;

    return (
      <button
        type="button"
        key={item.id}
        onClick={() => builder.toggleItem(item.id)}
        className={`w-full text-left p-3 rounded-lg border transition-all flex flex-col gap-2 cursor-pointer group ${
          isNext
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
            <span className="text-[9px] font-mono font-semibold text-neutral-700 bg-[#ede7d8] px-1.5 py-0.5 rounded shrink-0 border border-[#cdc7b5]">
              Mount
            </span>
          )}
        </div>

        <div className="w-full h-14 bg-[#f8f6f0] rounded border border-[#e5dfce] flex items-center justify-center text-neutral-800 group-hover:scale-102 transition-transform">
          <SlotGlyph id={item.id} />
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
    <motion.aside
      id="apparatus-catalog-drawer"
      aria-label="Apparatus equipment catalog"
      initial={{ x: -280, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -280, opacity: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="lab-panel-contain w-72 bg-[#f5f2e9] technical-border-r border-[#cdc7b5] h-full flex flex-col shrink-0 overflow-y-auto shadow-xl z-20"
    >
      {/* Header & Mode Switcher */}
      <div className="px-4 py-3 border-b border-[#cdc7b5] bg-[#eae5d8] shrink-0 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-neutral-800" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-900">
              APPARATUS RIG
            </h3>
          </div>
          <span className="text-[10px] font-mono font-bold bg-[#ded8c7] text-neutral-900 px-1.5 py-0.5 rounded border border-[#cdc7b5] tabular-nums">
            {stagedCount}/{totalSlots} STAGED
          </span>
        </div>

        {/* Dual Mode Switcher */}
        <div
          role="group"
          aria-label="Apparatus assembly mode"
          className="grid grid-cols-2 gap-1 bg-[#ded8c7] p-0.5 rounded-lg border border-[#cdc7b5] text-[10px] font-mono"
        >
          <button
            type="button"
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
    </motion.aside>
  );
};

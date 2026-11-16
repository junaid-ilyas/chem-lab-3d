import React from 'react';
import { DistillationState, ReceiverCutId } from '../../types/distillation';
import { Flame, Droplets, Sparkles, RotateCcw } from 'lucide-react';

interface DistillationControlBarProps {
  state: DistillationState;
  onSetHeaterPower: (pct: number) => void;
  onToggleCondenserWater: () => void;
  onAddBoilingChips: () => void;
  onSelectReceiver: (cut: ReceiverCutId) => void;
  onReset: () => void;
}

export const DistillationControlBar: React.FC<DistillationControlBarProps> = ({
  state,
  onSetHeaterPower,
  onToggleCondenserWater,
  onAddBoilingChips,
  onSelectReceiver,
  onReset,
}) => {
  return (
    <footer className="h-20 border-t border-[#cdc7b5] bg-[#eae5d8] px-4 flex items-center justify-between shrink-0 select-none">
      {/* 1. Left Group: Heating Mantle & Safety Interlocks */}
      <div className="flex flex-col gap-1">
        <div className="text-[11px] font-mono text-neutral-800 font-bold tracking-wide flex items-center gap-2">
          <span>Heating Mantle &amp; Safety Interlocks</span>
          <span className="text-neutral-500">·</span>
          <span className="text-neutral-700 text-[10px] tabular-nums">
            POWER {state.heaterPowerPct.toFixed(0)}% · POT {state.potTempC.toFixed(1)}°C
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { label: 'OFF', pct: 0 },
            { label: 'LOW', pct: 40 },
            { label: 'MED', pct: 70 },
            { label: 'HIGH', pct: 95 },
          ].map((preset) => {
            const active =
              preset.pct === 0
                ? state.heaterPowerPct === 0
                : Math.abs(state.heaterPowerPct - preset.pct) <= 10;
            return (
              <button
                key={preset.label}
                onClick={() => onSetHeaterPower(preset.pct)}
                disabled={state.isDrySafeStop && preset.pct > 0}
                className={`px-2.5 py-1.5 text-xs font-mono font-bold uppercase rounded border transition-colors flex items-center gap-1 cursor-pointer ${
                  active
                    ? preset.pct === 0
                      ? 'bg-[#141416] text-white border-[#141416]'
                      : 'bg-orange-700 text-white border-orange-900'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5] disabled:opacity-45'
                }`}
              >
                {preset.pct > 0 && <Flame className="w-3 h-3" />}
                <span>{preset.label}</span>
              </button>
            );
          })}

          <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

          <button
            onClick={onAddBoilingChips}
            disabled={state.hasBoilingChips}
            className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded border transition-colors flex items-center gap-1 ${
              state.hasBoilingChips
                ? 'bg-emerald-800 text-white border-emerald-950 cursor-default'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5] cursor-pointer'
            }`}
            title="Add porous PTFE/ceramic boiling chips to prevent superheated bumping"
          >
            <Sparkles className="w-3 h-3" />
            <span>{state.hasBoilingChips ? 'CHIPS IN ✓' : 'BOILING CHIPS'}</span>
          </button>

          <button
            onClick={onToggleCondenserWater}
            className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded border transition-colors flex items-center gap-1 cursor-pointer ${
              state.isCondenserWaterOn
                ? 'bg-sky-800 text-white border-sky-950'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
            }`}
            title="Toggle Liebig condenser counter-current cooling water"
          >
            <Droplets className="w-3 h-3" />
            <span>{state.isCondenserWaterOn ? 'WATER ON' : 'WATER OFF'}</span>
          </button>
        </div>
      </div>

      {/* 2. Middle Group: 3-Way Cow Adapter Fraction Selector */}
      <div className="flex flex-col gap-1 items-center px-4 border-l border-r border-[#cdc7b5]">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-700 font-bold">
          3-WAY COW FRACTION CUTTER
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'forerun', label: '1. Fore-run' },
              { id: 'heart', label: '2. Heart Cut' },
              { id: 'tail', label: '3. Tailings' },
            ] as Array<{ id: ReceiverCutId; label: string }>
          ).map((cut) => (
            <button
              key={cut.id}
              onClick={() => onSelectReceiver(cut.id)}
              className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded border transition-colors cursor-pointer ${
                state.activeReceiver === cut.id
                  ? 'bg-[#141416] text-white border-[#141416]'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
              }`}
            >
              {cut.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Right Group: High-Contrast Digital Readout & Reset */}
      <div className="flex items-center gap-3">
        <div className="h-14 bg-[#141416] technical-border-dark rounded-md px-5 flex items-center justify-center gap-5 shadow-inner">
          <div className="flex items-baseline gap-1.5">
            <span className="text-neutral-400 font-mono text-xs uppercase">HEAD</span>
            <span className="text-[#ea580c] font-mono text-2xl font-bold tracking-wider tabular-nums">
              {state.headTempC.toFixed(1)}
            </span>
            <span className="text-neutral-400 font-mono text-xs">°C</span>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="text-emerald-400 font-mono text-2xl font-bold tracking-wider tabular-nums">
              {state.totalDistilledMl.toFixed(1)}
            </span>
            <span className="text-emerald-400 font-mono text-xs font-semibold">mL</span>
          </div>
        </div>

        <button
          onClick={onReset}
          className="p-2 text-neutral-800 hover:text-black bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded transition-colors cursor-pointer"
          title="Reset Distillation Apparatus"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </footer>
  );
};

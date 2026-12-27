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
  const btnBase =
    'h-9 text-[11px] font-mono font-bold uppercase rounded-md border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 leading-none select-none';
  const btnIconPad = 'ps-2.5 pe-3';
  const btnTextPad = 'px-3';

  return (
    <footer className="min-h-20 border-t border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 flex items-center justify-between gap-3 shrink-0 select-none overflow-x-auto">
      {/* 1. Left Group: Heating Mantle & Safety Interlocks */}
      <div className="flex flex-col gap-1.5 shrink-0">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold flex items-center gap-1.5 whitespace-nowrap tabular-nums">
          <span>Heating Mantle &amp; Interlocks</span>
          <span className="text-neutral-400">·</span>
          <span className="text-neutral-700">
            PWR {state.heaterPowerPct.toFixed(0)}% · POT {state.potTempC.toFixed(1)}°C
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1">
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
                  type="button"
                  onClick={() => onSetHeaterPower(preset.pct)}
                  disabled={state.isDrySafeStop && preset.pct > 0}
                  className={`${btnBase} ${preset.pct > 0 ? btnIconPad : btnTextPad} cursor-pointer ${
                    active
                      ? preset.pct === 0
                        ? 'bg-[#141416] text-white border-[#141416]'
                        : 'bg-orange-700 text-white border-orange-900'
                      : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5] disabled:opacity-45'
                  }`}
                >
                  {preset.pct > 0 && <Flame className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          <div className="h-6 w-px bg-[#cdc7b5] mx-0.5 shrink-0" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onAddBoilingChips}
              disabled={state.hasBoilingChips}
              className={`${btnBase} ${btnIconPad} ${
                state.hasBoilingChips
                  ? 'bg-emerald-800 text-white border-emerald-950 cursor-default'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5] cursor-pointer'
              }`}
              title="Add porous PTFE/ceramic boiling chips to prevent superheated bumping"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>{state.hasBoilingChips ? 'CHIPS ✓' : 'BOIL CHIPS'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCondenserWater}
              className={`${btnBase} ${btnIconPad} cursor-pointer ${
                state.isCondenserWaterOn
                  ? 'bg-sky-800 text-white border-sky-950'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
              }`}
              title="Toggle Liebig condenser counter-current cooling water"
            >
              <Droplets className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>{state.isCondenserWaterOn ? 'WATER ON' : 'WATER OFF'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Middle Group: 3-Way Cow Adapter Fraction Selector */}
      <div className="flex flex-col gap-1.5 px-3 border-l border-r border-[#cdc7b5] shrink-0">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold whitespace-nowrap">
          3-Way Cow Fraction Cutter
        </div>
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'forerun', label: '1. Fore-run' },
              { id: 'heart', label: '2. Heart' },
              { id: 'tail', label: '3. Tailings' },
            ] as Array<{ id: ReceiverCutId; label: string }>
          ).map((cut) => (
            <button
              key={cut.id}
              type="button"
              onClick={() => onSelectReceiver(cut.id)}
              className={`${btnBase} ${btnTextPad} cursor-pointer ${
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
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="h-14 bg-[#141416] technical-border-dark rounded-md px-4 flex items-center justify-center gap-4 shadow-inner shrink-0">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-neutral-400 font-mono text-[11px] uppercase">HEAD</span>
            <span className="text-[#ea580c] font-mono text-2xl font-bold tracking-wider tabular-nums">
              {state.headTempC.toFixed(1)}
            </span>
            <span className="text-neutral-400 font-mono text-xs">°C</span>
          </div>

          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <span className="text-emerald-400 font-mono text-2xl font-bold tracking-wider tabular-nums">
              {state.totalDistilledMl.toFixed(1)}
            </span>
            <span className="text-emerald-400 font-mono text-xs font-semibold">mL</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="h-9 w-9 inline-flex items-center justify-center text-neutral-800 hover:text-black bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded-md transition-colors cursor-pointer shrink-0"
          title="Reset Distillation Apparatus"
          aria-label="Reset Distillation Apparatus"
        >
          <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={2} />
        </button>
      </div>
    </footer>
  );
};

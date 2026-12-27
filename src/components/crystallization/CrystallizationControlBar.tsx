import React from 'react';
import { CrystallizationState, CoolingMode } from '../../types/crystallization';
import { Flame, Snowflake, Sparkles, Filter, Droplet, Scale, RotateCcw } from 'lucide-react';

interface CrystallizationControlBarProps {
  state: CrystallizationState;
  onSetBurner: (intensity: 'off' | 'low' | 'high') => void;
  onAddSolvent: (volumeMl: number) => void;
  onSetCoolingMode: (mode: CoolingMode) => void;
  onAddSeedCrystal: () => void;
  onStartVacuumFiltration: () => void;
  onWashCrystals: () => void;
  onWeighOnWatchGlass: () => void;
  onReset: () => void;
}

export const CrystallizationControlBar: React.FC<CrystallizationControlBarProps> = ({
  state,
  onSetBurner,
  onAddSolvent,
  onSetCoolingMode,
  onAddSeedCrystal,
  onStartVacuumFiltration,
  onWashCrystals,
  onWeighOnWatchGlass,
  onReset,
}) => {
  const btnBase =
    'h-9 text-[11px] font-mono font-bold uppercase rounded-md border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 leading-none select-none';
  const btnIconPad = 'ps-2.5 pe-3';
  const btnTextPad = 'px-3';

  return (
    <footer className="min-h-20 border-t border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 flex items-center justify-between gap-3 shrink-0 select-none overflow-x-auto">
      {/* 1. Left Group: Thermal Heating & Solvent Addition */}
      <div className="flex flex-col gap-1.5 shrink-0">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold flex items-center gap-1.5 whitespace-nowrap">
          <span>Thermal Heating &amp; Solvent</span>
          <span className="text-neutral-400">·</span>
          <span className="text-neutral-500">MOD-03</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Burner Intensity Buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSetBurner('off')}
              className={`${btnBase} ${btnTextPad} ${
                state.burnerIntensity === 'off'
                  ? 'bg-[#141416] text-white border-[#141416]'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
              }`}
            >
              OFF
            </button>
            <button
              type="button"
              onClick={() => onSetBurner('low')}
              className={`${btnBase} ${btnIconPad} ${
                state.burnerIntensity === 'low'
                  ? 'bg-amber-700 text-white border-amber-800'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>LOW</span>
            </button>
            <button
              type="button"
              onClick={() => onSetBurner('high')}
              className={`${btnBase} ${btnIconPad} ${
                state.burnerIntensity === 'high'
                  ? 'bg-orange-700 text-white border-orange-800'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
              }`}
              title="High heat (boil up to 100 °C)"
            >
              <Flame className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>BOIL</span>
            </button>
          </div>

          <div className="h-6 w-px bg-[#cdc7b5] mx-0.5 shrink-0" />

          {/* Precision Solvent Addition */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAddSolvent(5.0)}
              className={`${btnBase} ${btnIconPad} bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]`}
              title="Add +5.0 mL deionized water"
            >
              <Droplet className="w-3.5 h-3.5 text-sky-700 shrink-0" strokeWidth={2} />
              <span>+5 mL</span>
            </button>
            <button
              type="button"
              onClick={() => onAddSolvent(10.0)}
              className={`${btnBase} ${btnIconPad} bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]`}
              title="Add +10.0 mL deionized water"
            >
              <Droplet className="w-3.5 h-3.5 text-sky-700 shrink-0" strokeWidth={2} />
              <span>+10 mL</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Middle Group: Cooling Regimes & Nucleation */}
      <div className="flex flex-col gap-1.5 px-3 border-l border-r border-[#cdc7b5] shrink-0">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold whitespace-nowrap">
          Cooling &amp; Nucleation
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSetCoolingMode(state.coolingMode === 'slow_bench' ? 'none' : 'slow_bench')}
            className={`${btnBase} ${btnTextPad} ${
              state.coolingMode === 'slow_bench'
                ? 'bg-[#141416] text-white border-[#141416]'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
            }`}
            title="Slow bench equilibrium cooling (forms large pure crystals)"
          >
            SLOW
          </button>

          <button
            type="button"
            onClick={() => onSetCoolingMode(state.coolingMode === 'ice_bath' ? 'none' : 'ice_bath')}
            className={`${btnBase} ${btnIconPad} ${
              state.coolingMode === 'ice_bath'
                ? 'bg-blue-900 text-white border-blue-950'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
            }`}
            title="Rapid thermal quench in ice bath"
          >
            <Snowflake className="w-3.5 h-3.5 text-sky-400 shrink-0" strokeWidth={2} />
            <span>ICE BATH</span>
          </button>

          <button
            type="button"
            onClick={onAddSeedCrystal}
            disabled={state.hasSeedCrystal || state.temperatureC > 75}
            className={`${btnBase} ${btnIconPad} ${
              state.hasSeedCrystal
                ? 'bg-emerald-800 text-white border-emerald-900 cursor-default'
                : state.temperatureC <= 75
                ? 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
                : 'bg-[#e5e0d3] text-neutral-400 border-[#d5cfbe] cursor-not-allowed opacity-60'
            }`}
            title="Introduce seed crystal to induce nucleation"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" strokeWidth={2} />
            <span>{state.hasSeedCrystal ? 'SEEDED ✓' : 'SEED'}</span>
          </button>
        </div>
      </div>

      {/* 3. Right Group: Filtration, Recovery & Digital Readout */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex flex-col gap-1.5 shrink-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold whitespace-nowrap">
            Filtration &amp; Recovery
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onStartVacuumFiltration}
              disabled={state.filtrationStatus === 'filtering' || state.growthProgress < 0.25}
              className={`${btnBase} ${btnIconPad} ${
                state.filtrationStatus === 'filtered'
                  ? 'bg-emerald-800 text-white border-emerald-900'
                  : state.filtrationStatus === 'filtering'
                  ? 'bg-sky-700 text-white border-sky-800'
                  : state.growthProgress >= 0.25
                  ? 'bg-[#141416] text-white border-[#141416]'
                  : 'bg-[#ded8c7] text-neutral-400 border-[#cdc7b5] cursor-not-allowed opacity-60'
              }`}
              title="Engage vacuum filtration in Büchner funnel"
            >
              <Filter className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>
                {state.filtrationStatus === 'filtered'
                  ? 'FILTERED ✓'
                  : state.filtrationStatus === 'filtering'
                  ? 'FILTERING…'
                  : 'FILTER'}
              </span>
            </button>

            <button
              type="button"
              onClick={onWashCrystals}
              disabled={
                state.filtrationStatus !== 'filtered' ||
                state.hasColdWash ||
                state.isWeighedOnWatchGlass
              }
              className={`${btnBase} ${btnIconPad} ${
                state.hasColdWash
                  ? 'bg-sky-800 text-white border-sky-900 cursor-default'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] disabled:opacity-40 text-neutral-800 border-[#cdc7b5]'
              }`}
              title="Wash crystal cake once with ice-cold 0°C solvent"
            >
              <Droplet
                className={`w-3.5 h-3.5 shrink-0 ${state.hasColdWash ? 'text-sky-200' : 'text-sky-700'}`}
                strokeWidth={2}
              />
              <span>{state.hasColdWash ? 'WASHED ✓' : '0°C WASH'}</span>
            </button>

            <button
              type="button"
              onClick={onWeighOnWatchGlass}
              disabled={state.filtrationStatus !== 'filtered' || state.isWeighedOnWatchGlass}
              className={`${btnBase} ${btnIconPad} ${
                state.isWeighedOnWatchGlass
                  ? 'bg-emerald-800 text-white border-emerald-900 cursor-default'
                  : state.filtrationStatus === 'filtered'
                  ? 'bg-[#141416] hover:bg-neutral-800 text-white border-[#141416]'
                  : 'bg-[#ded8c7] text-neutral-400 border-[#cdc7b5] cursor-not-allowed opacity-45'
              }`}
              title="Transfer dried crystal cake onto tared watch glass & analytical balance"
            >
              <Scale className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>{state.isWeighedOnWatchGlass ? 'WEIGHED ✓' : 'WEIGH'}</span>
            </button>
          </div>
        </div>

        <div className="h-8 w-px bg-[#cdc7b5] shrink-0" />

        {/* High-Contrast Digital Readout Box */}
        <div className="h-14 bg-[#141416] technical-border-dark rounded-md px-4 flex items-center justify-center gap-4 shadow-inner shrink-0">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-neutral-400 font-mono text-[11px] uppercase">TEMP</span>
            <span
              className={`font-mono text-2xl font-bold tracking-wider tabular-nums ${
                state.temperatureC > 70 ? 'text-[#ea580c]' : 'text-sky-400'
              }`}
            >
              {state.temperatureC.toFixed(1)}
            </span>
            <span className="text-neutral-400 font-mono text-xs">°C</span>
          </div>

          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <span className="text-emerald-400 font-mono text-2xl font-bold tracking-wider tabular-nums">
              {state.crystallizedMassG.toFixed(1)}
            </span>
            <span className="text-emerald-400 font-mono text-xs font-semibold">g XTL</span>
          </div>
        </div>

        {/* Reset Experiment */}
        <button
          type="button"
          onClick={onReset}
          className="h-9 w-9 inline-flex items-center justify-center text-neutral-700 hover:text-neutral-900 bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded-md transition-colors cursor-pointer shrink-0"
          title="Reset Crystallization Bench"
          aria-label="Reset Crystallization Bench"
        >
          <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={2} />
        </button>
      </div>
    </footer>
  );
};

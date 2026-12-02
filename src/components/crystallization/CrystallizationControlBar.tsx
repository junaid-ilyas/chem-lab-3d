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
  return (
    <footer className="h-20 border-t border-[#cdc7b5] bg-[#eae5d8] px-4 flex items-center justify-between shrink-0 select-none">
      {/* 1. Left Group: Thermal Heating & Solvent Addition */}
      <div className="flex flex-col gap-1">
        <div className="text-[11px] font-mono text-neutral-700 font-semibold tracking-wide flex items-center gap-2">
          <span>Thermal Heating &amp; Solvent Dissolution</span>
          <span className="text-neutral-400">·</span>
          <span className="text-neutral-500 text-[10px]">MOD-03</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Burner Intensity Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onSetBurner('off')}
              className={`px-3 py-1.5 text-xs font-mono font-bold uppercase rounded border transition-colors cursor-pointer ${
                state.burnerIntensity === 'off'
                  ? 'bg-[#141416] text-white border-[#141416]'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
              }`}
            >
              FLAME OFF
            </button>
            <button
              onClick={() => onSetBurner('low')}
              className={`px-3 py-1.5 text-xs font-mono font-bold uppercase rounded border transition-colors cursor-pointer flex items-center gap-1 ${
                state.burnerIntensity === 'low'
                  ? 'bg-amber-700 text-white border-amber-800'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>LOW</span>
            </button>
            <button
              onClick={() => onSetBurner('high')}
              className={`px-3 py-1.5 text-xs font-mono font-bold uppercase rounded border transition-colors cursor-pointer flex items-center gap-1 ${
                state.burnerIntensity === 'high'
                  ? 'bg-orange-700 text-white border-orange-800'
                  : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>HIGH (BOIL)</span>
            </button>
          </div>

          <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

          {/* Precision Solvent Addition */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onAddSolvent(5.0)}
              className="px-3 py-1.5 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors flex items-center gap-1 cursor-pointer"
              title="Add +5.0 mL boiling deionized water"
            >
              <Droplet className="w-3.5 h-3.5 text-sky-700" />
              <span>+5 mL H₂O</span>
            </button>
            <button
              onClick={() => onAddSolvent(10.0)}
              className="px-3 py-1.5 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors flex items-center gap-1 cursor-pointer"
              title="Add +10.0 mL boiling deionized water"
            >
              <Droplet className="w-3.5 h-3.5 text-sky-700" />
              <span>+10 mL</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Middle Group: Cooling Regimes & Nucleation */}
      <div className="flex flex-col gap-1 items-center px-4 border-l border-r border-[#cdc7b5]">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold">
          COOLING REGIME &amp; NUCLEATION
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSetCoolingMode(state.coolingMode === 'slow_bench' ? 'none' : 'slow_bench')}
            className={`px-3 py-1.5 text-xs font-mono font-bold rounded border transition-colors cursor-pointer flex items-center gap-1 ${
              state.coolingMode === 'slow_bench'
                ? 'bg-[#141416] text-white border-[#141416]'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
            }`}
            title="Slow bench equilibrium cooling (forms large pure crystals)"
          >
            <span>SLOW BENCH</span>
          </button>

          <button
            onClick={() => onSetCoolingMode(state.coolingMode === 'ice_bath' ? 'none' : 'ice_bath')}
            className={`px-3 py-1.5 text-xs font-mono font-bold rounded border transition-colors cursor-pointer flex items-center gap-1 ${
              state.coolingMode === 'ice_bath'
                ? 'bg-blue-900 text-white border-blue-950'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
            }`}
            title="Rapid thermal quench in ice bath"
          >
            <Snowflake className="w-3.5 h-3.5 text-sky-400" />
            <span>ICE BATH</span>
          </button>

          <button
            onClick={onAddSeedCrystal}
            disabled={state.hasSeedCrystal || state.temperatureC > 75}
            className={`px-3 py-1.5 text-xs font-mono font-bold rounded border transition-colors cursor-pointer flex items-center gap-1 ${
              state.hasSeedCrystal
                ? 'bg-emerald-800 text-white border-emerald-900 cursor-default'
                : state.temperatureC <= 75
                ? 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
                : 'bg-[#e5e0d3] text-neutral-400 border-[#d5cfbe] cursor-not-allowed opacity-60'
            }`}
            title="Introduce seed crystal to induce nucleation"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>{state.hasSeedCrystal ? 'SEEDED ✓' : 'SEED CRYSTAL'}</span>
          </button>
        </div>
      </div>

      {/* 3. Right Group: Vacuum Filtration & Digital Readout */}
      <div className="flex items-center gap-3">
        {/* Filtration Action Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onStartVacuumFiltration}
            disabled={state.filtrationStatus === 'filtering' || state.growthProgress < 0.25}
            className={`px-3 py-1.5 text-xs font-mono font-bold rounded border transition-colors cursor-pointer flex items-center gap-1.5 ${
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
            <Filter className="w-3.5 h-3.5" />
            <span>
              {state.filtrationStatus === 'filtered'
                ? 'FILTERED ✓'
                : state.filtrationStatus === 'filtering'
                ? 'FILTERING...'
                : 'BÜCHNER FILTER'}
            </span>
          </button>

          <button
            onClick={onWashCrystals}
            disabled={
              state.filtrationStatus !== 'filtered' ||
              state.hasColdWash ||
              state.isWeighedOnWatchGlass
            }
            className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded border transition-colors cursor-pointer flex items-center gap-1 ${
              state.hasColdWash
                ? 'bg-sky-800 text-white border-sky-900 cursor-default'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] disabled:opacity-40 text-neutral-800 border-[#cdc7b5]'
            }`}
            title="Wash crystal cake once with ice-cold 0°C solvent"
          >
            <Droplet className={`w-3 h-3 ${state.hasColdWash ? 'text-sky-200' : 'text-sky-700'}`} />
            <span>{state.hasColdWash ? 'WASHED ✓' : '0°C Wash'}</span>
          </button>

          <button
            onClick={onWeighOnWatchGlass}
            disabled={state.filtrationStatus !== 'filtered' || state.isWeighedOnWatchGlass}
            className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded border transition-colors cursor-pointer flex items-center gap-1 ${
              state.isWeighedOnWatchGlass
                ? 'bg-emerald-800 text-white border-emerald-900 cursor-default'
                : state.filtrationStatus === 'filtered'
                ? 'bg-[#141416] hover:bg-neutral-800 text-white border-[#141416]'
                : 'bg-[#ded8c7] text-neutral-400 border-[#cdc7b5] cursor-not-allowed opacity-45'
            }`}
            title="Transfer dried crystal cake onto tared watch glass & analytical balance"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{state.isWeighedOnWatchGlass ? 'WEIGHED ✓' : 'WEIGH'}</span>
          </button>
        </div>

        <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

        {/* High-Contrast Digital Readout Box matching Titration exact look */}
        <div className="h-14 bg-[#141416] technical-border-dark rounded-md px-5 flex items-center justify-center gap-6 shadow-inner">
          <div className="flex items-baseline gap-2">
            <span className="text-neutral-400 font-mono text-xs uppercase">TEMP</span>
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
          onClick={onReset}
          className="p-2 text-neutral-700 hover:text-neutral-900 bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded transition-colors cursor-pointer"
          title="Reset Crystallization Bench"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </footer>
  );
};

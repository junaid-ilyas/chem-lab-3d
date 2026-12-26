import React from 'react';
import { CrystallizationState, CrystallizationSolute } from '../../types/crystallization';
import { SOLUTE_PROFILES, calculateMaxSoluteCapacityG } from '../../services/crystallizationChemistry';
import { Beaker, Check, Award, FileText, ChevronDown, PanelRightOpen, X } from 'lucide-react';

interface CrystallizationSidebarProps {
  state: CrystallizationState;
  onSelectSolute: (solute: CrystallizationSolute) => void;
  onHotFilter: () => void;
  onOpenDossier: () => void;
}

export const CrystallizationSidebar: React.FC<CrystallizationSidebarProps> = ({
  state,
  onSelectSolute,
  onHotFilter,
  onOpenDossier,
}) => {
  const [isSoluteDropdownOpen, setIsSoluteDropdownOpen] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const profile = SOLUTE_PROFILES[state.solute];
  const maxCapacityG = calculateMaxSoluteCapacityG(state.solute, state.temperatureC, state.solventVolumeMl);

  return (
    <>
      {!mobileOpen && (
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open crystallization protocol sidebar"
          aria-expanded={false}
          className="lg:hidden absolute top-1/2 -translate-y-1/2 right-0 z-20 flex items-center gap-1 px-2 py-2.5 rounded-l-lg border border-r-0 border-[#cdc7b5] bg-[#eae5d8]/95 hover:bg-[#ded8c7] text-neutral-900 shadow-md font-mono text-[10px] font-bold uppercase tracking-wider transition-colors"
        >
          <PanelRightOpen className="w-3.5 h-3.5 text-[#d94813]" />
          <span className="hidden sm:inline">Protocol</span>
        </button>
      )}

      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden absolute inset-0 z-20 bg-black/25 backdrop-blur-[1px]"
        />
      )}

      <aside
        aria-label="Crystallization protocol sidebar"
        className={`lab-panel-contain ${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex absolute lg:static inset-y-0 right-0 z-30 w-full max-w-80 lg:w-80 bg-[#eae5d8] border-l border-[#cdc7b5] h-full flex-col p-4 shrink-0 overflow-y-auto space-y-4 text-neutral-900 shadow-2xl lg:shadow-none`}
      >
        {/* 1. Header & Step Segments */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 font-bold">
              CRYSTALLIZATION PROTOCOL · STEP 0{state.protocolStep}/05
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close crystallization protocol sidebar"
              className="lg:hidden p-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

        {/* 5 Segment Progress Bars */}
        <div className="grid grid-cols-5 gap-1.5 my-2">
          {[1, 2, 3, 4, 5].map((stepIdx) => (
            <div
              key={stepIdx}
              className={`h-2.5 rounded-sm technical-border ${
                stepIdx <= state.protocolStep ? 'bg-[#141416]' : 'bg-[#ded8c7]'
              }`}
            />
          ))}
        </div>

        <h2 className="text-sm font-bold tracking-tight text-neutral-900 font-mono uppercase leading-snug">
          {state.protocolStep === 1 && 'DISSOLVE CRUDE SOLUTE IN MINIMUM HOT SOLVENT'}
          {state.protocolStep === 2 && 'HOT GRAVITY FILTRATION (REMOVE INSOLUBLE)'}
          {state.protocolStep === 3 && 'CONTROLLED COOLING & NUCLEATION KINETICS'}
          {state.protocolStep === 4 && 'VACUUM FILTRATION, WASH & WATCH GLASS TRANSFER'}
          {state.protocolStep === 5 && 'DRY CRYSTAL WEIGHING & PURITY CERTIFICATE'}
        </h2>
        <p className="text-[11px] font-mono text-neutral-600 uppercase mt-0.5">
          {state.protocolStep === 1 && 'HEAT SUSPENSION UNTIL COMPLETELY DISSOLVED'}
          {state.protocolStep === 2 && 'SEPARATE INSOLUBLE PARTICULATES WHILE BOILING'}
          {state.protocolStep === 3 && 'MONITOR METASTABLE SUPERSATURATION ZONE'}
          {state.protocolStep === 4 && 'FILTER, WASH & TRANSFER CAKE TO WATCH GLASS SCALE'}
          {state.protocolStep === 5 && 'INSPECT WEIGHED CRYSTAL HABIT & GENERATE DOSSIER'}
        </p>
      </div>

      {/* 2. Solute Purification System Selector */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
          <span className="flex items-center gap-1.5">
            <Beaker className="w-3.5 h-3.5 text-sky-700" />
            <span>SOLUTE PURIFICATION SYSTEM</span>
          </span>
          <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#ded8c7] text-neutral-800 font-bold">
            {profile.formula}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-mono font-bold text-neutral-900">
              {profile.name}
            </div>
            <div className="text-[10px] font-mono text-neutral-600">
              Habit: {profile.crystalHabit}
            </div>
          </div>
          <button
            onClick={() => setIsSoluteDropdownOpen(!isSoluteDropdownOpen)}
            className="px-2 py-1 bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 font-mono text-[10px] font-bold rounded border border-[#cdc7b5] transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span>Change</span>
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>

        {isSoluteDropdownOpen && (
          <div className="pt-2 border-t border-[#ded8c7] space-y-1">
            {(Object.keys(SOLUTE_PROFILES) as CrystallizationSolute[]).map((sKey) => {
              const item = SOLUTE_PROFILES[sKey];
              return (
                <button
                  key={sKey}
                  onClick={() => {
                    onSelectSolute(sKey);
                    setIsSoluteDropdownOpen(false);
                  }}
                  className={`w-full text-left p-2 rounded text-xs font-mono border transition-all cursor-pointer ${
                    state.solute === sKey
                      ? 'bg-[#141416] text-white border-[#141416] shadow-xs'
                      : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>{item.name}</span>
                    <span className="text-[9px] opacity-80">{item.formula}</span>
                  </div>
                  <div className="text-[9px] opacity-75">{item.crystalHabit}</div>
                </button>
              );
            })}
          </div>
        )}

        <div className="text-[10px] font-mono text-neutral-600 pt-1 border-t border-[#ded8c7]">
          {profile.contaminantType === 'soluble_salt' ? 'Soluble Impurity:' : 'Insoluble Impurity:'}{' '}
          <span className="font-semibold text-neutral-800">{profile.contaminantName}</span>
        </div>

        {state.solute === 'potassium_alum' && state.temperatureC > 92.5 && (
          <div className="p-2 rounded bg-amber-100/90 border border-amber-500/70 text-[10px] font-mono text-amber-950 font-semibold leading-snug">
            ⚠ THERMAL MELT WARNING: Above 92.5 °C, KAl(SO₄)₂·12H₂O melts in its own water of crystallization. Reduce heat to avoid dehydration.
          </div>
        )}

        {state.solute === 'potassium_nitrate' && state.solventVolumeMl < 17.0 && (
          <div className="p-2 rounded bg-amber-100/90 border border-amber-500/70 text-[10px] font-mono text-amber-950 font-semibold leading-snug">
            ⚠ OVER-EVAPORATION: Solvent below 17.0 mL exceeds NaCl solubility (35.7 g/100 mL at 0 °C) and will co-crystallize NaCl impurity.
          </div>
        )}
      </div>

      {/* 3. Hot Gravity Filtration Action Card (Step 2) */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
          <span className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-amber-700" />
            <span>HOT GRAVITY FILTRATION</span>
          </span>
          <span className={`text-[8.5px] px-1.5 py-0.2 rounded font-extrabold ${
            state.isHotFiltered ? 'bg-emerald-600 text-white' : 'bg-[#ded8c7] text-neutral-700'
          }`}>
            {state.isHotFiltered ? 'COMPLETED ✓' : 'REQUIRED'}
          </span>
        </div>

        <p className="text-[10px] font-mono text-neutral-600 leading-tight">
          Removes insoluble grit and decolorizing carbon while boiling hot to prevent premature crystallization in the funnel stem.
        </p>

        {!state.isHotFiltered ? (
          <button
            onClick={onHotFilter}
            disabled={state.temperatureC < 75.0}
            className={`w-full py-2 rounded font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              state.temperatureC >= 75.0
                ? 'bg-[#141416] hover:bg-neutral-800 text-white shadow-xs'
                : 'bg-[#ded8c7] text-neutral-500 border border-[#cdc7b5] cursor-not-allowed opacity-60'
            }`}
          >
            <span>{state.temperatureC >= 75.0 ? 'Perform Hot Gravity Filtration' : 'Heat Solution First (>75°C)'}</span>
          </button>
        ) : (
          <div className="text-[10px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded p-1.5 flex items-center gap-1">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Clarified filtrate free of insoluble charcoal particles.</span>
          </div>
        )}
      </div>

      {/* 4. Real-Time Solution Thermodynamics Ledger */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2 text-xs font-mono">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
          THERMODYNAMICS &amp; SOLUBILITY LEDGER
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">Crude Solute Charge:</span>
          <span className="font-bold text-neutral-900">{state.crudeMassG.toFixed(1)} g</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">Solvent Volume:</span>
          <span className="font-bold text-neutral-900">{state.solventVolumeMl.toFixed(1)} mL H₂O</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">Max Capacity at {state.temperatureC.toFixed(0)}°C:</span>
          <span className="font-bold text-sky-700">{maxCapacityG.toFixed(1)} g</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">Dissolved in Liquid:</span>
          <span className="font-bold text-emerald-700">{state.dissolvedSoluteG.toFixed(1)} g</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">Crystallized Mass:</span>
          <span className="font-bold text-amber-700">{state.crystallizedMassG.toFixed(1)} g</span>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-[#ded8c7]">
          <span className="text-neutral-700">Cooling Regime:</span>
          <span className={`font-bold uppercase ${
            state.coolingMode === 'slow_bench'
              ? 'text-sky-700'
              : state.coolingMode === 'ice_bath'
              ? 'text-blue-700'
              : 'text-neutral-500'
          }`}>
            {state.coolingMode.replace('_', ' ')}
          </span>
        </div>
      </div>

      {/* 5. Protocol Verification Ledger */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2 text-xs font-mono">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
          STATE VERIFICATION AUDIT
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">1. Boiling Dissolution</span>
          <span className={`font-bold flex items-center gap-1 ${
            state.temperatureC >= 85.0 && state.undissolvedSoluteG <= 0.5 ? 'text-emerald-700' : 'text-neutral-400'
          }`}>
            <Check className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">2. Insoluble Grit Filtered</span>
          <span className={`font-bold flex items-center gap-1 ${
            state.isHotFiltered ? 'text-emerald-700' : 'text-neutral-400'
          }`}>
            <Check className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">3. Nucleation Established</span>
          <span className={`font-bold flex items-center gap-1 ${
            state.growthProgress >= 0.5 ? 'text-emerald-700' : 'text-neutral-400'
          }`}>
            <Check className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">4. Vacuum Isolation</span>
          <span className={`font-bold flex items-center gap-1 ${
            state.filtrationStatus === 'filtered' ? 'text-emerald-700' : 'text-neutral-400'
          }`}>
            <Check className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-700">5. Watch Glass Yield Weighed</span>
          <span className={`font-bold flex items-center gap-1 ${
            state.isWeighedOnWatchGlass ? 'text-emerald-700' : 'text-neutral-400'
          }`}>
            <Check className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>

      {/* 6. Launch Purity Certificate Dossier Button */}
      <button
        onClick={onOpenDossier}
        className="w-full py-2.5 bg-[#141416] hover:bg-neutral-800 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
      >
        <Award className="w-4 h-4 text-amber-400" />
        <span>Generate Crystallization Dossier</span>
      </button>
      </aside>
    </>
  );
};

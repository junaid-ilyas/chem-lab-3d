import React, { useState } from 'react';
import {
  BinaryMixtureId,
  DistillationApparatusMode,
  DistillationState,
  ReceiverCutId,
} from '../../types/distillation';
import {
  BINARY_MIXTURES,
  buildDistillationLedger,
} from '../../services/distillationChemistry';
import { UNKNOWN_DISTILLATIONS } from '../../services/unknownDistillations';
import { Beaker, Check, AlertTriangle, ChevronDown, FlaskConical, Award, Download, PanelRightOpen, X } from 'lucide-react';

interface DistillationSidebarProps {
  state: DistillationState;
  isUnknownMode: boolean;
  activeUnknownCode: string;
  onSelectMixture: (id: BinaryMixtureId) => void;
  onSelectApparatusMode: (mode: DistillationApparatusMode) => void;
  onChangeRefluxRatio?: (ratio: number) => void;
  onSelectReceiver: (cut: ReceiverCutId) => void;
  onOpenUnknownModal: () => void;
  onExportCsv: () => void;
}

export const DistillationSidebar: React.FC<DistillationSidebarProps> = ({
  state,
  isUnknownMode,
  activeUnknownCode,
  onSelectMixture,
  onSelectApparatusMode,
  onChangeRefluxRatio,
  onSelectReceiver,
  onOpenUnknownModal,
  onExportCsv,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mixture = BINARY_MIXTURES[state.mixtureId];
  const ledger = buildDistillationLedger(state);

  const stepTitles: Record<number, { title: string; sub: string }> = {
    1: {
      title: 'CHARGE FLASK & SAFETY INTERLOCKS',
      sub: 'ADD BOILING CHIPS & OPEN CONDENSER WATER',
    },
    2: {
      title: 'ESTABLISH EQUILIBRIUM VAPOR FRONT',
      sub: 'APPLY HEATING MANTLE TO REACH BUBBLE POINT',
    },
    3: {
      title: 'COLLECT FORE-RUN & HEART FRACTION',
      sub: 'MONITOR HEAD PLATEAU TEMP & REFRACTIVE INDEX',
    },
    4: {
      title: 'FRACTION CUTTING ON COW ADAPTER',
      sub: 'SWITCH TO CUT 2 HEART DURING STABLE PLATEAU',
    },
    5: {
      title: 'DISTILLATION COMPLETE & YIELD AUDIT',
      sub: 'MAINTAIN SAFE POT HEEL & EXPORT TELEMETRY',
    },
  };

  return (
    <>
      {!mobileOpen && (
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open distillation protocol sidebar"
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
        aria-label="Distillation protocol sidebar"
        className={`lab-panel-contain ${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex absolute lg:static inset-y-0 right-0 z-30 w-full max-w-80 lg:w-80 bg-[#eae5d8] border-l border-[#cdc7b5] h-full flex-col p-4 shrink-0 overflow-y-auto space-y-3.5 text-neutral-900 shadow-2xl lg:shadow-none`}
      >
        {/* 1. Protocol Progress Header */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-600 font-bold">
              DISTILLATION PROTOCOL · STEP 0{state.protocolStep}/05
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close distillation protocol sidebar"
              className="lg:hidden p-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

        <div className="grid grid-cols-5 gap-1.5 my-2">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className={`h-2.5 rounded-sm technical-border ${
                idx <= state.protocolStep ? 'bg-[#141416]' : 'bg-[#ded8c7]'
              }`}
            />
          ))}
        </div>

        <h2 className="text-xs font-bold tracking-tight text-neutral-900 font-mono uppercase leading-snug">
          {stepTitles[state.protocolStep].title}
        </h2>
        <p className="text-[10px] font-mono text-neutral-600 uppercase mt-0.5">
          {stepTitles[state.protocolStep].sub}
        </p>
      </div>

      {/* 1.5 Unknown Practical Challenge Card (Matching SaltSidebar crisp Amber Card) */}
      <div
        className={`p-2.5 rounded-md border-2 space-y-2 transition-colors ${
          isUnknownMode
            ? 'bg-amber-100/75 border-amber-600 shadow-sm'
            : 'bg-[#f5f2e9] border-[#cdc7b5]'
        }`}
      >
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider font-bold">
          <span className="flex items-center gap-1.5 text-amber-900">
            <FlaskConical className="w-3.5 h-3.5 text-amber-700" />
            <span>UNKNOWN BLEND PRACTICAL EXAM</span>
          </span>
          <span
            className={`text-[8.5px] px-1.5 py-0.2 rounded font-extrabold ${
              isUnknownMode ? 'bg-amber-500 text-neutral-950' : 'bg-[#ded8c7] text-neutral-800'
            }`}
          >
            {isUnknownMode ? activeUnknownCode : 'EXAM MODE'}
          </span>
        </div>

        <button
          onClick={onOpenUnknownModal}
          className="w-full py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
        >
          <Award className="w-3.5 h-3.5" />
          <span>{isUnknownMode ? 'Submit Blend Identification' : 'Launch Unknown Blend Exam'}</span>
        </button>
      </div>

      {/* 2. Binary Mixture System */}
      {!isUnknownMode && (
        <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-700 border-b border-[#ded8c7] pb-1 font-bold">
            <span className="flex items-center gap-1.5">
              <Beaker className="w-3.5 h-3.5 text-sky-700" />
              <span>BINARY FEED MIXTURE</span>
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#ded8c7] text-neutral-900 font-bold">
              50 mol%
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-mono font-bold text-neutral-950">{mixture.name}</div>
              <div className="text-[10px] font-mono text-neutral-700 tabular-nums">
                bp: {mixture.volatile.bpC.toFixed(1)}°C / {mixture.lessVolatile.bpC.toFixed(1)}°C
              </div>
            </div>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="px-2 py-1 bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 font-mono text-[10px] font-bold rounded border border-[#cdc7b5] flex items-center gap-1 cursor-pointer"
            >
              <span>Change</span>
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          {dropdownOpen && (
            <div className="pt-2 border-t border-[#ded8c7] space-y-1">
              {(Object.keys(BINARY_MIXTURES) as BinaryMixtureId[]).map((id) => {
                const item = BINARY_MIXTURES[id];
                return (
                  <button
                    key={id}
                    onClick={() => {
                      onSelectMixture(id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full text-left p-2 rounded text-xs font-mono border cursor-pointer ${
                      state.mixtureId === id
                        ? 'bg-[#141416] text-white border-[#141416]'
                        : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between">
                      <span>{item.name}</span>
                      <span className="text-[9px] opacity-85">{item.shortLabel}</span>
                    </div>
                    <div className="text-[9px] opacity-80">
                      {item.volatile.bpC.toFixed(1)}°C vs {item.lessVolatile.bpC.toFixed(1)}°C
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <p className="text-[10px] font-mono text-neutral-700 leading-tight pt-1 border-t border-[#ded8c7]">
            {mixture.description}
          </p>
        </div>
      )}

      {/* 3. Column Apparatus Mode Selector */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-700 border-b border-[#ded8c7] pb-1 font-bold">
          COLUMN CONFIGURATION
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => onSelectApparatusMode('simple')}
            className={`px-2 py-2 rounded text-left text-xs font-mono font-bold border cursor-pointer ${
              state.apparatusMode === 'simple'
                ? 'bg-[#141416] text-white border-[#141416]'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
            }`}
          >
            <div>Simple Head</div>
            <div className="text-[9px] font-normal opacity-80">N = 1 Stage</div>
          </button>
          <button
            onClick={() => onSelectApparatusMode('fractional')}
            className={`px-2 py-2 rounded text-left text-xs font-mono font-bold border cursor-pointer ${
              state.apparatusMode === 'fractional'
                ? 'bg-[#141416] text-white border-[#141416]'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border-[#cdc7b5]'
            }`}
          >
            <div>Vigreux Column</div>
            <div className="text-[9px] font-normal opacity-80">N = 5 Stages</div>
          </button>
        </div>

        {state.apparatusMode === 'fractional' && (
          <div className="pt-2 border-t border-[#ded8c7] space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <label
                htmlFor="distillation-reflux-ratio"
                className="font-bold uppercase tracking-wider text-neutral-700"
              >
                Reflux Ratio (R)
              </label>
              <span className="px-1.5 py-0.5 rounded bg-[#141416] text-white font-bold tabular-nums">
                R = {(state.refluxRatio ?? 3.0).toFixed(1)}
              </span>
            </div>
            <input
              id="distillation-reflux-ratio"
              type="range"
              min={0.5}
              max={10.0}
              step={0.5}
              value={state.refluxRatio ?? 3.0}
              disabled={!onChangeRefluxRatio}
              onChange={(e) => onChangeRefluxRatio?.(parseFloat(e.target.value))}
              aria-label="Reflux ratio R"
              className="w-full h-1.5 bg-[#ded8c7] rounded-lg appearance-none cursor-pointer accent-[#d94813] disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="flex items-center justify-between text-[9px] font-mono text-neutral-600 tabular-nums">
              <span>0.5 · Fast takeoff</span>
              <span>
                Takeoff {(100 / (1 + 0.18 * (state.refluxRatio ?? 3.0))).toFixed(0)}%
              </span>
              <span>10.0 · Max purity</span>
            </div>
          </div>
        )}
      </div>

      {/* 4. Receiver Fraction Collection Ledger */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-1.5 text-xs font-mono">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-700 border-b border-[#ded8c7] pb-1 font-bold">
          RECEIVER FRACTIONS (COW ADAPTER)
        </div>

        {(['forerun', 'heart', 'tail'] as ReceiverCutId[]).map((cutId) => {
          const cut = state.receivers[cutId];
          const isActive = state.activeReceiver === cutId;
          return (
            <button
              key={cutId}
              onClick={() => onSelectReceiver(cutId)}
              className={`w-full text-left p-2 rounded border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#141416] text-white border-[#141416]'
                  : 'bg-[#ede7d8] hover:bg-[#ded8c7] text-neutral-900 border-[#cdc7b5]'
              }`}
            >
              <div className="flex items-center justify-between font-bold text-[11px]">
                <span>{cut.label}</span>
                <span className="tabular-nums">{cut.volumeMl.toFixed(1)} mL</span>
              </div>
              <div className="flex items-center justify-between text-[9.5px] opacity-85 mt-0.5 tabular-nums">
                <span>nD²⁰ {cut.volumeMl > 0.05 ? cut.refractiveIndex.toFixed(4) : '----'}</span>
                <span>
                  {cut.volumeMl <= 0.05
                    ? 'Empty'
                    : isUnknownMode
                    ? `Avg ${cut.avgHeadTempC.toFixed(1)}°C`
                    : `${(cut.volatileMoleFrac * 100).toFixed(1)}% ${mixture.volatile.formula}`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 5. State Verification Audit */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-1.5 text-xs font-mono">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-700 border-b border-[#ded8c7] pb-1 font-bold">
          STATE VERIFICATION AUDIT
        </div>
        {ledger.map((item) => (
          <div key={item.id} className="flex items-center justify-between text-[11px]">
            <span className="text-neutral-800 truncate pr-2">{item.label}</span>
            <span
              className={`font-bold shrink-0 flex items-center gap-1 tabular-nums ${
                item.status === 'ok'
                  ? 'text-emerald-700'
                  : item.status === 'err'
                  ? 'text-red-700'
                  : 'text-neutral-500'
              }`}
            >
              {item.status === 'ok' && <Check className="w-3 h-3" />}
              {item.status === 'err' && <AlertTriangle className="w-3 h-3" />}
              <span className="text-[10px]">{item.tag}</span>
            </span>
          </div>
        ))}
        <div className="pt-1.5 border-t border-[#ded8c7] text-[10px] text-neutral-800 leading-tight font-medium">
          OBS: {state.lastTelemetryNote}
        </div>
      </div>

      {/* 6. Export CSV */}
      <button
        onClick={onExportCsv}
        className="w-full py-2.5 bg-[#141416] hover:bg-neutral-800 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-emerald-400" />
        <span>Export Distillation Curve (.CSV)</span>
      </button>
      </aside>
    </>
  );
};

export { UNKNOWN_DISTILLATIONS };

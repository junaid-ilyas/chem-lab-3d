import React, { useState } from 'react';
import { StateVerificationItem, TestTubeState } from '../../types/salt';
import {
  SOLUBILITY_MATRIX_REAGENTS,
  SOLUBILITY_MATRIX_IONS,
  MATRIX_CELLS,
  SALT_PRESETS,
  SaltPreset,
} from '../../services/saltChemistry';
import { CheckCircle2, Clock, Flame, ChevronDown, ChevronUp, Beaker, RotateCcw, PanelRightOpen, X } from 'lucide-react';

interface SaltSidebarProps {
  currentStep: number;
  protocolInstruction: string;
  verificationLedger: StateVerificationItem[];
  activeSaltCode: string;
  activeTubeIndex: number;
  tubes: TestTubeState[];
  lastReactionNote?: string;
  onSelectSaltPreset?: (preset: SaltPreset) => void;
  onSelectTube?: (index: number) => void;
  onResetTube?: () => void;
  isUnknownMode?: boolean;
  activeUnknownSaltCode?: string;
  onOpenUnknownModal?: () => void;
}

export const SaltSidebar: React.FC<SaltSidebarProps> = ({
  currentStep,
  protocolInstruction,
  verificationLedger,
  activeSaltCode,
  activeTubeIndex,
  tubes,
  lastReactionNote,
  onSelectSaltPreset,
  onSelectTube,
  onResetTube,
  isUnknownMode = false,
  activeUnknownSaltCode = 'SAMPLE-X01',
  onOpenUnknownModal,
}) => {
  const [isPresetsExpanded, setIsPresetsExpanded] = useState(false);
  const [isFlameGuideExpanded, setIsFlameGuideExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeTube = tubes[activeTubeIndex] || tubes[0];
  const isActiveTubeMaskedUnknown = isUnknownMode && activeTubeIndex === 0;

  return (
    <>
      {!mobileOpen && (
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open laboratory protocol sidebar"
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
        aria-label="Laboratory protocol sidebar"
        className={`lab-panel-contain ${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex absolute lg:static inset-y-0 right-0 z-30 w-full max-w-80 lg:w-84 lg:max-w-none bg-[#eae5d8] border-l border-[#cdc7b5] h-full flex-col p-3.5 shrink-0 overflow-y-auto space-y-3.5 text-neutral-900 shadow-2xl lg:shadow-none`}
      >
        {/* 1. Header & Step Segments */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold">
              LABORATORY PROTOCOL · STEP 0{currentStep}/04
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close laboratory protocol sidebar"
              className="lg:hidden p-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

        {/* 4 Segment Progress Bars */}
        <div className="grid grid-cols-4 gap-1.5 my-1.5">
          {[1, 2, 3, 4].map((stepIdx) => (
            <div
              key={stepIdx}
              className={`h-2 rounded-sm technical-border ${
                stepIdx <= currentStep ? 'bg-[#141416]' : 'bg-[#ded8c7]'
              }`}
            />
          ))}
        </div>

        <h2 className="text-xs font-bold tracking-tight text-neutral-900 font-mono uppercase leading-snug">
          {protocolInstruction}
        </h2>
      </div>

      {/* 1.5. Unknown Salt Forensic Exam Card */}
      <div className={`p-2.5 rounded-lg border-2 space-y-2 transition-all ${
        isUnknownMode
          ? 'bg-amber-100/70 border-amber-500/80 shadow-sm'
          : 'bg-[#f5f2e9] border-[#ded8c7]'
      }`}>
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider font-bold">
          <span className="flex items-center gap-1.5 text-amber-900">
            <Beaker className="w-3.5 h-3.5 text-amber-700" />
            <span>UNKNOWN SALT FORENSIC EXAM</span>
          </span>
          <span className={`text-[8.5px] px-1.5 py-0.2 rounded font-extrabold ${
            isUnknownMode
              ? 'bg-amber-500 text-neutral-950'
              : 'bg-[#ded8c7] text-neutral-700'
          }`}>
            {isUnknownMode ? activeUnknownSaltCode : 'EXAM MODE'}
          </span>
        </div>

        <p className="text-[10px] font-mono text-neutral-600 leading-tight">
          {isUnknownMode
            ? 'Mystery aliquot loaded in Tube 1. Execute flame and wet reagent tests to deduce identity.'
            : 'Test your qualitative diagnostic skills with unknown inorganic salt mystery aliquots.'}
        </p>

        <button
          onClick={onOpenUnknownModal}
          className="w-full py-2 bg-amber-600 hover:bg-amber-500 active:scale-98 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
        >
          <Beaker className="w-3.5 h-3.5" />
          <span>{isUnknownMode ? 'Diagnose & Submit Identification' : 'Launch Unknown Salt Challenge'}</span>
        </button>
      </div>

      {/* 2. Active Tube Analyte Selector & Salt Preset Loader */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-700 font-bold border-b border-[#ded8c7] pb-1">
          <span className="flex items-center gap-1.5">
            <Beaker className="w-3.5 h-3.5 text-amber-700" />
            <span>TUBE {activeTubeIndex + 1} ANALYTE LOADOUT</span>
          </span>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#ded8c7] text-neutral-700 font-bold">
            {isActiveTubeMaskedUnknown
              ? 'MYSTERY'
              : activeTube.cation === 'none'
              ? 'BLANK CONTROL'
              : activeTube.cation}
          </span>
        </div>

        {/* Active tube switcher buttons */}
        <div className="grid grid-cols-4 gap-1">
          {tubes.map((tube, tIdx) => {
            const isMaskedUnknown = isUnknownMode && tIdx === 0;
            return (
              <button
                key={tube.id}
                onClick={() => onSelectTube && onSelectTube(tIdx)}
                className={`py-1 px-1 rounded text-[10px] font-mono font-bold transition-all border cursor-pointer ${
                  activeTubeIndex === tIdx
                    ? 'bg-[#141416] text-white border-neutral-900 shadow-sm'
                    : 'bg-[#ede7d8] hover:bg-[#e2dccb] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                T{tIdx + 1}{' '}
                {isMaskedUnknown
                  ? '(X-??)'
                  : tube.cation === 'none'
                  ? '(H₂O)'
                  : `(${tube.cation})`}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1 gap-1.5">
          <div className="text-[11px] font-mono font-bold text-neutral-900 truncate">
            {isActiveTubeMaskedUnknown ? `${activeUnknownSaltCode} (Unidentified)` : activeTube.saltName}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onResetTube && (
              <button
                onClick={onResetTube}
                className="flex items-center gap-0.5 text-[9.5px] font-mono text-neutral-700 hover:text-neutral-950 font-bold px-1.5 py-0.5 rounded bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] cursor-pointer"
                title="Wash & reset active test tube to fresh solution"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
            )}
            <button
              onClick={() => setIsPresetsExpanded(!isPresetsExpanded)}
              className="flex items-center gap-1 text-[10px] font-mono text-amber-800 font-bold hover:underline cursor-pointer"
            >
              <span>{isPresetsExpanded ? 'Close' : 'Change Salt'}</span>
              {isPresetsExpanded ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        {lastReactionNote && (
          <div className="text-[10px] font-mono text-neutral-700 bg-[#eae5d8] border border-[#cdc7b5] rounded p-1.5 leading-snug">
            <span className="font-bold text-neutral-900">OBS: </span>
            {lastReactionNote}
          </div>
        )}

        {/* Expandable Salt Presets Dropdown */}
        {isPresetsExpanded && (
          <div className="pt-2 border-t border-[#ded8c7] space-y-1.5">
            <div className="text-[9px] font-mono text-neutral-500 uppercase">
              Select standard analyte for Tube {activeTubeIndex + 1}:
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              {SALT_PRESETS.map((preset) => {
                const isActive =
                  activeTube.cation === preset.cation && activeTube.anion === preset.anion;
                return (
                  <button
                    key={preset.id}
                    onClick={() => {
                      if (onSelectSaltPreset) onSelectSaltPreset(preset);
                      setIsPresetsExpanded(false);
                    }}
                    className={`w-full text-left p-1.5 rounded text-[10px] font-mono border transition-all flex items-center justify-between ${
                      isActive
                        ? 'bg-amber-100/90 border-amber-500 text-amber-950 font-bold'
                        : 'bg-white hover:bg-neutral-50 border-[#ded8c7] text-neutral-800'
                    }`}
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: preset.fluidColorHex }}
                        />
                        <span>{preset.formula}</span>
                        <span className="font-normal text-neutral-600 text-[9px]">
                          ({preset.name})
                        </span>
                      </div>
                      <div className="text-[8.5px] text-neutral-500 mt-0.5">
                        {preset.flameColorName} · {preset.wavelengthNm > 0 ? `${preset.wavelengthNm} nm` : 'No Flare'}
                      </div>
                    </div>
                    {isActive && <CheckCircle2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. Analytical Flame Emission Spectrum Reference Guide */}
      <div className="bg-[#f5f2e9] technical-border rounded-md p-2.5 space-y-2">
        <div
          onClick={() => setIsFlameGuideExpanded(!isFlameGuideExpanded)}
          className="flex items-center justify-between cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-700 font-bold">
            <Flame className="w-3.5 h-3.5 text-amber-600" />
            <span>FLAME EMISSION REFERENCE MATRIX</span>
          </div>
          <button className="text-neutral-500">
            {isFlameGuideExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {/* Quick color chips preview always visible */}
        <div className="grid grid-cols-7 gap-1 pt-0.5">
          <div className="text-center">
            <div className="w-full h-3 rounded-sm bg-[#10b981] border border-black/20" title="Cu2+ Emerald Green (515.2 nm)" />
            <span className="text-[7.5px] font-mono text-neutral-600 font-bold">Cu²⁺</span>
          </div>
          <div className="text-center">
            <div className="w-full h-3 rounded-sm bg-[#f59e0b] border border-black/20" title="Na+ Golden Yellow (589.0 nm)" />
            <span className="text-[7.5px] font-mono text-neutral-600 font-bold">Na⁺</span>
          </div>
          <div className="text-center">
            <div className="w-full h-3 rounded-sm bg-[#84cc16] border border-black/20" title="Ba2+ Apple Green (524.2 nm)" />
            <span className="text-[7.5px] font-mono text-neutral-600 font-bold">Ba²⁺</span>
          </div>
          <div className="text-center">
            <div className="w-full h-3 rounded-sm bg-[#ef4444] border border-black/20" title="Ca2+ Brick Red (622.0 nm)" />
            <span className="text-[7.5px] font-mono text-neutral-600 font-bold">Ca²⁺</span>
          </div>
          <div className="text-center">
            <div className="w-full h-3 rounded-sm bg-[#a855f7] border border-black/20" title="K+ Lilac Violet (766.5 nm)" />
            <span className="text-[7.5px] font-mono text-neutral-600 font-bold">K⁺</span>
          </div>
          <div className="text-center">
            <div className="w-full h-3 rounded-sm bg-[#64748b] border border-black/20" title="Fe3+ No Characteristic Flame Color" />
            <span className="text-[7.5px] font-mono text-neutral-600 font-bold">Fe³⁺</span>
          </div>
          <div className="text-center">
            <div className="w-full h-3 rounded-sm bg-[#38bdf8] border border-black/20" title="Blank Clean Bunsen Blue (Negative Control)" />
            <span className="text-[7.5px] font-mono text-neutral-600 font-bold">H₂O</span>
          </div>
        </div>

        {isFlameGuideExpanded && (
          <div className="pt-2 border-t border-[#ded8c7] space-y-1 text-[9.5px] font-mono">
            <div className="flex items-center justify-between py-0.5 border-b border-[#ded8c7]/50">
              <span className="font-bold text-emerald-800">Cu²⁺ (Copper)</span>
              <span>Emerald Green (515.2 nm)</span>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-[#ded8c7]/50">
              <span className="font-bold text-amber-700">Na⁺ (Sodium)</span>
              <span>Intense Golden Yellow (589.0 nm)</span>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-[#ded8c7]/50">
              <span className="font-bold text-lime-700">Ba²⁺ (Barium)</span>
              <span>Apple Green (524.2 nm)</span>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-[#ded8c7]/50">
              <span className="font-bold text-red-700">Ca²⁺ (Calcium)</span>
              <span>Brick Red (622.0 nm)</span>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-[#ded8c7]/50">
              <span className="font-bold text-purple-700">K⁺ (Potassium)</span>
              <span>Lilac / Violet (766.5 nm)</span>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-[#ded8c7]/50">
              <span className="font-bold text-slate-700">Fe³⁺ (Iron)</span>
              <span>No characteristic flame color</span>
            </div>
            <div className="flex items-center justify-between py-0.5">
              <span className="font-bold text-sky-700">Blank (Distilled H₂O)</span>
              <span>Clean Blue Flame (Negative Control)</span>
            </div>
          </div>
        )}
      </div>

      {/* 4. State Verification Ledger */}
      <div className="border-t border-[#cdc7b5] pt-2">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold mb-1.5">
          STATE VERIFICATION LEDGER
        </div>

        <div className="space-y-1.5">
          {verificationLedger.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-2 rounded bg-[#f5f2e9] border border-[#ded8c7] text-xs font-mono"
            >
              <span className="text-neutral-800 font-medium truncate pr-2">{item.label}</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0 ${
                  item.status === 'ok'
                    ? 'text-emerald-800 bg-emerald-100/70 border border-emerald-300'
                    : 'text-amber-800 bg-amber-100/70 border border-amber-300'
                }`}
              >
                {item.status === 'ok' ? (
                  <>
                    <span>[OK]</span>
                    <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                  </>
                ) : (
                  <>
                    <span>[PND]</span>
                    <Clock className="w-3 h-3 text-amber-700" />
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Ion Solubility & Precipitation Matrix Table */}
      <div className="border-t border-[#cdc7b5] pt-2 flex-1 flex flex-col justify-end">
        <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold mb-1.5 flex items-center justify-between">
          <span>ION SOLUBILITY &amp; PRECIPITATION MATRIX</span>
        </div>

        <div className="overflow-x-auto rounded border border-[#cdc7b5] bg-[#f5f2e9]">
          <table className="w-full text-center text-[9.5px] font-mono border-collapse">
            <thead>
              <tr className="bg-[#ded8c7] border-b border-[#cdc7b5] text-neutral-700 font-bold">
                <th className="py-1 px-1 text-left border-r border-[#cdc7b5]">Reagent</th>
                {SOLUBILITY_MATRIX_IONS.map((ion) => (
                  <th key={ion} className="py-1 px-1 border-r last:border-r-0 border-[#cdc7b5]">
                    {ion}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SOLUBILITY_MATRIX_REAGENTS.map((reagent, idx) => (
                <tr
                  key={reagent}
                  className={`border-b last:border-b-0 border-[#cdc7b5] ${
                    idx % 2 === 0 ? 'bg-[#f5f2e9]' : 'bg-[#eae5d8]'
                  }`}
                >
                  <td className="py-1 px-1 text-left font-bold text-neutral-800 border-r border-[#cdc7b5] whitespace-nowrap">
                    {reagent}
                  </td>
                  {SOLUBILITY_MATRIX_IONS.map((ion) => {
                    const cell = MATRIX_CELLS[reagent]?.[ion] ?? '-';
                    return (
                      <td
                        key={`${reagent}-${ion}`}
                        className={`py-1 px-1 border-r last:border-r-0 border-[#cdc7b5] font-bold ${
                          cell === '✓' ? 'text-emerald-700' : 'text-neutral-400'
                        }`}
                      >
                        {cell}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Salt Sample Code Tag */}
        <div className="mt-2.5 flex items-center justify-between p-2 rounded bg-[#ded8c7]/60 border border-[#cdc7b5] text-[10px] font-mono text-neutral-600">
          <span>ACTIVE SAMPLE:</span>
          <span className="font-extrabold text-neutral-900 bg-white px-1.5 py-0.5 rounded border border-[#cdc7b5]">
            {activeSaltCode}
          </span>
        </div>
      </div>
      </aside>
    </>
  );
};

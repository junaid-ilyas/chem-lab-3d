import React from 'react';
import { ReagentType, ReagentAdditionMode, BunsenAirMode, CationType, AnionType } from '../../types/salt';
import { Flame, RotateCcw } from 'lucide-react';

interface ReagentCarouselBarProps {
  reagentMode: ReagentAdditionMode;
  onToggleReagentMode: () => void;
  onAddReagent: (reagent: ReagentType) => void;
  bunsenMode: BunsenAirMode;
  airVaneAngleDeg: number;
  onRotateAirVane: () => void;
  onTriggerFlameTest: () => void;
  isFlameTesting?: boolean;
  isFlameTested?: boolean;
  isUnknownMode?: boolean;
  wavelengthNm: number;
  cation: CationType;
  anion: AnionType;
  onResetBench?: () => void;
}

const REAGENTS: Array<{ id: ReagentType; label: string }> = [
  { id: 'NaOH', label: 'NaOH' },
  { id: 'NH4OH', label: 'NH₄OH' },
  { id: 'Dil_HCl', label: 'Dil. HCl' },
  { id: 'Dil_H2SO4', label: 'Dil. H₂SO₄' },
  { id: 'BaCl2', label: 'BaCl₂' },
  { id: 'AgNO3', label: 'AgNO₃' },
];

export const ReagentCarouselBar: React.FC<ReagentCarouselBarProps> = ({
  reagentMode,
  onToggleReagentMode,
  onAddReagent,
  bunsenMode,
  airVaneAngleDeg,
  onRotateAirVane,
  onTriggerFlameTest,
  isFlameTesting = false,
  isFlameTested = true,
  isUnknownMode = false,
  wavelengthNm,
  cation,
  anion,
  onResetBench,
}) => {
  return (
    <footer className="h-24 bg-[#ede8dc] border-t-2 border-[#cdc7b5] flex items-stretch px-4 py-2 select-none z-30 shrink-0">
      {/* Left: Reagent Carousel & Burner Control Section */}
      <div className="flex-1 flex flex-col justify-between pr-4 border-r border-[#cdc7b5]">
        {/* Subtitle Header */}
        <div className="text-[11px] font-mono font-bold text-neutral-600 tracking-wider flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>Reagent Carousel &amp; Burner Control</span>
            <span className="text-neutral-400">·</span>
            <span className="text-neutral-700">S-02</span>
          </div>

          <span className="text-[9px] font-mono text-neutral-500 uppercase">
            Click reagent to dispense drops into active test tube
          </span>
        </div>

        {/* Reagent Actuator Buttons & Controls */}
        <div className="flex items-center gap-2">
          {REAGENTS.map((reagent) => (
            <button
              key={reagent.id}
              onClick={() => onAddReagent(reagent.id)}
              className="px-3.5 py-2 bg-[#fdfbf7] hover:bg-white text-neutral-900 border-2 border-[#cdc7b5] active:border-neutral-900 rounded-lg shadow-sm hover:shadow active:scale-95 transition-all text-xs font-mono font-bold tracking-wide flex items-center justify-center cursor-pointer"
              title={`Add ${reagent.label} (${reagentMode}) to active test tube`}
            >
              {reagent.label}
            </button>
          ))}

          {/* DROPWISE ↔ EXCESS Physical Lever Switch */}
          <div className="flex flex-col items-center ml-1 border-l border-[#cdc7b5] pl-2.5">
            <span className="text-[8.5px] font-mono uppercase tracking-wider text-neutral-600 font-bold mb-0.5">
              {reagentMode.toUpperCase()}
            </span>
            <button
              onClick={onToggleReagentMode}
              className="relative w-11 h-5.5 bg-[#ded8c7] rounded-full p-0.5 border border-[#cdc7b5] cursor-pointer shadow-inner transition-colors"
              title="Toggle Dropwise vs Excess reagent addition"
            >
              <div
                className={`w-4.5 h-4.5 rounded-full bg-[#141416] shadow-sm transform transition-transform duration-150 ${
                  reagentMode === 'excess' ? 'translate-x-5.5' : 'translate-x-0'
                }`}
              />
            </button>
            <div className="flex justify-between w-full text-[7px] font-mono text-neutral-500 font-semibold mt-0.5">
              <span>DROP</span>
              <span>EXCESS</span>
            </div>
          </div>

          {/* Dedicated Interactive Flame Test Wand Actuator Button */}
          <button
            onClick={onTriggerFlameTest}
            disabled={isFlameTesting}
            className={`ml-2 px-3.5 py-2 rounded-lg border-2 font-mono text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
              isFlameTesting
                ? 'bg-amber-600 text-white border-amber-700'
                : 'bg-[#141416] hover:bg-neutral-800 text-amber-300 border-neutral-900 active:scale-95'
            }`}
            title="Auto-run full flame test sequence (dip deep into tube & hold in flame)"
          >
            <Flame className="w-4 h-4 text-amber-400" />
            <span>{isFlameTesting ? 'BURNING...' : 'AUTO FLAME TEST'}</span>
          </button>

          {/* Quick Guidance Pill */}
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#ded8c7] border border-[#cdc7b5] text-[10px] font-mono text-neutral-700 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            <span>Or drag wand freely into any tube</span>
          </div>
        </div>
      </div>

      {/* Middle: Bunsen Air Vane Rotary Control */}
      <div className="w-52 px-4 flex flex-col justify-between items-center border-r border-[#cdc7b5]">
        <div className="text-[10px] font-mono uppercase font-bold tracking-wider text-neutral-600 text-center leading-tight">
          BUNSEN AIR VANE <br />
          <span
            className={`font-black ${
              bunsenMode === 'oxidizing' ? 'text-sky-700' : 'text-amber-700'
            }`}
          >
            ({bunsenMode === 'oxidizing' ? 'OXIDIZING · BLUE' : 'SAFETY · YELLOW'})
          </span>
        </div>

        {/* Interactive Rotary Dial */}
        <button
          onClick={onRotateAirVane}
          className="w-10 h-10 rounded-full bg-[#141416] border-2 border-neutral-800 shadow-md flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-all relative group"
          title="Click to rotate Bunsen air vane (toggles between yellow safety flame & roaring blue oxidizing flame)"
        >
          {/* Dial position indicator notch */}
          <div
            className="w-1 h-3.5 bg-amber-400 rounded-full absolute top-1 transition-transform duration-200"
            style={{ transform: `rotate(${airVaneAngleDeg}deg)`, transformOrigin: '50% 16px' }}
          />
          <Flame
            className={`w-3.5 h-3.5 transition-colors ${
              bunsenMode === 'oxidizing' ? 'text-sky-400' : 'text-amber-400'
            }`}
          />
        </button>
      </div>

      {/* Right: High-Contrast Spectroscopic Wavelength & Ion Readout Box + Reset */}
      <div className="flex shrink-0 items-center gap-2 ml-3">
        <div className="w-56 h-16 shrink-0 bg-[#141416] text-white flex items-center justify-center gap-2 px-2 py-1 rounded-lg shadow-inner">
          <div className="flex shrink-0 items-baseline gap-1 font-mono font-black tracking-tight text-white tabular-nums">
            {isFlameTested ? (
              wavelengthNm > 0 ? (
                <>
                  <span className="text-xl">{wavelengthNm.toFixed(1)}</span>
                  <span className="text-[10px] font-normal text-neutral-400">nm</span>
                </>
              ) : (
                <span className="text-sm font-bold text-sky-300">NO FLARE</span>
              )
            ) : (
              <>
                <span className="text-xl">---.-</span>
                <span className="text-[10px] font-normal text-neutral-400">nm</span>
              </>
            )}
          </div>

          <span className="h-7 w-px shrink-0 bg-neutral-700" aria-hidden="true" />

          <div className="min-w-0 truncate text-[12px] font-mono font-black tracking-wide text-[#ea580c]">
              {isUnknownMode ? (
                <span className="text-amber-400 text-[10px] font-bold uppercase tracking-wider">
                  UNKNOWN · TEST IN PROGRESS
                </span>
              ) : cation === 'none' ? (
                <span className="text-sky-300 text-[10px] font-bold">BLANK (DISTILLED H₂O)</span>
              ) : (
                <>
                  <span>{cation}</span>
                  <span className="text-neutral-500">/</span>
                  <span>
                    {anion === 'SO4_2-'
                      ? 'SO₄²⁻'
                      : anion === 'Cl-'
                      ? 'Cl⁻'
                      : anion === 'NO3-'
                      ? 'NO₃⁻'
                      : anion === 'none'
                      ? 'SOLVENT'
                      : 'CO₃²⁻'}
                  </span>
                </>
              )}
          </div>
        </div>

        {onResetBench && (
          <button
            onClick={onResetBench}
            className="p-2.5 text-neutral-700 hover:text-neutral-900 bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded-lg transition-colors cursor-pointer"
            title="Reset all 4 test tubes & Salt Analysis bench"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>
    </footer>
  );
};

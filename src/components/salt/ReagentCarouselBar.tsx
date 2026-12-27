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
  { id: 'BrownRing', label: 'Brown Ring' },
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
    <footer className="min-h-20 bg-[#eae5d8] border-t border-[#cdc7b5] px-3.5 py-2 flex items-center justify-between gap-3 select-none z-30 shrink-0 overflow-x-auto">
      {/* Left: Reagent Carousel & Addition Mode */}
      <div className="flex flex-col gap-1.5 shrink-0">
        <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-neutral-600 flex items-center gap-1.5 whitespace-nowrap">
          <span>Reagent Carousel</span>
          <span className="text-neutral-400">·</span>
          <span className="text-neutral-700">S-02</span>
          <span className="text-neutral-400">·</span>
          <span className="text-neutral-500">Mode: {reagentMode.toUpperCase()}</span>
        </div>

        <div className="flex items-center gap-1">
          {REAGENTS.map((reagent) => (
            <button
              key={reagent.id}
              type="button"
              onClick={() => onAddReagent(reagent.id)}
              className="h-9 px-2.5 bg-[#fdfbf7] hover:bg-white text-neutral-900 border border-[#cdc7b5] active:border-neutral-900 rounded-md shadow-2xs transition-colors text-[11px] font-mono font-bold inline-flex items-center justify-center whitespace-nowrap shrink-0 leading-none cursor-pointer"
              title={`Add ${reagent.label} (${reagentMode}) to active test tube`}
            >
              {reagent.label}
            </button>
          ))}

          <div className="h-6 w-px bg-[#cdc7b5] mx-1 shrink-0" />

          {/* DROPWISE ↔ EXCESS Mode Toggle Button (Uniform h-9) */}
          <button
            type="button"
            onClick={onToggleReagentMode}
            className={`h-9 px-3 rounded-md border text-[11px] font-mono font-bold uppercase inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 leading-none transition-colors cursor-pointer ${
              reagentMode === 'excess'
                ? 'bg-[#141416] text-amber-300 border-[#141416]'
                : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
            }`}
            title="Toggle Dropwise vs Excess reagent addition"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                reagentMode === 'excess' ? 'bg-amber-400' : 'bg-emerald-600'
              }`}
            />
            <span>{reagentMode === 'excess' ? 'EXCESS' : 'DROPWISE'}</span>
          </button>
        </div>
      </div>

      {/* Middle: Flame Spectroscopy & Bunsen Air Vane */}
      <div className="flex flex-col gap-1.5 px-3 border-l border-r border-[#cdc7b5] shrink-0">
        <div className="text-[10px] font-mono uppercase font-bold tracking-wider text-neutral-600 flex items-center gap-1.5 whitespace-nowrap">
          <span>Bunsen &amp; Flame</span>
          <span className="text-neutral-400">·</span>
          <span
            className={`font-black ${
              bunsenMode === 'oxidizing' ? 'text-sky-700' : 'text-amber-700'
            }`}
          >
            {bunsenMode === 'oxidizing' ? 'OXIDIZING' : 'SAFETY'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTriggerFlameTest}
            disabled={isFlameTesting}
            className={`h-9 ps-2.5 pe-3 rounded-md border font-mono text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 leading-none transition-colors cursor-pointer ${
              isFlameTesting
                ? 'bg-amber-600 text-white border-amber-700'
                : 'bg-[#141416] hover:bg-neutral-800 text-amber-300 border-[#141416]'
            }`}
            title="Auto-run full flame test sequence (dip into tube & hold in flame)"
          >
            <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" strokeWidth={2} />
            <span>{isFlameTesting ? 'BURNING…' : 'FLAME TEST'}</span>
          </button>

          <button
            type="button"
            onClick={onRotateAirVane}
            className="h-9 ps-2.5 pe-3 rounded-md bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border border-[#cdc7b5] font-mono text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 leading-none transition-colors cursor-pointer"
            title="Rotate Bunsen air vane (toggles between yellow safety flame & roaring blue oxidizing flame)"
          >
            <span
              className="w-4 h-4 rounded-full bg-[#141416] inline-flex items-center justify-center relative shrink-0"
              aria-hidden="true"
            >
              <span
                className="w-0.5 h-2 bg-amber-400 rounded-full absolute top-0.5 transition-transform duration-200"
                style={{ transform: `rotate(${airVaneAngleDeg}deg)`, transformOrigin: '50% 6px' }}
              />
            </span>
            <span>AIR VANE</span>
          </button>
        </div>
      </div>

      {/* Right: High-Contrast Spectroscopic Wavelength & Ion Readout Box + Reset */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div className="h-14 min-w-52 shrink-0 bg-[#141416] technical-border-dark text-white flex items-center justify-center gap-3 px-4 rounded-md shadow-inner">
          <div className="flex shrink-0 items-baseline gap-1 font-mono font-black tracking-tight text-white tabular-nums whitespace-nowrap">
            {isFlameTested ? (
              wavelengthNm > 0 ? (
                <>
                  <span className="text-xl">{wavelengthNm.toFixed(1)}</span>
                  <span className="text-[10px] font-normal text-neutral-400">nm</span>
                </>
              ) : (
                <span className="text-xs font-bold text-sky-300">NO FLARE</span>
              )
            ) : (
              <>
                <span className="text-xl">---.-</span>
                <span className="text-[10px] font-normal text-neutral-400">nm</span>
              </>
            )}
          </div>

          <span className="h-7 w-px shrink-0 bg-neutral-700" aria-hidden="true" />

          <div className="min-w-0 truncate text-xs font-mono font-black tracking-wide text-[#ea580c] whitespace-nowrap">
            {isUnknownMode ? (
              <span className="text-amber-400 text-[10px] font-bold uppercase tracking-wider">
                UNKNOWN EXAM
              </span>
            ) : cation === 'none' ? (
              <span className="text-sky-300 text-[10px] font-bold">BLANK H₂O</span>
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
            type="button"
            onClick={onResetBench}
            className="h-9 w-9 inline-flex items-center justify-center text-neutral-700 hover:text-neutral-900 bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded-md transition-colors cursor-pointer shrink-0"
            title="Reset all 4 test tubes & Salt Analysis bench"
            aria-label="Reset all 4 test tubes & Salt Analysis bench"
          >
            <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={2} />
          </button>
        )}
      </div>
    </footer>
  );
};

import React from 'react';
import { IndicatorType, AcidType } from '../types/lab';
import { INDICATOR_PROFILES, getIndicatorColor } from '../services/chemistryKinetics';
import { Pipette, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface IndicatorSelectorProps {
  currentIndicator: IndicatorType;
  currentPh: number;
  acidType: AcidType;
  onSelectIndicator: (indicator: IndicatorType) => void;
  className?: string;
}

export const IndicatorSelector: React.FC<IndicatorSelectorProps> = ({
  currentIndicator,
  currentPh,
  acidType,
  onSelectIndicator,
  className = '',
}) => {
  const activeProfile = INDICATOR_PROFILES[currentIndicator];
  const colorProfile = getIndicatorColor(currentIndicator, currentPh, false);
  const suitability = activeProfile.suitability[acidType];

  const indicatorList: IndicatorType[] = [
    'phenolphthalein',
    'bromothymol_blue',
    'methyl_orange',
    'starch',
    'kmno4',
  ];

  return (
    <div className={`bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2.5 text-xs font-mono ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between text-[10px] text-neutral-600 uppercase font-bold tracking-wider">
        <span className="flex items-center gap-1.5 text-neutral-800">
          <Pipette className="w-3.5 h-3.5 text-orange-600" strokeWidth={2} absoluteStrokeWidth />
          INDICATOR REAGENT TRAY
        </span>
        <span className="text-neutral-500">SELECT 1 OF 5</span>
      </div>

      {/* Indicator Selection Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {indicatorList.map((indKey) => {
          const profile = INDICATOR_PROFILES[indKey];
          const isSelected = currentIndicator === indKey;
          const indSuitability = profile.suitability[acidType];

          return (
            <button
              key={indKey}
              onClick={() => onSelectIndicator(indKey)}
              className={`p-2 rounded border flex flex-col items-center justify-between transition-all select-none text-start relative ${
                isSelected
                  ? 'border-neutral-900 bg-[#eae5d8] shadow-sm ring-1 ring-neutral-900'
                  : 'border-[#cdc7b5] bg-[#faf8f2] hover:bg-[#eae5d8]/70 hover:border-neutral-600'
              }`}
              title={
                profile.isRedoxOnly
                  ? `Select ${profile.name} (redox-only visual)`
                  : `Select ${profile.name} (pH ${profile.phRange[0]} - ${profile.phRange[1]})`
              }
            >
              {/* Suitability Dot */}
              <div
                className={`absolute top-1.5 end-1.5 w-1.5 h-1.5 rounded-full ${
                  indSuitability.status === 'optimal'
                    ? 'bg-emerald-600'
                    : indSuitability.status === 'acceptable'
                    ? 'bg-amber-500'
                    : 'bg-red-600 motion-safe:animate-pulse'
                }`}
                title={`Suitability: ${indSuitability.status}`}
              />

              {/* Indicator Gradient Preview Pill */}
              <div
                className="w-full h-3 rounded-sm border border-neutral-400 mb-1.5 shadow-inner"
                style={{
                  background:
                    indKey === 'phenolphthalein'
                      ? 'linear-gradient(to right, #DFEFF9 0%, #fbcfe8 50%, #db2777 100%)'
                      : indKey === 'bromothymol_blue'
                      ? 'linear-gradient(to right, #fde047 0%, #10b981 50%, #2563eb 100%)'
                      : indKey === 'starch'
                      ? 'linear-gradient(to right, #f5f2e9 0%, #93c5fd 45%, #172554 100%)'
                      : indKey === 'kmno4'
                      ? 'linear-gradient(to right, #f5f2e9 0%, #e879f9 45%, #7e22ce 100%)'
                      : 'linear-gradient(to right, #ef4444 0%, #f97316 45%, #eab308 100%)',
                }}
              />

              <div className="w-full">
                <div className="font-bold text-[10.5px] leading-tight text-neutral-900 truncate">
                  {indKey === 'phenolphthalein'
                    ? 'Phenol.'
                    : indKey === 'bromothymol_blue'
                    ? 'Bromothymol'
                    : indKey === 'starch'
                    ? 'Starch'
                    : indKey === 'kmno4'
                    ? 'KMnO₄'
                    : 'Methyl Or.'}
                </div>
                <div className="text-[9px] text-neutral-600 font-medium">
                  {profile.isRedoxOnly ? 'Redox visual' : `pH ${profile.phRange[0]} - ${profile.phRange[1]}`}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Indicator Status & Live Solution Swatch */}
      <div className="border border-[#cdc7b5] bg-[#faf8f2] rounded p-2 space-y-1.5">
        <div className="flex items-center justify-between text-[10.5px]">
          <span className="font-bold text-neutral-900">{activeProfile.name}</span>
          <span className="text-[9.5px] text-neutral-600">
            {activeProfile.isRedoxOnly ? 'Not a pH indicator' : `pKa = ${activeProfile.pKa.toFixed(2)}`}
          </span>
        </div>

        {/* Live Swatch */}
        <div className="flex items-center gap-2 pt-0.5">
          <div
            className="w-4 h-4 rounded-full border border-neutral-400 shadow-inner shrink-0"
            style={{ backgroundColor: colorProfile.hex }}
          />
          <div className="min-w-0 flex-1">
            <span className="font-semibold text-neutral-900 text-xs block text-pretty">
              {colorProfile.description}
            </span>
          </div>
        </div>

        {/* Analytical Suitability Assessment Tag */}
        <div
          className={`flex items-start gap-1.5 p-1.5 rounded text-[10px] leading-tight border ${
            suitability.status === 'optimal'
              ? 'bg-emerald-50/80 text-emerald-900 border-emerald-300'
              : suitability.status === 'acceptable'
              ? 'bg-amber-50/80 text-amber-900 border-amber-300'
              : 'bg-red-50/80 text-red-900 border-red-300'
          }`}
        >
          {suitability.status === 'optimal' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" strokeWidth={2} absoluteStrokeWidth />
          ) : suitability.status === 'acceptable' ? (
            <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" strokeWidth={2} absoluteStrokeWidth />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0 mt-0.5" strokeWidth={2} absoluteStrokeWidth />
          )}
          <div>
            <span className="font-bold uppercase tracking-wider block">
              {suitability.status === 'optimal'
                ? 'Ideal Analytical Match'
                : suitability.status === 'acceptable'
                ? 'Acceptable Precision'
                : 'Severe Mismatch Error'}
            </span>
            <span className="text-[9.5px] opacity-90">{suitability.note}</span>
          </div>
        </div>

        {currentIndicator === 'kmno4' && (
          <div className="p-1.5 rounded border border-fuchsia-300 bg-fuchsia-50/70 text-[9.5px] leading-tight text-fuchsia-950">
            <span className="font-bold uppercase tracking-wider">Self-indicator mechanism</span>
            <span className="block mt-0.5">
              Unreacted KMnO₄ is deep purple. Reduction removes that color; the first faint, persistent pink-purple
              tint marks a slight excess at the redox endpoint.
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

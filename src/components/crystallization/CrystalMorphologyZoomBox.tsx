import React, { useState } from 'react';
import { CrystallizationSolute, CoolingMode } from '../../types/crystallization';
import { SOLUTE_PROFILES } from '../../services/crystallizationChemistry';
import { Eye, Maximize2, Minimize2 } from 'lucide-react';

interface CrystalMorphologyZoomBoxProps {
  solute: CrystallizationSolute;
  coolingMode: CoolingMode;
  growthProgress: number; // 0.0 to 1.0
  crystallizedMassG: number;
  temperatureC: number;
  filtrationStatus?: 'idle' | 'filtering' | 'filtered';
  isWeighedOnWatchGlass?: boolean;
  hasColdWash?: boolean;
  anchor?: { x: number; y: number; visible: boolean };
}

export const CrystalMorphologyZoomBox: React.FC<CrystalMorphologyZoomBoxProps> = ({
  solute,
  coolingMode,
  growthProgress,
  crystallizedMassG,
  temperatureC,
  filtrationStatus = 'idle',
  isWeighedOnWatchGlass = false,
  hasColdWash = false,
  anchor,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const profile = SOLUTE_PROFILES[solute];
  const boxWidth = 252;
  const boxHeight = 216;
  const boxTop = 75;
  const boxLeft = 32;

  const boxAnchorX = boxLeft + boxWidth;
  const boxAnchorY = boxTop + boxHeight * 0.45;

  const targetX = anchor ? anchor.x : boxAnchorX + 90;
  const targetY = anchor ? anchor.y : boxAnchorY + 60;
  const isLineVisible = isExpanded && (anchor ? anchor.visible : true);

  const midX = (boxAnchorX + targetX) / 2;
  const pathD = `M ${boxAnchorX} ${boxAnchorY} L ${midX} ${boxAnchorY} L ${targetX} ${targetY}`;

  const crystalCount = Math.floor(growthProgress * 28);
  const avgSizeMicrons = Math.round(
    coolingMode === 'slow_bench'
      ? 200 + growthProgress * 2200 // Large gem prisms up to 2.4 mm
      : 50 + growthProgress * 450 // Fine microcrystals around 500 microns
  );

  if (!isExpanded) {
    return (
      <button
        type="button"
        onClick={() => setIsExpanded(true)}
        className="absolute top-[75px] left-8 z-20 pointer-events-auto select-none rounded-lg border-2 border-neutral-900 bg-[#f5f2e9] hover:bg-[#eae5d8] shadow-lg flex items-center gap-2 px-2.5 py-1.5 font-mono text-xs transition-colors cursor-pointer"
        title="Expand crystal morphology microscope"
        aria-label="Expand crystal morphology microscope"
      >
        <Eye className="w-3.5 h-3.5 text-sky-700 shrink-0" />
        <span className="font-bold text-neutral-800 text-[10.5px]">40X:</span>
        <span className="font-extrabold text-sky-800 text-[10.5px]">
          {profile.crystalHabit.split(' ')[0]}
        </span>
        <span className="text-[9.5px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded border border-amber-300 tabular-nums">
          {crystallizedMassG.toFixed(1)} g
        </span>
        <Maximize2 className="w-3 h-3 text-neutral-600 shrink-0" />
      </button>
    );
  }

  return (
    <>
      {/* Technical Laboratory Drafting Leader Line connecting Zoom Box to 3D Beaker */}
      {isLineVisible && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible">
          <path
            d={pathD}
            fill="none"
            stroke="#b45309"
            strokeWidth="1.4"
            strokeDasharray="4 3"
            opacity={0.85}
          />
          {/* Target Reticle at Beaker rim */}
          <circle cx={targetX} cy={targetY} r="4.5" fill="none" stroke="#b45309" strokeWidth="1.2" />
          <circle cx={targetX} cy={targetY} r="1.5" fill="#b45309" />
        </svg>
      )}

      {/* Microscope Viewport Inset Box (Concentric radius: outer 16px = inner 6px + 10px padding) */}
      <div
        className="absolute top-[75px] left-8 z-20 pointer-events-auto select-none"
        style={{ width: `${boxWidth}px` }}
      >
        <div
          className="bg-[#f5f2e9] technical-border rounded-2xl border-2 border-neutral-900 p-2.5 select-none pointer-events-auto"
          style={{
            boxShadow: '0 16px 28px -8px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.08)',
          }}
        >
          {/* Single-line Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#ded8c7] pb-1.5 mb-2">
            <div className="flex items-center gap-1.5 min-w-0 font-bold text-neutral-900">
              <Eye className="w-3.5 h-3.5 text-sky-700 shrink-0" strokeWidth={2} />
              <span className="text-[10px] font-mono uppercase tracking-wide text-neutral-900 whitespace-nowrap truncate">
                CRYSTAL MORPHOLOGY
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[9px] font-mono text-neutral-800 font-bold bg-[#eae5d8] px-1.5 py-0.5 rounded border border-[#cdc7b5] whitespace-nowrap leading-none tabular-nums">
                40X
              </span>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="w-5 h-5 inline-flex items-center justify-center rounded hover:bg-neutral-800/10 text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer shrink-0"
                title="Shrink crystal morphology inset"
                aria-label="Shrink crystal morphology inset"
              >
                <Minimize2 className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Microscopic Circular Aperture Viewport (Dark Polarized Chamber) */}
          <div className="w-full h-36 rounded-md relative overflow-hidden flex items-center justify-center border border-[#cdc7b5] bg-[#0c1222] shadow-inner">
            {/* Ambient polarized illumination background */}
            <div
              className="absolute inset-0 opacity-70 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.15) 0%, transparent 70%), linear-gradient(135deg, rgba(0,0,0,0.6) 0%, rgba(2, 132, 199, 0.25) 100%)`,
              }}
            />

            {/* Crosshair Reticle & Micrometer Scale */}
            <div className="absolute inset-0 pointer-events-none opacity-25">
              <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-sky-300" />
              <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-sky-300" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-26 h-26 rounded-full border border-sky-300" />
            </div>

            {/* Real-Time Microscopic Crystal Lattice Growth */}
            {growthProgress > 0.02 ? (
              <div className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center">
                {/* Solute Specific Morphology */}
                {solute === 'copper_sulfate' && (
                  // Triclinic Prisms / Rhombic Gem Faces
                  [...Array(Math.max(4, crystalCount))].map((_, i) => {
                    const rot = (i * 47) % 360;
                    const scale = 0.4 + (i % 5) * 0.25 + growthProgress * 0.6;
                    const left = 20 + ((i * 23) % 60);
                    const top = 20 + ((i * 31) % 60);
                    return (
                      <div
                        key={`cu-${i}`}
                        className="absolute transform transition-transform duration-500 shadow-lg"
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${16 * scale}px`,
                          height: `${28 * scale}px`,
                          transform: `rotate(${rot}deg) skewX(${coolingMode === 'slow_bench' ? '12deg' : '4deg'})`,
                          backgroundColor: '#0284c7',
                          border: '1.2px solid rgba(255, 255, 255, 0.65)',
                          boxShadow: '0 4px 10px rgba(0,0,0,0.6), inset 0 0 6px rgba(255,255,255,0.4)',
                        }}
                      >
                        <div className="absolute top-0 right-0 w-2 h-2 bg-white/40 blur-[0.5px]" />
                      </div>
                    );
                  })
                )}

                {solute === 'benzoic_acid' && (
                  // Acicular Interlacing White Needles
                  [...Array(Math.max(6, crystalCount * 2))].map((_, i) => {
                    const rot = (i * 37) % 180 - 90;
                    const length = 25 + (i % 6) * 12 + growthProgress * 25;
                    const left = 15 + ((i * 17) % 70);
                    const top = 15 + ((i * 29) % 70);
                    return (
                      <div
                        key={`ba-${i}`}
                        className="absolute bg-white/90 shadow-sm transition-all duration-300"
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${length}px`,
                          height: '2px',
                          transform: `rotate(${rot}deg)`,
                          boxShadow: '0 0 4px rgba(255,255,255,0.8)',
                        }}
                      />
                    );
                  })
                )}

                {solute === 'potassium_alum' && (
                  // Octahedral Bipyramids
                  [...Array(Math.max(4, crystalCount))].map((_, i) => {
                    const size = 18 + (i % 4) * 8 + growthProgress * 16;
                    const left = 20 + ((i * 29) % 60);
                    const top = 20 + ((i * 23) % 60);
                    return (
                      <div
                        key={`alum-${i}`}
                        className="absolute transform rotate-45 border-2 border-white/80 bg-sky-200/60 transition-all shadow-md"
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${size}px`,
                          height: `${size}px`,
                        }}
                      />
                    );
                  })
                )}

                {solute === 'potassium_nitrate' && (
                  // Orthorhombic Clusters
                  [...Array(Math.max(5, crystalCount))].map((_, i) => {
                    const rot = (i * 53) % 360;
                    const scale = 0.5 + (i % 4) * 0.2 + growthProgress * 0.5;
                    const left = 20 + ((i * 19) % 60);
                    const top = 20 + ((i * 37) % 60);
                    return (
                      <div
                        key={`kno3-${i}`}
                        className="absolute bg-neutral-100/80 border border-white shadow-sm"
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${12 * scale}px`,
                          height: `${24 * scale}px`,
                          transform: `rotate(${rot}deg)`,
                        }}
                      />
                    );
                  })
                )}
              </div>
            ) : (
              <div className="text-center z-10 p-2">
                <div className="text-[11px] font-mono text-white/90 font-bold uppercase tracking-wider">
                  {temperatureC > 70 ? 'Hot Saturated Solute' : 'Clear Solution'}
                </div>
                <div className="text-[9px] font-mono text-white/70 mt-0.5">
                  {temperatureC > 70 ? 'Cool beaker to induce nucleation' : 'Undissolved solute or no crystals yet'}
                </div>
              </div>
            )}

            {/* Magnification Reticle Legend */}
            <div className="absolute bottom-1 right-2 text-[8px] font-mono text-sky-300 font-bold bg-black/70 px-1 rounded border border-sky-900/50">
              {avgSizeMicrons} µm
            </div>
          </div>

          {/* Microscopic Caption Metadata (Styled in warm parchment lab aesthetic) */}
          <div className="mt-2 pt-1.5 border-t border-[#ded8c7] text-left font-mono space-y-0.5">
            <div className="flex items-center justify-between text-xs font-bold text-neutral-900 tracking-wide">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-neutral-500 font-bold uppercase">HABIT:</span>
                <span className="text-sky-800 font-extrabold truncate max-w-[120px]">
                  {profile.crystalHabit.split(' ')[0]}
                </span>
              </div>
              <div className="text-[9px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.2 rounded border border-amber-300">
                {crystallizedMassG.toFixed(1)} g XTL
              </div>
            </div>
            <div className="text-[9.5px] font-mono uppercase tracking-wider text-neutral-600 font-semibold truncate">
              {isWeighedOnWatchGlass
                ? 'Dried on Watch Glass · Balance Tared'
                : filtrationStatus === 'filtered'
                ? hasColdWash
                  ? 'Washed Filter Cake · Büchner'
                  : 'Collected on Filter Cake · Büchner'
                : filtrationStatus === 'filtering'
                ? 'Vacuum Filtration Transfer...'
                : coolingMode === 'slow_bench'
                ? 'Equilibrium Slow Cooling'
                : coolingMode === 'ice_bath'
                ? 'Rapid Quench · Fine Needles'
                : 'Ambient Liquid State'}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

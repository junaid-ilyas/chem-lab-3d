import React from 'react';
import { PrecipitateInfo } from '../../types/salt';

interface PrecipitateZoomBoxProps {
  precipitate: PrecipitateInfo | null;
  fluidColorHex: string;
  tubeLabel: string;
  fluidVolumeMl?: number;
  anchor?: { x: number; y: number; visible: boolean };
}

export const PrecipitateZoomBox: React.FC<PrecipitateZoomBoxProps> = ({
  precipitate,
  fluidColorHex,
  tubeLabel,
  fluidVolumeMl = 4.2,
  anchor,
}) => {
  const boxWidth = 205;
  const boxHeight = 185;
  const boxTop = 75;
  const boxLeft = 32;

  // Connection anchor point from bottom-right of box
  const boxAnchorX = boxLeft + boxWidth;
  const boxAnchorY = boxTop + boxHeight * 0.45;

  const targetX = anchor ? anchor.x : boxAnchorX + 90;
  const targetY = anchor ? anchor.y : boxAnchorY + 60;
  const isLineVisible = anchor ? anchor.visible : true;

  // Intermediate dog-leg path for technical laboratory drafting leader line
  const midX = (boxAnchorX + targetX) / 2;
  const pathD = `M ${boxAnchorX} ${boxAnchorY} L ${midX} ${boxAnchorY} L ${targetX} ${targetY}`;

  return (
    <>
      {/* SVG Dashed Leader Line linking Zoom Box to 3D Test Tube */}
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
          {/* Target Reticle at Test Tube */}
          <circle cx={targetX} cy={targetY} r="4.5" fill="none" stroke="#b45309" strokeWidth="1.2" />
          <circle cx={targetX} cy={targetY} r="1.5" fill="#b45309" />
        </svg>
      )}

      {/* High-Resolution Macro Inset Box */}
      <div
        className="absolute top-[75px] left-8 z-20 pointer-events-auto select-none"
        style={{ width: `${boxWidth}px` }}
      >
        <div className="bg-[#141416] rounded-xl border-2 border-neutral-900 shadow-2xl overflow-hidden p-2.5">
          {/* Microscope Viewport Aperture */}
          <div
            className="w-full h-38 rounded-lg relative overflow-hidden flex items-center justify-center border border-neutral-800 transition-colors duration-500"
            style={{ backgroundColor: fluidColorHex }}
          >
            {/* Ambient Fluid Caustics & Shading Gradient */}
            <div
              className="absolute inset-0 opacity-80 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 45% 35%, rgba(255,255,255,0.30) 0%, transparent 65%), linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.55) 100%)`,
              }}
            />

            {/* Suspended Animated Precipitate Flocculation Particles */}
            {precipitate ? (
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                {[...Array(32)].map((_, i) => {
                  const size = 5 + (i % 6) * 4;
                  const initialTop = 8 + (i * 13) % 80;
                  const left = 10 + (i * 19) % 78;
                  const animDuration = 4 + (i % 5) * 1.5;
                  const delay = (i * 0.25) % 2.5;

                  return (
                    <div
                      key={i}
                      className="absolute rounded-full transition-all"
                      style={{
                        width: `${size}px`,
                        height: `${size * 0.85}px`,
                        top: `${initialTop}%`,
                        left: `${left}%`,
                        backgroundColor: precipitate.colorHex,
                        opacity: 0.65 + (i % 4) * 0.1,
                        filter: 'blur(0.5px)',
                        boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
                        animation: `flocFloat ${animDuration}s ease-in-out ${delay}s infinite alternate`,
                      }}
                    />
                  );
                })}

                {/* Micro-Bubbles rising through suspension */}
                {[...Array(6)].map((_, bIdx) => (
                  <div
                    key={`b-${bIdx}`}
                    className="absolute w-1.5 h-1.5 rounded-full bg-white/40 border border-white/60 animate-bounce"
                    style={{
                      left: `${20 + bIdx * 14}%`,
                      bottom: '10%',
                      animationDuration: `${2.2 + bIdx * 0.4}s`,
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center z-10 p-2">
                <div className="text-[11px] font-mono text-white/90 font-bold uppercase tracking-wider">
                  True Solution
                </div>
                <div className="text-[9px] font-mono text-white/60 mt-0.5">
                  Precipitate Dissolved · Complex Ion Formed
                </div>
              </div>
            )}

            {/* Borosilicate Curvature Reflections */}
            <div className="absolute left-2.5 top-0 bottom-0 w-2 bg-gradient-to-r from-white/30 to-transparent rounded-full blur-[0.6px]" />
            <div className="absolute right-2.5 top-0 bottom-0 w-1.2 bg-gradient-to-l from-white/20 to-transparent rounded-full" />

            {/* Graduated Meniscus Volume Indicator Line */}
            <div
              className="absolute left-0 right-0 h-1 bg-white/40 border-t border-b border-white/60 pointer-events-none transition-all duration-500"
              style={{
                bottom: `${Math.min(95, Math.max(12, (fluidVolumeMl / 10.0) * 100))}%`,
              }}
            >
              <div className="absolute right-1 -top-3 text-[8px] font-mono text-white/90 font-bold bg-black/60 px-1 rounded">
                {fluidVolumeMl.toFixed(1)} mL
              </div>
            </div>
          </div>

          {/* Micro Caption Typography matching Design Reference */}
          <div className="mt-2 text-left font-mono space-y-0.5">
            <div className="flex items-center justify-between text-xs font-bold text-white tracking-wide">
              <div className="flex items-center gap-1.5">
                <span>PPT //</span>
                <span className="text-amber-400 font-extrabold">
                  {precipitate ? precipitate.formula : 'None'}
                </span>
              </div>
              <div className="text-[10px] text-sky-400 font-bold bg-sky-950/60 px-1.5 py-0.2 rounded border border-sky-800/40">
                VOL // {fluidVolumeMl.toFixed(1)} mL
              </div>
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 font-medium truncate">
              {precipitate ? `${precipitate.texture} ${precipitate.name}` : tubeLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Embedded CSS for Brownian fluid particle oscillation */}
      <style>{`
        @keyframes flocFloat {
          0% {
            transform: translateY(0px) translateX(0px) rotate(0deg) scale(1);
          }
          50% {
            transform: translateY(6px) translateX(3px) rotate(15deg) scale(1.05);
          }
          100% {
            transform: translateY(12px) translateX(-2px) rotate(-10deg) scale(0.95);
          }
        }
      `}</style>
    </>
  );
};

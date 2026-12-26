import React, { useRef } from 'react';
import { PrecipitateInfo } from '../../types/salt';
import { useDraggablePill } from '../../hooks/useDraggablePill';

interface PrecipitateZoomBoxProps {
  precipitate: PrecipitateInfo | null;
  precipitates?: PrecipitateInfo[];
  fluidColorHex: string;
  tubeLabel: string;
  fluidVolumeMl?: number;
  hasEffervescence?: boolean;
  effervescenceGas?: string;
  anchor?: { x: number; y: number; visible: boolean };
  dragContainerRef: React.RefObject<HTMLDivElement | null>;
}

export const PrecipitateZoomBox: React.FC<PrecipitateZoomBoxProps> = ({
  precipitate,
  precipitates,
  fluidColorHex,
  tubeLabel,
  fluidVolumeMl = 4.2,
  hasEffervescence = false,
  effervescenceGas,
  anchor,
  dragContainerRef,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const boxWidth = 205;
  const boxHeight = 185;
  const {
    position,
    positionStyle,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
  } = useDraggablePill({
    enabled: true,
    containerRef: dragContainerRef,
    pillRef: boxRef,
  });

  const boxLeft = position?.x ?? 32;
  const boxTop = position?.y ?? 75;

  // Connection anchor point from bottom-right of box
  const boxAnchorX = boxLeft + boxWidth;
  const boxAnchorY = boxTop + boxHeight * 0.45;

  const targetX = anchor ? anchor.x : boxAnchorX + 90;
  const targetY = anchor ? anchor.y : boxAnchorY + 60;
  const isLineVisible = anchor ? anchor.visible : true;

  // Intermediate dog-leg path for technical laboratory drafting leader line
  const midX = (boxAnchorX + targetX) / 2;
  const pathD = `M ${boxAnchorX} ${boxAnchorY} L ${midX} ${boxAnchorY} L ${targetX} ${targetY}`;

  const meniscusBottomPct = Math.min(95, Math.max(12, (fluidVolumeMl / 10.0) * 100));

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
        ref={boxRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        className="absolute top-[75px] left-8 z-20 pointer-events-auto select-none cursor-grab active:cursor-grabbing touch-none"
        style={{ width: `${boxWidth}px`, ...positionStyle }}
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

            {/* Effervescence Rapid Rising Gas Bubbles */}
            {hasEffervescence && (
              <div className="absolute inset-0 overflow-hidden pointer-events-none z-10">
                {[...Array(26)].map((_, i) => {
                  const size = 3 + (i % 5) * 2;
                  const left = 8 + (i * 17) % 84;
                  const duration = 0.7 + (i % 6) * 0.2;
                  const delay = (i * 0.12) % 1.2;

                  return (
                    <div
                      key={`eff-bubble-${i}`}
                      className="absolute rounded-full border border-white/80 bg-white/40 shadow-sm"
                      style={{
                        width: `${size}px`,
                        height: `${size}px`,
                        left: `${left}%`,
                        bottom: '4%',
                        animation: `effBubbleRise ${duration}s linear ${delay}s infinite`,
                      }}
                    />
                  );
                })}

                {/* Frothy Gas Head Foam layer sitting right at the meniscus */}
                <div
                  className="absolute left-0 right-0 flex items-center justify-around pointer-events-none px-2"
                  style={{
                    bottom: `${Math.min(92, meniscusBottomPct - 2)}%`,
                    height: '14px',
                  }}
                >
                  {[...Array(12)].map((_, fi) => (
                    <div
                      key={`foam-${fi}`}
                      className="w-3 h-2.5 rounded-full bg-white/60 border border-white/80"
                      style={{
                        transform: `scale(${0.8 + (fi % 4) * 0.2}) translateY(${(fi % 3) * -1}px)`,
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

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

                {/* Ambient Micro-Bubbles rising through suspension */}
                {!hasEffervescence && [...Array(6)].map((_, bIdx) => (
                  <div
                    key={`b-${bIdx}`}
                    className="absolute w-1.5 h-1.5 rounded-full bg-white/40 border border-white/60"
                    style={{
                      left: `${20 + bIdx * 14}%`,
                      bottom: '10%',
                      animationDuration: `${2.2 + bIdx * 0.4}s`,
                    }}
                  />
                ))}
              </div>
            ) : !hasEffervescence ? (
              <div className="text-center z-10 p-2">
                <div className="text-[11px] font-mono text-white/90 font-bold uppercase tracking-wider">
                  {tubeLabel.includes('Blank') || tubeLabel.includes('H₂O')
                    ? 'Distilled Water Blank'
                    : 'True Solution'}
                </div>
                <div className="text-[9px] font-mono text-white/70 mt-0.5">
                  {tubeLabel.includes('Blank') || tubeLabel.includes('H₂O')
                    ? 'Pure Solvent · Negative Control'
                    : 'Precipitate Dissolved · Complex Ion Formed'}
                </div>
              </div>
            ) : (
              <div className="text-center z-10 p-2">
                <div className="text-[11px] font-mono text-amber-300 font-extrabold uppercase tracking-wider">
                  {effervescenceGas ? effervescenceGas.split(' ')[0] : 'Gas Evolution'}
                </div>
                <div className="text-[9px] font-mono text-white/80 mt-0.5">
                  Brisk Effervescence Observed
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
                bottom: `${meniscusBottomPct}%`,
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
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="shrink-0">{hasEffervescence ? 'GAS //' : 'PPT //'}</span>
                <span className="text-amber-400 font-extrabold truncate">
                  {hasEffervescence
                    ? (effervescenceGas?.split(' ')[0] || 'CO₂↑')
                    : precipitates && precipitates.length > 0
                    ? precipitates.map((p) => p.formula).join(' + ')
                    : (precipitate ? precipitate.formula : 'None')}
                </span>
              </div>
              <div className="text-[10px] text-sky-400 font-bold bg-sky-950/60 px-1.5 py-0.2 rounded border border-sky-800/40">
                VOL // {fluidVolumeMl.toFixed(1)} mL
              </div>
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 font-medium truncate">
              {hasEffervescence
                ? `[BRISK EFFERVESCENCE] ${effervescenceGas || 'Gas Evolution'}`
                : precipitate
                ? `${precipitate.texture} ${precipitate.name}`
                : tubeLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Embedded CSS for Brownian fluid particle oscillation & Rapid Bubble Effervescence */}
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
        @keyframes effBubbleRise {
          0% {
            transform: translateY(0px) scale(0.6);
            opacity: 0.3;
          }
          50% {
            transform: translateY(-50px) scale(1.1);
            opacity: 0.9;
          }
          95% {
            transform: translateY(-95px) scale(1.3);
            opacity: 0.9;
          }
          100% {
            transform: translateY(-100px) scale(1.5);
            opacity: 0;
          }
        }
      `}</style>
    </>
  );
};

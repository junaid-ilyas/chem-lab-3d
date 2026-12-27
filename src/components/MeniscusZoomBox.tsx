import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import { BuretteAnchor } from './ThreeLabCanvas';
import { calculateParallax, ParallaxCalculation } from '../services/opticalParallax';
import { useDraggablePill } from '../hooks/useDraggablePill';
import {
  Maximize2,
  Minimize2,
  ZoomIn,
  Eye,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';

interface MeniscusZoomBoxProps {
  currentVolume: number; // Volume remaining in burette (0 to 50 mL)
  dispensedVolume: number; // Volume dispensed (0 to 50 mL), which matches the burette reading!
  anchor?: BuretteAnchor | null;
  onEyeLevelChange?: (angle: number, isAligned: boolean, apparentVolume: number) => void;
  dragContainerRef: React.RefObject<HTMLDivElement | null>;
}

const CALLOUT_SHADOW =
  '[box-shadow:0_0_0_1px_oklch(0_0_0/0.12),0_2px_4px_-1px_oklch(0_0_0/0.08),0_4px_8px_0_oklch(0_0_0/0.06)]';
const CARD_SHADOW =
  '[box-shadow:0_0_0_1px_oklch(0_0_0/0.24),0_16px_32px_-8px_oklch(0_0_0/0.34),0_4px_10px_-2px_oklch(0_0_0/0.16)]';
const COMPACT_SHADOW =
  '[box-shadow:0_0_0_1px_oklch(0_0_0/0.16),0_6px_16px_-4px_oklch(0_0_0/0.20),0_2px_4px_0_oklch(0_0_0/0.08)]';

export const MeniscusZoomBox: React.FC<MeniscusZoomBoxProps> = ({
  dispensedVolume,
  anchor,
  onEyeLevelChange,
  dragContainerRef,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [viewingAngle, setViewingAngle] = useState<number>(0.0); // degrees [-5.0, +5.0]
  const [cardPos, setCardPos] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  }>({
    left: 0,
    top: 0,
    width: 272,
    height: 272,
  });

  const {
    position,
    positionStyle,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClick,
  } = useDraggablePill({
    enabled: !isExpanded,
    containerRef: dragContainerRef,
    pillRef: cardRef,
  });

  const trueReading = Math.min(50, Math.max(0, dispensedVolume));
  const parallax: ParallaxCalculation = calculateParallax(trueReading, viewingAngle);

  const onEyeLevelChangeRef = useRef(onEyeLevelChange);
  onEyeLevelChangeRef.current = onEyeLevelChange;
  const lastReportedRef = useRef<{ angle: number; isAligned: boolean } | null>(null);

  useEffect(() => {
    if (
      lastReportedRef.current &&
      lastReportedRef.current.angle === parallax.viewingAngleDeg &&
      lastReportedRef.current.isAligned === parallax.isAligned
    ) {
      return;
    }
    lastReportedRef.current = {
      angle: parallax.viewingAngleDeg,
      isAligned: parallax.isAligned,
    };

    if (onEyeLevelChangeRef.current) {
      onEyeLevelChangeRef.current(
        parallax.viewingAngleDeg,
        parallax.isAligned,
        parallax.apparentReadingMl
      );
    }
  }, [parallax.viewingAngleDeg, parallax.isAligned, parallax.apparentReadingMl]);

  useLayoutEffect(() => {
    const updateCardRect = () => {
      if (!cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const parentRect = cardRef.current.parentElement?.getBoundingClientRect() || {
        left: 0,
        top: 0,
      };

      const newLeft = rect.left - parentRect.left;
      const newTop = rect.top - parentRect.top;
      const newWidth = rect.width;
      const newHeight = rect.height;

      setCardPos((prev) => {
        if (
          Math.abs(prev.left - newLeft) < 1 &&
          Math.abs(prev.top - newTop) < 1 &&
          Math.abs(prev.width - newWidth) < 1 &&
          Math.abs(prev.height - newHeight) < 1
        ) {
          return prev;
        }
        return {
          left: newLeft,
          top: newTop,
          width: newWidth,
          height: newHeight,
        };
      });
    };

    updateCardRect();
    const timer = setTimeout(updateCardRect, 50);
    window.addEventListener('resize', updateCardRect);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateCardRect);
    };
  }, [isExpanded, position]);

  const meniscusCenterY = isExpanded ? (cardPos.height - 96) * 0.5 + 16 : 20;
  const pixelsPerMl = 56;

  const hasAnchor = Boolean(anchor && anchor.visible && anchor.x > 0);
  const vfX = anchor?.x ?? 0;
  const vfY = anchor?.y ?? 0;
  const squareSize = Math.max(
    16,
    Math.min(22, Math.min(anchor?.width ?? 20, anchor?.height ?? 20))
  );

  const cardCenterX = cardPos.left + cardPos.width / 2;
  const cardCenterY = cardPos.top + cardPos.height / 2;
  const deltaX = vfX - cardCenterX;
  const deltaY = vfY - cardCenterY;
  const useHorizontalEdge = Math.abs(deltaX) >= Math.abs(deltaY);
  const cardRight = cardPos.left + cardPos.width;
  const cardBottom = cardPos.top + cardPos.height;

  const lineStart = useHorizontalEdge
    ? { x: deltaX >= 0 ? cardRight : cardPos.left, y: cardCenterY }
    : { x: cardCenterX, y: deltaY >= 0 ? cardBottom : cardPos.top };
  const lineEnd = useHorizontalEdge
    ? { x: deltaX >= 0 ? vfX - squareSize / 2 : vfX + squareSize / 2, y: vfY }
    : { x: vfX, y: deltaY >= 0 ? vfY - squareSize / 2 : vfY + squareSize / 2 };

  const resetEyeLevel = () => {
    setViewingAngle(0.0);
  };

  const formattedAngle =
    viewingAngle > 0 ? `+${viewingAngle.toFixed(1)}°` : `${viewingAngle.toFixed(1)}°`;

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-10">
      {/* 1. Dynamic SVG Connector Lines */}
      {hasAnchor && cardPos.width > 0 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
          style={{ width: '100%', height: '100%' }}
        >
          <line
            x1={lineStart.x}
            y1={lineStart.y}
            x2={lineEnd.x}
            y2={lineEnd.y}
            stroke="#d94813"
            strokeWidth="1.75"
            strokeDasharray="4 3"
          />
        </svg>
      )}

      {/* 2. Viewfinder Target Box on the 3D Burette */}
      {hasAnchor && (
        <div
          className="absolute rounded-[3px] border-[1.5px] border-neutral-900 pointer-events-none z-20 transition-transform duration-75"
          style={{
            left: `${vfX - squareSize / 2}px`,
            top: `${vfY - squareSize / 2}px`,
            width: `${squareSize}px`,
            height: `${squareSize}px`,
          }}
        />
      )}

      {/* 3. Magnifier Zoom Viewport */}
      {isExpanded ? (
        <div
          ref={cardRef}
          className={`absolute top-4 start-4 sm:top-5 sm:start-5 w-60 h-60 sm:w-68 sm:h-68 md:w-72 md:h-72 aspect-square rounded-2xl border border-transparent bg-[#e4dfd1] ${CARD_SHADOW} overflow-hidden pointer-events-auto z-20 flex flex-col font-sans`}
        >
          {/* Header Bar */}
          <div className="h-9 bg-[#141416] ps-3 pe-2 flex items-center justify-between gap-2 shrink-0 select-none border-b border-white/[0.08]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase text-amber-400 min-w-0">
              <ZoomIn className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              <span className="truncate">Meniscus 10×</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Eye-level readout pill (optical padding: ps-2 pe-2.5) */}
              <div
                className={`inline-flex items-center gap-1.5 ps-2 pe-2.5 py-0.5 rounded-md text-[11px] font-mono font-semibold tabular-nums border border-transparent transition-colors ${
                  parallax.isAligned
                    ? 'bg-emerald-500/15 text-emerald-300 [box-shadow:0_0_0_1px_oklch(0.70_0.17_162/0.35)]'
                    : 'bg-amber-500/15 text-amber-300 [box-shadow:0_0_0_1px_oklch(0.78_0.16_75/0.38)]'
                }`}
                title={parallax.educationalTip}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    parallax.isAligned ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{formattedAngle}</span>
              </div>

              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="w-6 h-6 inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-white hover:bg-white/10 transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                title="Shrink zoom box"
                aria-label="Shrink zoom box"
              >
                <Minimize2 className="w-3.5 h-3.5" strokeWidth={2} absoluteStrokeWidth />
              </button>
            </div>
          </div>

          {/* Optical Chamber */}
          <div className="relative flex-1 w-full bg-[#e6e0d2] overflow-hidden flex items-center justify-start ps-3 sm:ps-3.5">
            {/* Vertical Burette Glass Cylinder */}
            <div className="relative w-20 sm:w-24 h-full border-x-[1.5px] border-neutral-500/70 bg-gradient-to-r from-neutral-400/20 via-white/35 to-neutral-400/20 overflow-hidden shadow-inner shrink-0">
              {/* Glass Longitudinal Specular Highlights */}
              <div className="absolute top-0 bottom-0 left-1 w-1.5 bg-gradient-to-r from-transparent via-white/75 to-transparent pointer-events-none z-20" />
              <div className="absolute top-0 bottom-0 right-1 w-1 bg-gradient-to-r from-transparent via-white/45 to-transparent pointer-events-none z-20" />

              {/* REAR Graduation Marks (Optical Parallax Plane) */}
              <div className="absolute inset-0 pointer-events-none z-0 opacity-75">
                {Array.from({ length: 41 }).map((_, i) => {
                  const tickOffsetMl = (i - 20) * 0.1;
                  const tickValue = Math.round((trueReading + tickOffsetMl) * 10) / 10;
                  if (tickValue < 0 || tickValue > 50) return null;

                  const tickY =
                    meniscusCenterY + tickOffsetMl * pixelsPerMl + parallax.rearTickShiftPx;
                  const isWholeMl = Math.abs(Math.round(tickValue) - tickValue) < 0.01;
                  const isHalfMl =
                    Math.abs(Math.round(tickValue * 2) / 2 - tickValue) < 0.01 && !isWholeMl;

                  if (Math.abs(parallax.rearTickShiftPx) < 0.5) return null;

                  return (
                    <div
                      key={`rear-${i}`}
                      className="absolute left-0 right-0 flex items-center justify-between"
                      style={{ top: `${tickY}px`, transform: 'translateY(-50%)' }}
                    >
                      <div className="flex items-center w-full">
                        <div
                          className={`w-full border-t border-dashed transition-all ${
                            isWholeMl
                              ? 'border-amber-700/80'
                              : isHalfMl
                              ? 'border-amber-700/60'
                              : 'border-amber-700/40'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Aqueous Column Below Meniscus */}
              <div
                className="absolute left-0 right-0 bottom-0 transition-all duration-75 z-10"
                style={{
                  top: `${meniscusCenterY + parallax.meniscusYShiftPx}px`,
                  backgroundColor: '#DFEFF9',
                }}
              >
                <svg
                  className="absolute -top-2.5 left-0 right-0 w-full h-3 overflow-visible"
                  viewBox="0 0 80 12"
                  preserveAspectRatio="none"
                >
                  {viewingAngle > 0.4 && (
                    <ellipse
                      cx="40"
                      cy="1"
                      rx="38"
                      ry={Math.min(3.5, viewingAngle * 0.7)}
                      fill="#cfe5f3"
                      stroke="#8bc4e2"
                      strokeWidth="0.8"
                    />
                  )}
                  {viewingAngle < -0.4 && (
                    <ellipse
                      cx="40"
                      cy="10"
                      rx="38"
                      ry={Math.min(3.5, Math.abs(viewingAngle) * 0.7)}
                      fill="#b6d8ec"
                      stroke="#8bc4e2"
                      strokeWidth="0.8"
                    />
                  )}
                  <path
                    d="M 0 0 Q 40 10 80 0 L 80 12 L 0 12 Z"
                    fill="#DFEFF9"
                    stroke="#8bc4e2"
                    strokeWidth="1.5"
                  />
                </svg>
              </div>

              {/* FRONT Precision Milliliter Graduation Rulers */}
              <div className="absolute inset-0 pointer-events-none z-10">
                {Array.from({ length: 41 }).map((_, i) => {
                  const tickOffsetMl = (i - 20) * 0.1;
                  const tickValue = Math.round((trueReading + tickOffsetMl) * 10) / 10;
                  if (tickValue < 0 || tickValue > 50) return null;

                  const tickY = meniscusCenterY + tickOffsetMl * pixelsPerMl;
                  const isWholeMl = Math.abs(Math.round(tickValue) - tickValue) < 0.01;
                  const isHalfMl =
                    Math.abs(Math.round(tickValue * 2) / 2 - tickValue) < 0.01 && !isWholeMl;

                  return (
                    <div
                      key={`front-${i}`}
                      className="absolute left-0 right-0 flex items-center justify-between"
                      style={{ top: `${tickY}px`, transform: 'translateY(-50%)' }}
                    >
                      <div className="flex items-center">
                        <div
                          className={`transition-colors ${
                            isWholeMl
                              ? 'w-4 sm:w-5 h-[2px] bg-neutral-900'
                              : isHalfMl
                              ? 'w-3 sm:w-3.5 h-[1.5px] bg-neutral-800'
                              : 'w-2 h-[1px] bg-neutral-600'
                          }`}
                        />
                        {isWholeMl && (
                          <span className="text-[10.5px] font-mono font-bold text-neutral-900 ms-1 tabular-nums select-none">
                            {Math.round(tickValue)}
                          </span>
                        )}
                      </div>

                      <div
                        className={`transition-colors ${
                          isWholeMl
                            ? 'w-2.5 h-[2px] bg-neutral-900'
                            : isHalfMl
                            ? 'w-1.5 h-[1.5px] bg-neutral-800'
                            : 'w-1 h-[1px] bg-neutral-600'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Meniscus Bottom Sightline & Reading Callout */}
            <div
              className="absolute left-0 right-0 flex items-center pointer-events-none z-30"
              style={{
                top: `${meniscusCenterY + parallax.meniscusYShiftPx}px`,
                transform: 'translateY(-50%)',
              }}
            >
              <div
                className={`flex-1 border-t-[1.5px] border-dashed transition-colors ${
                  parallax.isAligned ? 'border-[#d94813]' : 'border-amber-600'
                }`}
              />

              <div className="me-2 flex flex-col items-end">
                <div
                  className={`inline-flex items-center gap-1.5 ps-2 pe-2.5 py-1 rounded-lg bg-[#faf8f2]/95 text-[#141416] text-[12px] font-mono font-bold tracking-tight tabular-nums whitespace-nowrap border border-transparent ${CALLOUT_SHADOW}`}
                >
                  <span
                    className={`w-2.5 h-[2px] rounded-full shrink-0 ${
                      parallax.isAligned ? 'bg-[#d94813]' : 'bg-amber-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{parallax.apparentReadingMl.toFixed(2)} mL</span>
                </div>

                {!parallax.isAligned && (
                  <span className="mt-1 text-[10px] font-mono font-semibold tabular-nums text-amber-950 bg-amber-100/95 px-1.5 py-0.5 rounded-md [box-shadow:0_0_0_1px_oklch(0.75_0.16_75/0.40)] border border-transparent">
                    {parallax.apparentVolumeErrorMl > 0 ? '+' : ''}
                    {parallax.apparentVolumeErrorMl.toFixed(2)} mL err
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Parallax Eye-Level Footer */}
          <div className="bg-[#18181b] px-3 py-2 text-neutral-200 border-t border-white/[0.08] flex flex-col gap-1.5 shrink-0 select-none">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-neutral-300 min-w-0">
                <Eye
                  className="w-3.5 h-3.5 text-amber-400 shrink-0"
                  strokeWidth={2}
                  absoluteStrokeWidth
                />
                <span className="font-medium">Eye level</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    parallax.isAligned ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {formattedAngle}
                </span>
              </div>

              {!parallax.isAligned ? (
                <button
                  type="button"
                  onClick={resetEyeLevel}
                  className="inline-flex items-center gap-1 ps-2 pe-2.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-[#141416] font-semibold text-[10.5px] rounded-md transition-colors whitespace-nowrap shrink-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  title="Level your eye line to 0.0° to eliminate parallax error"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" strokeWidth={2.25} absoluteStrokeWidth />
                  <span>Level 0°</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                  <CheckCircle2 className="w-3 h-3 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                  <span>Zero parallax</span>
                </span>
              )}
            </div>

            {/* Viewing Angle Slider */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-neutral-400 tabular-nums w-5">-5°</span>
              <input
                type="range"
                min="-5.0"
                max="5.0"
                step="0.5"
                value={viewingAngle}
                onChange={(e) => setViewingAngle(parseFloat(e.target.value))}
                className="flex-1 h-1.5 bg-white/15 rounded-full appearance-none cursor-pointer accent-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                aria-label="Adjust viewing angle to observe parallax error"
              />
              <span className="text-[10px] font-mono text-neutral-400 tabular-nums w-5 text-right">
                +5°
              </span>
            </div>

            {/* Diagnostic Status Line */}
            <div className="text-[10.5px] truncate leading-tight">
              {parallax.isAligned ? (
                <span className="text-emerald-400/90">
                  Front and rear graduation lines coincide.
                </span>
              ) : (
                <span className="text-amber-300/90">
                  {parallax.viewingAngleDeg > 0
                    ? 'Looking down — rear lines drop below meniscus'
                    : 'Looking up — rear lines rise above meniscus'}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Shrunk / Compact Pill State — concentric radii: outer 12px, p-1.5 (6px) -> inner 6px */
        <div
          ref={cardRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClick={(event) => onClick(event, () => setIsExpanded(true))}
          style={positionStyle}
          className={`absolute top-4 start-4 sm:top-5 sm:start-5 rounded-xl border border-transparent bg-[#eae5d8] hover:bg-[#e3ddd0] ${COMPACT_SHADOW} pointer-events-auto z-20 flex items-center gap-2 p-1.5 ps-2.5 cursor-grab active:cursor-grabbing touch-none transition-colors font-sans`}
          title="Expand meniscus zoom box and adjust eye level"
        >
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#141416]">
            <ZoomIn
              className="w-3.5 h-3.5 text-[#d94813] shrink-0"
              strokeWidth={2}
              absoluteStrokeWidth
            />
            <span className="font-mono font-bold tabular-nums text-[#141416] bg-[#faf8f2] px-2 py-0.5 rounded-[6px] [box-shadow:0_0_0_1px_oklch(0_0_0/0.08)] border border-transparent">
              {parallax.apparentReadingMl.toFixed(2)} mL
            </span>
          </div>

          <span
            className={`px-1.5 py-0.5 rounded-[6px] text-[10.5px] font-mono font-semibold tabular-nums border border-transparent ${
              parallax.isAligned
                ? 'bg-emerald-500/15 text-emerald-900 [box-shadow:0_0_0_1px_oklch(0.60_0.16_162/0.30)]'
                : 'bg-amber-500/15 text-amber-900 [box-shadow:0_0_0_1px_oklch(0.70_0.16_75/0.35)]'
            }`}
          >
            {formattedAngle}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(true);
            }}
            className="w-6 h-6 inline-flex items-center justify-center rounded-[6px] text-neutral-700 hover:text-[#141416] hover:bg-black/[0.06] transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
            title="Expand zoom box"
            aria-label="Expand zoom box"
          >
            <Maximize2 className="w-3.5 h-3.5" strokeWidth={2} absoluteStrokeWidth />
          </button>
        </div>
      )}
    </div>
  );
};

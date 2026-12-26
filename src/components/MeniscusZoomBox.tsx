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
  AlertTriangle,
  RotateCcw,
  Compass,
} from 'lucide-react';

interface MeniscusZoomBoxProps {
  currentVolume: number; // Volume remaining in burette (0 to 50 mL)
  dispensedVolume: number; // Volume dispensed (0 to 50 mL), which matches the burette reading!
  anchor?: BuretteAnchor | null;
  onEyeLevelChange?: (angle: number, isAligned: boolean, apparentVolume: number) => void;
  dragContainerRef: React.RefObject<HTMLDivElement | null>;
}

export const MeniscusZoomBox: React.FC<MeniscusZoomBoxProps> = ({
  dispensedVolume,
  anchor,
  onEyeLevelChange,
  dragContainerRef,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [viewingAngle, setViewingAngle] = useState<number>(0.0); // degrees [-5.0, +5.0]
  const [showParallaxHelp, setShowParallaxHelp] = useState<boolean>(false);
  const [cardPos, setCardPos] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  }>({
    left: 0,
    top: 0,
    width: 256,
    height: 256,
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

  // Burette reading in analytical chemistry starts at 0.00 mL at the top and goes to 50.00 mL
  const trueReading = Math.min(50, Math.max(0, dispensedVolume));

  // Compute optical parallax kinetics
  const parallax: ParallaxCalculation = calculateParallax(trueReading, viewingAngle);

  // Stabilize onEyeLevelChange callback via ref and track last reported state
  const onEyeLevelChangeRef = useRef(onEyeLevelChange);
  onEyeLevelChangeRef.current = onEyeLevelChange;
  const lastReportedRef = useRef<{ angle: number; isAligned: boolean } | null>(null);

  // Notify parent component of eye level alignment only when angle or alignment actually changes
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
      onEyeLevelChangeRef.current(parallax.viewingAngleDeg, parallax.isAligned, parallax.apparentReadingMl);
    }
  }, [parallax.viewingAngleDeg, parallax.isAligned, parallax.apparentReadingMl]);

  // Update card position relative to its container on mount/resize/toggle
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

  // Center reference line where the meniscus bottom is aligned (centered in the viewing chamber)
  const meniscusCenterY = isExpanded ? (cardPos.height - 72) * 0.5 + 24 : 20;
  const pixelsPerMl = 56; // Scale: 1 mL = 56px in zoom view

  // Viewfinder anchor points on the 3D burette
  const hasAnchor = Boolean(anchor && anchor.visible && anchor.x > 0);
  const vfX = anchor?.x ?? 0;
  const vfY = anchor?.y ?? 0;
  const squareSize = Math.max(16, Math.min(22, Math.min(anchor?.width ?? 20, anchor?.height ?? 20)));

  // Connect the nearest card edge to the matching edge of the burette target.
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
            stroke="#ea580c"
            strokeWidth="1.8"
            strokeDasharray="4 3"
          />
        </svg>
      )}

      {/* 2. Viewfinder Target Box on the 3D Burette - Compact Square */}
      {hasAnchor && (
        <div
          className="absolute border-2 border-neutral-900 pointer-events-none z-20 transition-transform duration-75"
          style={{
            left: `${vfX - squareSize / 2}px`,
            top: `${vfY - squareSize / 2}px`,
            width: `${squareSize}px`,
            height: `${squareSize}px`,
          }}
        />
      )}

      {/* 3. Magnifier Zoom Viewport - Equal Size Square */}
      {isExpanded ? (
        <div
          ref={cardRef}
          className="absolute top-4 start-4 sm:top-5 sm:start-5 w-56 h-56 sm:w-64 sm:h-64 md:w-72 md:h-72 aspect-square rounded-xl border-[2.5px] border-neutral-900 bg-[#dfd9ca] shadow-2xl overflow-hidden pointer-events-auto z-20 flex flex-col"
          style={{
            boxShadow: '0 16px 28px -8px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.1)',
          }}
        >
          {/* Header Bar with Alignment Badge & Shrink Toggle */}
          <div className="h-6 sm:h-7 bg-[#141416] px-2 flex items-center justify-between text-[10px] font-mono text-neutral-300 shrink-0 select-none border-b border-neutral-800">
            <div className="flex items-center gap-1.5 font-bold tracking-wider text-amber-400">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>MENISCUS 10X</span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Eye Level Status Pill */}
              <div
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border transition-colors ${
                  parallax.isAligned
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/60'
                    : 'bg-amber-950/80 text-amber-300 border-amber-600/50'
                }`}
                title={parallax.educationalTip}
              >
                {parallax.isAligned ? (
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-2.5 h-2.5 text-amber-400" />
                )}
                <span>{viewingAngle > 0 ? `+${viewingAngle.toFixed(1)}°` : `${viewingAngle.toFixed(1)}°`}</span>
              </div>

              <button
                onClick={() => setIsExpanded(false)}
                className="p-1 hover:bg-neutral-800 rounded text-neutral-400 hover:text-white transition-colors"
                title="Shrink zoom box"
                aria-label="Shrink zoom box"
              >
                <Minimize2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Interior Chamber with Soft Laboratory Backing - Left-Aligned Burette */}
          <div className="relative flex-1 w-full bg-gradient-to-b from-[#e6e0d2] via-[#dfd9cb] to-[#d6cfbe] overflow-hidden flex items-center justify-start ps-2.5 sm:ps-3.5">
            {/* The Vertical Burette Glass Cylinder (Left Aligned) */}
            <div className="relative w-20 sm:w-24 h-full border-x-2 border-neutral-400/80 bg-gradient-to-r from-neutral-300/30 via-white/25 to-neutral-300/30 overflow-hidden shadow-inner shrink-0">
              {/* Glass Longitudinal Specular Highlights */}
              <div className="absolute top-0 bottom-0 left-1 w-1.5 bg-gradient-to-r from-transparent via-white/70 to-transparent pointer-events-none z-20" />
              <div className="absolute top-0 bottom-0 right-1 w-1 bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none z-20" />

              {/* REAR Graduation Marks (Optical Parallax Plane on Back Glass Wall) */}
              {/* When viewing angle != 0°, rear marks diverge vertically from front marks */}
              <div className="absolute inset-0 pointer-events-none z-0 opacity-75">
                {Array.from({ length: 41 }).map((_, i) => {
                  const tickOffsetMl = (i - 20) * 0.1;
                  const tickValue = Math.round((trueReading + tickOffsetMl) * 10) / 10;
                  if (tickValue < 0 || tickValue > 50) return null;

                  // Rear tick shifts according to parallax displacement
                  const tickY = meniscusCenterY - 12 + tickOffsetMl * pixelsPerMl + parallax.rearTickShiftPx;
                  const isWholeMl = Math.abs(Math.round(tickValue) - tickValue) < 0.01;
                  const isHalfMl =
                    Math.abs(Math.round(tickValue * 2) / 2 - tickValue) < 0.01 && !isWholeMl;

                  // Only render separate rear ticks when parallax displacement is visible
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

              {/* Clear Aqueous Water Solution below Meniscus (Lighter Water Blue #DFEFF9) */}
              <div
                className="absolute left-0 right-0 bottom-0 transition-all duration-75 z-10"
                style={{
                  top: `${meniscusCenterY - 12 + parallax.meniscusYShiftPx}px`,
                  backgroundColor: '#DFEFF9',
                }}
              >
                {/* Concave Meniscus Water Curve (Surface tension dip) */}
                <svg
                  className="absolute -top-2.5 left-0 right-0 w-full h-3 overflow-visible"
                  viewBox="0 0 80 12"
                  preserveAspectRatio="none"
                >
                  {/* Oblique elliptical surface distortion under tilt */}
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

                  const tickY = meniscusCenterY - 12 + tickOffsetMl * pixelsPerMl;
                  const isWholeMl = Math.abs(Math.round(tickValue) - tickValue) < 0.01;
                  const isHalfMl =
                    Math.abs(Math.round(tickValue * 2) / 2 - tickValue) < 0.01 && !isWholeMl;

                  return (
                    <div
                      key={`front-${i}`}
                      className="absolute left-0 right-0 flex items-center justify-between"
                      style={{ top: `${tickY}px`, transform: 'translateY(-50%)' }}
                    >
                      {/* Left Tick with whole numbers */}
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
                          <span className="text-[10px] font-mono font-bold text-neutral-900 ms-1 select-none">
                            {Math.round(tickValue)}
                          </span>
                        )}
                      </div>

                      {/* Right Tick for cylindrical symmetry */}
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
                top: `${meniscusCenterY - 12 + parallax.meniscusYShiftPx}px`,
                transform: 'translateY(-50%)',
              }}
            >
              {/* Dashed indicator line across the burette */}
              <div
                className={`flex-1 border-t-2 border-dashed transition-colors ${
                  parallax.isAligned ? 'border-[#ea580c]' : 'border-amber-600'
                }`}
              />

              {/* Callout readout label displaying apparent reading */}
              <div className="me-1 sm:me-2 flex flex-col items-end">
                <div className="text-xs font-mono font-bold tracking-tight text-neutral-900 whitespace-nowrap bg-[#dfd9cb]/95 border border-neutral-800/40 py-0.5 px-1.5 rounded shadow-sm">
                  <span className={`${parallax.isAligned ? 'text-[#ea580c]' : 'text-amber-700'} mr-1`}>
                    ---
                  </span>
                  <span>{parallax.apparentReadingMl.toFixed(2)} mL</span>
                </div>

                {/* Parallax Error Indicator Badge */}
                {!parallax.isAligned && (
                  <span className="mt-0.5 text-[9px] font-mono font-semibold text-amber-900 bg-amber-100/90 px-1 py-0.2 rounded border border-amber-300">
                    {parallax.apparentVolumeErrorMl > 0 ? '+' : ''}
                    {parallax.apparentVolumeErrorMl.toFixed(2)} mL err
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Parallax Eye-Level Adjustment Toolbar */}
          <div className="bg-[#1f2024] px-2 py-1.5 text-neutral-200 border-t border-neutral-800 flex flex-col gap-1 select-none">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <div className="flex items-center gap-1 text-neutral-300">
                <Eye className="w-3 h-3 text-amber-400" />
                <span className="font-semibold">Eye Level:</span>
                <span
                  className={
                    parallax.isAligned
                      ? 'text-emerald-400 font-bold'
                      : 'text-amber-400 font-bold'
                  }
                >
                  {viewingAngle > 0 ? `+${viewingAngle.toFixed(1)}°` : `${viewingAngle.toFixed(1)}°`}
                </span>
              </div>

              {/* Quick Reset to True Orthogonal (0.0°) */}
              {!parallax.isAligned ? (
                <button
                  onClick={resetEyeLevel}
                  className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-[9px] rounded transition-colors shadow-sm"
                  title="Level your eye line to 0.0° to eliminate parallax error"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Level eye (0°)</span>
                </button>
              ) : (
                <div className="flex items-center gap-1 text-[9px] text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  <span>Zero Parallax</span>
                </div>
              )}
            </div>

            {/* Slider to Tilt Viewing Angle (-5.0° to +5.0°) */}
            <div className="flex items-center gap-1.5 pt-0.5">
              <span className="text-[8px] font-mono text-neutral-400">-5°</span>
              <input
                type="range"
                min="-5.0"
                max="5.0"
                step="0.5"
                value={viewingAngle}
                onChange={(e) => setViewingAngle(parseFloat(e.target.value))}
                className="flex-1 h-1 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                aria-label="Adjust viewing angle to observe parallax error"
              />
              <span className="text-[8px] font-mono text-neutral-400">+5°</span>
            </div>

            {/* Educational Diagnostic Tip */}
            <div className="text-[8.5px] font-mono text-neutral-400 truncate leading-tight">
              {parallax.isAligned ? (
                <span className="text-emerald-400/90 font-medium">
                  ✓ Front and rear graduation lines coincide.
                </span>
              ) : (
                <span className="text-amber-300/90 font-medium">
                  {parallax.viewingAngleDeg > 0 ? '▼ Looking down: rear lines drop' : '▲ Looking up: rear lines rise'}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Shrunk / Compact Pill State */
        <div
          ref={cardRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClick={(event) => onClick(event, () => setIsExpanded(true))}
          style={positionStyle}
          className="absolute top-4 start-4 sm:top-5 sm:start-5 rounded-lg border-2 border-neutral-900 bg-[#dfd9ca] shadow-lg pointer-events-auto z-20 flex items-center gap-2 px-2.5 py-1.5 cursor-grab active:cursor-grabbing touch-none hover:bg-[#d6cfbe] transition-colors"
          title="Expand meniscus zoom box and adjust eye level"
        >
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-neutral-900">
            <ZoomIn className="w-3.5 h-3.5 text-amber-700" />
            <span className="text-[11px] tracking-wide text-neutral-700">ZOOM:</span>
            <span className="font-mono text-neutral-950 font-extrabold bg-[#eae5d8] px-1.5 py-0.5 rounded border border-[#cdc7b5]">
              {parallax.apparentReadingMl.toFixed(2)} mL
            </span>
          </div>

          <div
            className={`px-1 py-0.5 rounded text-[9px] font-mono font-bold border ${
              parallax.isAligned
                ? 'bg-emerald-900/15 text-emerald-800 border-emerald-600/50'
                : 'bg-amber-900/10 text-amber-800 border-amber-600/40'
            }`}
          >
            {parallax.isAligned ? '0.0°' : `${viewingAngle > 0 ? '+' : ''}${viewingAngle.toFixed(1)}°`}
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(true);
            }}
            className="p-1 hover:bg-neutral-800/10 rounded text-neutral-700 hover:text-black transition-colors"
            title="Expand zoom box"
            aria-label="Expand zoom box"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

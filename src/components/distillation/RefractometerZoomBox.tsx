import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Maximize2, Minimize2, Eye } from 'lucide-react';
import { BinaryMixtureId } from '../../types/distillation';
import { BINARY_MIXTURES } from '../../services/distillationChemistry';

interface RefractometerZoomBoxProps {
  mixtureId: BinaryMixtureId;
  instantRefractiveIndex: number;
  instantVaporMoleFrac: number;
  condensateFlowRateMlPerSec: number;
  headTempC: number;
  isUnknownMode: boolean;
  anchor?: { x: number; y: number; visible: boolean };
}

export const RefractometerZoomBox: React.FC<RefractometerZoomBoxProps> = ({
  mixtureId,
  instantRefractiveIndex,
  instantVaporMoleFrac,
  condensateFlowRateMlPerSec,
  headTempC,
  isUnknownMode,
  anchor,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const mixture = BINARY_MIXTURES[mixtureId];

  const boxWidth = isExpanded ? 248 : 210;
  const boxHeight = isExpanded ? 290 : 230;
  const boxLeft = 32;
  const boxTop = 75;

  const boxAnchorX = boxLeft + boxWidth;
  const boxAnchorY = boxTop + boxHeight * 0.45;
  const targetX = anchor ? anchor.x : boxAnchorX + 110;
  const targetY = anchor ? anchor.y : boxAnchorY + 80;
  const isLineVisible = anchor ? anchor.visible : true;
  const midX = (boxAnchorX + targetX) / 2;
  const pathD = `M ${boxAnchorX} ${boxAnchorY} L ${midX} ${boxAnchorY} L ${targetX} ${targetY}`;

  // Map refractive index 1.325 -> 1.500 onto optical shadow boundary offset
  const normN = Math.max(0, Math.min(1, (instantRefractiveIndex - 1.325) / (1.5 - 1.325)));
  const shadowOffsetY = 50 - (normN - 0.5) * 44;

  return (
    <>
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
          <circle cx={targetX} cy={targetY} r="4.5" fill="none" stroke="#b45309" strokeWidth="1.2" />
          <circle cx={targetX} cy={targetY} r="1.5" fill="#b45309" />
        </svg>
      )}

      <motion.div
        layout
        transition={{ duration: 0.18 }}
        style={{ width: boxWidth, left: boxLeft, top: boxTop }}
        className="absolute z-20 bg-[#f5f2e9] technical-border rounded-xl border-2 border-neutral-900 shadow-2xl p-3 select-none pointer-events-auto"
      >
        <div className="flex items-center justify-between border-b border-[#ded8c7] pb-1.5 mb-2">
          <div className="flex items-center gap-1.5 font-bold text-neutral-900">
            <Eye className="w-3.5 h-3.5 text-sky-700" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-900">
              ABBE REFRACTOMETER
            </span>
          </div>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-0.5 hover:bg-neutral-800/10 rounded text-neutral-700 cursor-pointer"
            title={isExpanded ? 'Compact view' : 'Expand optical reticle'}
          >
            {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
          </button>
        </div>

        {/* High-Contrast Dark Optical Chamber matching CrystalMorphologyZoomBox */}
        <div className="w-full py-2.5 rounded-lg bg-[#0c1222] border border-[#cdc7b5] shadow-inner flex items-center justify-center">
          <svg
            viewBox="0 0 100 100"
            className={`${isExpanded ? 'w-36 h-36' : 'w-28 h-28'} rounded-full border-2 border-sky-300/70 bg-[#090d16]`}
          >
            <defs>
              <clipPath id="abbe-circle-clip">
                <circle cx="50" cy="50" r="48" />
              </clipPath>
            </defs>

            <g clipPath="url(#abbe-circle-clip)">
              {/* Bright Sodium-D Illuminated Upper Half */}
              <rect x="0" y="0" width="100" height="100" fill="#fef3c7" />
              {/* Dark Total-Internal-Reflection Shadow Lower Half */}
              <rect x="0" y={shadowOffsetY} width="100" height={100 - shadowOffsetY} fill="#0f172a" />
              {/* Sharp Critical-Angle Boundary */}
              <line
                x1="0"
                y1={shadowOffsetY}
                x2="100"
                y2={shadowOffsetY}
                stroke="#ea580c"
                strokeWidth="1.8"
              />
            </g>

            {/* Crosshair & Micrometer Ring */}
            <line x1="15" y1="15" x2="85" y2="85" stroke="#38bdf8" strokeWidth="0.9" opacity={0.75} />
            <line x1="85" y1="15" x2="15" y2="85" stroke="#38bdf8" strokeWidth="0.9" opacity={0.75} />
            <circle
              cx="50"
              cy="50"
              r="22"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="0.7"
              strokeDasharray="2 2"
              opacity={0.65}
            />
          </svg>
        </div>

        {/* Tabular Optical Telemetry */}
        <div className="mt-2 pt-1.5 border-t border-[#ded8c7] space-y-1 text-[10px] font-mono">
          <div className="flex items-center justify-between">
            <span className="text-neutral-600 font-bold">INDEX nD²⁰:</span>
            <span className="font-bold text-neutral-950 tabular-nums">
              {instantRefractiveIndex.toFixed(4)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-neutral-600 font-bold">HEAD VAPOR:</span>
            <span className="font-bold text-[#ea580c] tabular-nums">{headTempC.toFixed(1)} °C</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-neutral-600 font-bold">DISTILLATE:</span>
            <span className="font-bold text-emerald-700 tabular-nums">
              {isUnknownMode
                ? 'MASKED (nD²⁰)'
                : `${(instantVaporMoleFrac * 100).toFixed(1)}% ${mixture.volatile.formula}`}
            </span>
          </div>
          {isExpanded && (
            <div className="flex items-center justify-between text-[9.5px] text-neutral-600 pt-0.5 border-t border-[#ded8c7]">
              <span>DRIP FLUX:</span>
              <span className="tabular-nums font-bold text-neutral-900">
                {condensateFlowRateMlPerSec.toFixed(2)} mL/s
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
};

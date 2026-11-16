import React, { useState } from 'react';
import {
  BinaryMixtureId,
  DistillationApparatusMode,
  DistillationHistoryPoint,
} from '../../types/distillation';
import {
  BINARY_MIXTURES,
  generateTxyCurveData,
} from '../../services/distillationChemistry';
import { TrendingUp, Maximize2, Minimize2 } from 'lucide-react';

interface DistillationCurveChartProps {
  mixtureId: BinaryMixtureId;
  apparatusMode: DistillationApparatusMode;
  history: DistillationHistoryPoint[];
  currentDistilledMl: number;
  currentPotTempC: number;
  currentHeadTempC: number;
  potVolatileMoleFrac: number;
  instantVaporMoleFrac: number;
  isBoiling: boolean;
  isDrySafeStop: boolean;
  isUnknownMode: boolean;
  unknownCode?: string;
}

export const DistillationCurveChart: React.FC<DistillationCurveChartProps> = ({
  mixtureId,
  apparatusMode,
  history,
  currentDistilledMl,
  currentPotTempC,
  currentHeadTempC,
  potVolatileMoleFrac,
  instantVaporMoleFrac,
  isBoiling,
  isDrySafeStop,
  isUnknownMode,
  unknownCode,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [chartTab, setChartTab] = useState<'tv' | 'txy'>('tv');

  const mixture = BINARY_MIXTURES[mixtureId];
  const minT = 20;
  const maxT = 120;

  const svgW = 280;
  const svgH = 150;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toY = (t: number) =>
    padT + plotH - ((Math.max(minT, Math.min(maxT, t)) - minT) / (maxT - minT)) * plotH;

  const toXv = (vol: number) => padL + (Math.max(0, Math.min(50, vol)) / 50) * plotW;

  const headPath = history
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toXv(pt.distilledMl).toFixed(1)} ${toY(pt.headTempC).toFixed(1)}`)
    .join(' ');
  const potPath = history
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toXv(pt.distilledMl).toFixed(1)} ${toY(pt.potTempC).toFixed(1)}`)
    .join(' ');

  const toXx = (x: number) => padL + Math.max(0, Math.min(1, x)) * plotW;
  const txyPts = generateTxyCurveData(mixtureId);
  const bubblePath = txyPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toXx(p.x).toFixed(1)} ${toY(p.tempC).toFixed(1)}`)
    .join(' ');
  const dewPath = txyPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toXx(p.y).toFixed(1)} ${toY(p.tempC).toFixed(1)}`)
    .join(' ');

  const stateBadge = isDrySafeStop
    ? { text: 'HEEL CUTOFF', cls: 'bg-emerald-100 text-emerald-900 border border-emerald-400' }
    : isBoiling
    ? { text: 'VLE BOILING', cls: 'bg-amber-100 text-amber-900 border border-amber-400' }
    : currentPotTempC > 26
    ? { text: 'HEATING', cls: 'bg-sky-100 text-sky-900 border border-sky-400' }
    : { text: 'AMBIENT', cls: 'bg-[#ded8c7] text-neutral-800 border border-[#cdc7b5]' };

  if (!isExpanded) {
    return (
      <div
        onClick={() => setIsExpanded(true)}
        className="bg-[#f5f2e9] technical-border rounded-xl border-2 border-neutral-900 shadow-xl px-3 py-2 flex items-center justify-between select-none pointer-events-auto cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="w-3.5 h-3.5 text-[#ea580c]" />
          <span className="text-xs font-mono font-bold text-neutral-900">
            {isUnknownMode ? `VLE CURVE · ${unknownCode || 'UNKNOWN'}` : `VLE CURVE · ${mixture.shortLabel}`}
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(true);
          }}
          className="p-1 hover:bg-neutral-800/10 rounded text-neutral-700 cursor-pointer"
          title="Expand curve"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="bg-[#f5f2e9] technical-border rounded-xl border-2 border-neutral-900 shadow-2xl p-3 select-none pointer-events-auto"
      style={{
        boxShadow: '0 16px 28px -8px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.1)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#ded8c7] pb-1.5 mb-1.5">
        <div className="flex items-center gap-1.5 font-bold text-neutral-900">
          <TrendingUp className="w-3.5 h-3.5 text-[#ea580c]" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-900">
            {isUnknownMode ? `${unknownCode || 'UNKNOWN'} CURVE` : 'VLE DISTILLATION CURVE'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <div className="flex bg-[#ded8c7] rounded p-0.5 border border-[#cdc7b5]">
            <button
              onClick={() => setChartTab('tv')}
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold cursor-pointer ${
                chartTab === 'tv' ? 'bg-[#141416] text-white' : 'text-neutral-800'
              }`}
            >
              T vs V
            </button>
            <button
              onClick={() => setChartTab('txy')}
              disabled={isUnknownMode}
              title={isUnknownMode ? 'T-x-y identity diagram locked during Unknown Exam' : 'View T-x-y Diagram'}
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                isUnknownMode
                  ? 'text-neutral-400 cursor-not-allowed'
                  : chartTab === 'txy'
                  ? 'bg-[#141416] text-white cursor-pointer'
                  : 'text-neutral-800 cursor-pointer'
              }`}
            >
              T-x-y
            </button>
          </div>

          <button
            onClick={() => setIsExpanded(false)}
            className="p-0.5 hover:bg-neutral-800/10 rounded text-neutral-600 hover:text-black cursor-pointer"
            title="Minimize curve"
          >
            <Minimize2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible select-none">
        {[20, 40, 60, 80, 100, 120].map((t) => (
          <g key={`yt-${t}`}>
            <line
              x1={padL}
              y1={toY(t)}
              x2={padL + plotW}
              y2={toY(t)}
              stroke="#dcd6c6"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <text x={padL - 4} y={toY(t) + 3} textAnchor="end" className="text-[8px] font-mono fill-neutral-700">
              {t}°
            </text>
          </g>
        ))}

        {chartTab === 'tv' || isUnknownMode ? (
          <>
            {[0, 10, 20, 30, 40, 50].map((v) => (
              <g key={`xv-${v}`}>
                <line
                  x1={toXv(v)}
                  y1={padT}
                  x2={toXv(v)}
                  y2={padT + plotH}
                  stroke="#dcd6c6"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <text
                  x={toXv(v)}
                  y={padT + plotH + 11}
                  textAnchor="middle"
                  className="text-[8px] font-mono fill-neutral-700"
                >
                  {v}
                </text>
              </g>
            ))}

            {!isUnknownMode && (
              <>
                <line
                  x1={padL}
                  y1={toY(mixture.volatile.bpC)}
                  x2={padL + plotW}
                  y2={toY(mixture.volatile.bpC)}
                  stroke="#059669"
                  strokeWidth="1.0"
                  strokeDasharray="3 3"
                  opacity={0.75}
                />
                <line
                  x1={padL}
                  y1={toY(mixture.lessVolatile.bpC)}
                  x2={padL + plotW}
                  y2={toY(mixture.lessVolatile.bpC)}
                  stroke="#0284c7"
                  strokeWidth="1.0"
                  strokeDasharray="3 3"
                  opacity={0.75}
                />
              </>
            )}

            {history.length > 1 && (
              <path
                d={potPath}
                fill="none"
                stroke="#0284c7"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
            )}

            {history.length > 1 && (
              <path d={headPath} fill="none" stroke="#ea580c" strokeWidth="2.4" strokeLinecap="round" />
            )}

            <circle
              cx={toXv(currentDistilledMl)}
              cy={toY(currentPotTempC)}
              r="3.2"
              fill="#0284c7"
              stroke="#ffffff"
              strokeWidth="1.1"
            />
            <circle
              cx={toXv(currentDistilledMl)}
              cy={toY(currentHeadTempC)}
              r="4.2"
              fill="#ea580c"
              stroke="#ffffff"
              strokeWidth="1.5"
            />

            <text
              x={padL + plotW / 2}
              y={svgH - 1}
              textAnchor="middle"
              className="text-[7.5px] font-mono fill-neutral-600 uppercase font-bold"
            >
              Distillate Volume (mL)
            </text>
          </>
        ) : (
          <>
            {[0, 0.25, 0.5, 0.75, 1.0].map((x) => (
              <g key={`xx-${x}`}>
                <line
                  x1={toXx(x)}
                  y1={padT}
                  x2={toXx(x)}
                  y2={padT + plotH}
                  stroke="#dcd6c6"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <text
                  x={toXx(x)}
                  y={padT + plotH + 11}
                  textAnchor="middle"
                  className="text-[8px] font-mono fill-neutral-700"
                >
                  {x.toFixed(2)}
                </text>
              </g>
            ))}

            <path d={bubblePath} fill="none" stroke="#0284c7" strokeWidth="2.2" />
            <path d={dewPath} fill="none" stroke="#ea580c" strokeWidth="2.2" strokeDasharray="3 2" />

            <line
              x1={toXx(potVolatileMoleFrac)}
              y1={toY(currentPotTempC)}
              x2={toXx(instantVaporMoleFrac)}
              y2={toY(currentHeadTempC)}
              stroke="#059669"
              strokeWidth="1.8"
              strokeDasharray="2 1.5"
            />
            <circle
              cx={toXx(potVolatileMoleFrac)}
              cy={toY(currentPotTempC)}
              r="3.8"
              fill="#0284c7"
              stroke="#ffffff"
              strokeWidth="1.2"
            />
            <circle
              cx={toXx(instantVaporMoleFrac)}
              cy={toY(currentHeadTempC)}
              r="4.0"
              fill="#ea580c"
              stroke="#ffffff"
              strokeWidth="1.2"
            />

            <text
              x={padL + plotW / 2}
              y={svgH - 1}
              textAnchor="middle"
              className="text-[7.5px] font-mono fill-neutral-600 uppercase font-bold"
            >
              Mole Fraction {mixture.volatile.formula} (x / y)
            </text>
          </>
        )}

        <text
          x={10}
          y={padT + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 10 ${padT + plotH / 2})`}
          className="text-[7.5px] font-mono fill-neutral-600 uppercase font-bold"
        >
          Temp (°C)
        </text>
      </svg>

      {/* Bottom Status Strip matching SolubilityCurveChart */}
      <div className="mt-2 pt-1.5 border-t border-[#ded8c7] flex items-center justify-between text-[10px] font-mono">
        <div className="flex items-center gap-1.5">
          <span className="text-neutral-600 font-bold uppercase text-[9px]">STATE:</span>
          <span className={`font-extrabold px-1.5 py-0.2 rounded text-[9px] ${stateBadge.cls}`}>
            {stateBadge.text}
          </span>
        </div>
        <div className="text-[9px] text-neutral-700 font-bold tabular-nums">
          {apparatusMode === 'fractional' ? 'N=5 VIGREUX' : 'N=1 SIMPLE'}
        </div>
      </div>
    </div>
  );
};

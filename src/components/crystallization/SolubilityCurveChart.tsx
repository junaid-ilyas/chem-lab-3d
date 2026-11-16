import React from 'react';
import { CrystallizationSolute } from '../../types/crystallization';
import { SOLUTE_PROFILES } from '../../services/crystallizationChemistry';
import { TrendingUp, Maximize2, Minimize2 } from 'lucide-react';

interface SolubilityCurveChartProps {
  solute: CrystallizationSolute;
  currentTempC: number;
  currentConcentrationGPer100Ml: number;
  collapsible?: boolean;
}

export const SolubilityCurveChart: React.FC<SolubilityCurveChartProps> = ({
  solute,
  currentTempC,
  currentConcentrationGPer100Ml,
  collapsible = true,
}) => {
  const [isExpanded, setIsExpanded] = React.useState(true);
  const profile = SOLUTE_PROFILES[solute];

  // Chart coordinate dimensions
  const svgWidth = 280;
  const svgHeight = 150;
  const padLeft = 40;
  const padBottom = 24;
  const padRight = 14;
  const padTop = 14;

  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;

  // Maximum scales
  const maxTemp = 100;
  const maxS = Math.max(120, Math.ceil(profile.solubilityCurve(100) * 1.15));

  const toX = (t: number) => padLeft + (t / maxTemp) * chartW;
  const toY = (s: number) => padTop + chartH - (s / maxS) * chartH;

  // Build SVG path for solubility curve
  const curvePoints: string[] = [];
  for (let t = 0; t <= maxTemp; t += 2) {
    const s = profile.solubilityCurve(t);
    const x = toX(t);
    const y = toY(s);
    curvePoints.push(`${t === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const curvePathD = curvePoints.join(' ');

  // Supersaturated Zone (Area above curve)
  const supersatAreaD = `${curvePathD} L ${toX(maxTemp).toFixed(1)} ${toY(maxS).toFixed(1)} L ${toX(0).toFixed(1)} ${toY(maxS).toFixed(1)} Z`;

  // Saturation value at current temperature
  const satAtCurrentTemp = profile.solubilityCurve(currentTempC);
  const isSupersaturated = currentConcentrationGPer100Ml > satAtCurrentTemp + 0.5;
  const isUnsaturated = currentConcentrationGPer100Ml < satAtCurrentTemp - 0.5;

  // GUARANTEED: Pointer is strictly locked on the curve y = S(T)
  const curvePointerX = Math.max(padLeft, Math.min(padLeft + chartW, toX(currentTempC)));
  const curvePointerY = Math.max(padTop, Math.min(padTop + chartH, toY(satAtCurrentTemp)));

  // Operating concentration coordinate (if supersaturated)
  const concY = Math.max(padTop, Math.min(padTop + chartH, toY(currentConcentrationGPer100Ml)));

  if (!isExpanded) {
    return (
      <div
        className="bg-[#f5f2e9] technical-border rounded-xl border-2 border-neutral-900 shadow-xl px-3 py-2 flex items-center justify-between select-none pointer-events-auto cursor-pointer"
        onClick={() => setIsExpanded(true)}
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="w-3.5 h-3.5 text-sky-700" />
          <span className="text-xs font-mono font-bold text-neutral-900">
            PHASE DIAGRAM · {profile.formula}
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(true);
          }}
          className="p-1 hover:bg-neutral-800/10 rounded text-neutral-700 transition-colors"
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
          <TrendingUp className="w-3 h-3 text-sky-700" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-900">
            SOLUBILITY PHASE DIAGRAM
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-mono text-neutral-800 font-bold bg-[#eae5d8] px-1.5 py-0.5 rounded border border-[#cdc7b5]">
            {profile.formula}
          </span>

          {collapsible && (
            <button
              onClick={() => setIsExpanded(false)}
              className="p-0.5 hover:bg-neutral-800/10 rounded text-neutral-600 hover:text-black transition-colors cursor-pointer"
              title="Minimize curve"
            >
              <Minimize2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto overflow-visible select-none">
          {/* Subtle Supersaturated Shading */}
          <path d={supersatAreaD} fill="#fef3c7" opacity={0.65} />

          {/* Grid Lines */}
          {[0, 25, 50, 75, 100].map((t) => (
            <g key={`gx-${t}`}>
              <line
                x1={toX(t)}
                y1={padTop}
                x2={toX(t)}
                y2={padTop + chartH}
                stroke="#e2ded4"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <text
                x={toX(t)}
                y={padTop + chartH + 11}
                textAnchor="middle"
                className="text-[8px] font-mono fill-neutral-600"
              >
                {t}°
              </text>
            </g>
          ))}

          {[0, Math.round(maxS * 0.33), Math.round(maxS * 0.66), maxS].map((s, i) => (
            <g key={`gy-${i}`}>
              <line
                x1={padLeft}
                y1={toY(s)}
                x2={padLeft + chartW}
                y2={toY(s)}
                stroke="#e2ded4"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <text
                x={padLeft - 4}
                y={toY(s) + 3}
                textAnchor="end"
                className="text-[8px] font-mono fill-neutral-600"
              >
                {s}
              </text>
            </g>
          ))}

          {/* Equilibrium Saturation Boundary Curve S(T) */}
          <path
            d={curvePathD}
            fill="none"
            stroke="#0284c7"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Axis Labels */}
          <text
            x={padLeft + chartW / 2}
            y={svgHeight - 1}
            textAnchor="middle"
            className="text-[7.5px] font-mono fill-neutral-500 uppercase tracking-wider font-semibold"
          >
            Temperature (°C)
          </text>
          <text
            x={10}
            y={padTop + chartH / 2}
            textAnchor="middle"
            transform={`rotate(-90 10 ${padTop + chartH / 2})`}
            className="text-[7.5px] font-mono fill-neutral-500 uppercase tracking-wider font-semibold"
          >
            g/100mL H₂O
          </text>

          {/* Projected Tracking Guidelines locked to Curve Point (curvePointerX, curvePointerY) */}
          <line
            x1={curvePointerX}
            y1={curvePointerY}
            x2={curvePointerX}
            y2={padTop + chartH}
            stroke="#b45309"
            strokeWidth="1.2"
            strokeDasharray="2 2"
            opacity={0.85}
          />
          <line
            x1={padLeft}
            y1={curvePointerY}
            x2={curvePointerX}
            y2={curvePointerY}
            stroke="#b45309"
            strokeWidth="1.2"
            strokeDasharray="2 2"
            opacity={0.85}
          />

          {/* If supersaturated or unsaturated: Tie-line from curve S(T) to actual liquid concentration */}
          {(isSupersaturated || isUnsaturated) && (
            <g>
              <line
                x1={curvePointerX}
                y1={concY}
                x2={curvePointerX}
                y2={curvePointerY}
                stroke={isSupersaturated ? '#d97706' : '#059669'}
                strokeWidth="1.6"
                strokeDasharray="2 1.5"
              />
              <circle
                cx={curvePointerX}
                cy={concY}
                r="3"
                fill={isSupersaturated ? '#d97706' : '#059669'}
                stroke="#ffffff"
                strokeWidth="1"
              />
            </g>
          )}

          {/* Primary Graph Pointer locked strictly to the Curve y = S(T) */}
          <circle
            cx={curvePointerX}
            cy={curvePointerY}
            r="6.5"
            fill="#0284c7"
            fillOpacity={0.25}
          />
          <circle
            cx={curvePointerX}
            cy={curvePointerY}
            r="4.2"
            fill="#0284c7"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={curvePointerX}
            cy={curvePointerY}
            r="1.5"
            fill="#ffffff"
          />
        </svg>

        {/* Dynamic State Bar at Chart Bottom */}
        <div className="mt-2 pt-1.5 border-t border-[#ded8c7] flex items-center justify-between text-[10px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-500 font-bold uppercase text-[9px]">STATE:</span>
            <span
              className={`font-extrabold px-1.5 py-0.2 rounded text-[9px] ${
                isSupersaturated
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : isUnsaturated
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-sky-100 text-sky-900 border border-sky-300'
              }`}
            >
              {isSupersaturated
                ? 'SUPERSATURATED'
                : isUnsaturated
                ? 'UNSATURATED'
                : 'SATURATED / EQUILIBRIUM'}
            </span>
          </div>

          <div className="text-[9px] text-neutral-600 font-semibold">
            Sat: <span className="text-neutral-900 font-bold">{satAtCurrentTemp.toFixed(1)}</span> g/100mL
          </div>
        </div>
      </div>
    </div>
  );
};

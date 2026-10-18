import React, { useMemo, useState } from 'react';
import { calculateTitrationPh, INDICATOR_PROFILES } from '../services/chemistryKinetics';
import { AcidType, IndicatorType } from '../types/lab';
import { Activity, Maximize2, Minimize2, TrendingUp } from 'lucide-react';

interface TitrationChartProps {
  currentDispensedVolume: number;
  currentPh: number;
  equivalenceVolume?: number;
  acidType?: AcidType;
  indicatorType?: IndicatorType;
  className?: string;
  collapsible?: boolean;
  isUnknownMode?: boolean;
  unknownSampleName?: string;
}

export const TitrationChart: React.FC<TitrationChartProps> = ({
  currentDispensedVolume,
  currentPh,
  equivalenceVolume = 25.0,
  acidType = 'hydrochloric_acid',
  indicatorType = 'phenolphthalein',
  className = '',
  collapsible = true,
  isUnknownMode = false,
  unknownSampleName,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [chartMode, setChartMode] = useState<'standard' | 'derivative'>('standard');

  // Chart dimensions & margins
  const width = 290;
  const height = 150;
  const padding = { top: 15, right: 15, bottom: 25, left: 32 };

  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  // Max bounds
  const maxVolume = 50.0;
  const maxPh = 14.0;
  const maxDerivative = 45.0; // pH/mL scale for derivative peak

  // Helper coordinate mappers
  const getX = (vol: number) => padding.left + (vol / maxVolume) * plotWidth;
  const getY = (ph: number) => padding.top + plotHeight - (ph / maxPh) * plotHeight;
  const getYDerivative = (d: number) =>
    padding.top + plotHeight - (Math.min(maxDerivative, Math.max(0, d)) / maxDerivative) * plotHeight;

  // Generate reference theoretical curve path
  const theoreticalPath = useMemo(() => {
    const steps = 100;
    let path = '';
    for (let i = 0; i <= steps; i++) {
      const v = (i / steps) * maxVolume;
      const ph = calculateTitrationPh(v, equivalenceVolume, 0.100, 0.100, acidType);
      const x = getX(v);
      const y = getY(ph);
      if (i === 0) path += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      else path += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return path;
  }, [acidType, equivalenceVolume]);

  // Generate reference theoretical derivative curve path
  const theoreticalDerivativePath = useMemo(() => {
    const steps = 100;
    let path = '';
    for (let i = 0; i <= steps; i++) {
      const v = (i / steps) * maxVolume;
      const v1 = Math.max(0, v - 0.08);
      const v2 = Math.min(maxVolume, v + 0.08);
      const ph1 = calculateTitrationPh(v1, equivalenceVolume, 0.100, 0.100, acidType);
      const ph2 = calculateTitrationPh(v2, equivalenceVolume, 0.100, 0.100, acidType);
      const deriv = v2 - v1 > 0.001 ? (ph2 - ph1) / (v2 - v1) : 0;
      const x = getX(v);
      const y = getYDerivative(deriv);
      if (i === 0) path += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      else path += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return path;
  }, [acidType, equivalenceVolume]);

  // Generate student history path up to current dispensed volume
  const studentPath = useMemo(() => {
    const clampedVol = Math.min(maxVolume, currentDispensedVolume);
    if (clampedVol <= 0.05) return '';
    const steps = Math.max(10, Math.floor(clampedVol * 4));
    let path = '';
    for (let i = 0; i <= steps; i++) {
      const v = (i / steps) * clampedVol;
      const ph = calculateTitrationPh(v, equivalenceVolume, 0.100, 0.100, acidType);
      const x = getX(v);
      const y = getY(ph);
      if (i === 0) path += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      else path += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return path;
  }, [currentDispensedVolume, acidType, equivalenceVolume]);

  // Generate student derivative history
  const studentDerivativePath = useMemo(() => {
    const clampedVol = Math.min(maxVolume, currentDispensedVolume);
    if (clampedVol <= 0.15) return '';
    const steps = Math.max(10, Math.floor(clampedVol * 4));
    let path = '';
    for (let i = 0; i <= steps; i++) {
      const v = (i / steps) * clampedVol;
      const v1 = Math.max(0, v - 0.08);
      const v2 = Math.min(clampedVol, v + 0.08);
      const ph1 = calculateTitrationPh(v1, equivalenceVolume, 0.100, 0.100, acidType);
      const ph2 = calculateTitrationPh(v2, equivalenceVolume, 0.100, 0.100, acidType);
      const deriv = v2 - v1 > 0.001 ? (ph2 - ph1) / (v2 - v1) : 0;
      const x = getX(v);
      const y = getYDerivative(deriv);
      if (i === 0) path += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      else path += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return path;
  }, [currentDispensedVolume, acidType, equivalenceVolume]);

  // Instantaneous numerical derivative at current position
  const instDerivative = useMemo(() => {
    const v = currentDispensedVolume;
    const v1 = Math.max(0, v - 0.06);
    const v2 = Math.min(maxVolume, v + 0.06);
    const ph1 = calculateTitrationPh(v1, equivalenceVolume, 0.100, 0.100, acidType);
    const ph2 = calculateTitrationPh(v2, equivalenceVolume, 0.100, 0.100, acidType);
    return v2 - v1 > 0.001 ? (ph2 - ph1) / (v2 - v1) : 0;
  }, [currentDispensedVolume, equivalenceVolume, acidType]);

  const currentX = getX(Math.min(maxVolume, currentDispensedVolume));
  const currentY = chartMode === 'standard' ? getY(currentPh) : getYDerivative(instDerivative);
  const eqX = getX(equivalenceVolume);
  const halfEqX = getX(equivalenceVolume / 2);
  const isWeak = acidType === 'acetic_acid';

  const indicatorProfile = INDICATOR_PROFILES[indicatorType] || INDICATOR_PROFILES.phenolphthalein;
  const indTopY = getY(Math.min(maxPh, indicatorProfile.phRange[1]));
  const indBottomY = getY(Math.max(0, indicatorProfile.phRange[0]));
  const indBandHeight = Math.max(3, indBottomY - indTopY);

  if (!isExpanded && collapsible) {
    return (
      <div
        onClick={() => setIsExpanded(true)}
        className={`rounded-lg border-2 border-neutral-900 bg-[#f5f2e9] shadow-lg pointer-events-auto z-20 flex items-center gap-2 px-2.5 py-1.5 cursor-pointer hover:bg-[#eae5d8] transition-all hover:scale-105 select-none ${className}`}
        title="Click to expand Titration Curve"
      >
        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-neutral-900">
          <Activity className="w-3.5 h-3.5 text-orange-600 animate-pulse" />
          <span className="text-[11px] tracking-wide text-neutral-700">
            {chartMode === 'standard' ? 'CURVE' : 'dpH/dV'}:
          </span>
          <span className="font-mono text-neutral-950 font-extrabold bg-[#eae5d8] px-1.5 py-0.5 rounded border border-[#cdc7b5]">
            {chartMode === 'standard' ? `pH ${currentPh.toFixed(2)}` : `${instDerivative.toFixed(1)}/mL`}
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(true);
          }}
          className="p-1 hover:bg-neutral-800/10 rounded text-neutral-700 hover:text-black transition-colors"
          title="Expand curve"
          aria-label="Expand curve"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`bg-[#f5f2e9] technical-border rounded-xl border-2 border-neutral-900 shadow-2xl p-3 select-none pointer-events-auto ${className}`}
      style={{
        boxShadow: '0 16px 28px -8px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.1)',
      }}
    >
      {/* Header with Title and Mode Switcher [pH vs V] ↔ [dpH/dV] */}
      <div className="flex items-center justify-between mb-2 text-[10px] font-mono uppercase tracking-wider text-neutral-600 border-b border-[#ded8c7] pb-1.5">
        <div className="flex items-center gap-1.5 font-bold text-neutral-900">
          <Activity className="w-3 h-3 text-orange-600" />
          {isUnknownMode ? (
            <span className="text-amber-900 font-extrabold flex items-center gap-1.5">
              <span>{unknownSampleName || 'UNKNOWN'}</span>
              <span className="text-[8px] tracking-normal font-sans bg-amber-300 text-amber-950 px-1 py-0.2 rounded font-bold">
                PRACTICAL
              </span>
            </span>
          ) : (
            <span>{isWeak ? 'CH₃COOH' : 'HCl'}</span>
          )}
        </div>

        {/* View Mode Toggle: [pH] vs [dpH/dV] */}
        <div className="flex items-center gap-1">
          <div className="flex items-center bg-[#ded8c7] p-0.5 rounded border border-[#cdc7b5] text-[9px] font-mono">
            <button
              onClick={() => setChartMode('standard')}
              className={`px-1.5 py-0.5 rounded transition-colors font-bold ${
                chartMode === 'standard' ? 'bg-neutral-900 text-white shadow-xs' : 'text-neutral-700 hover:text-black'
              }`}
              title="Standard pH vs Volume Sigmoidal Curve"
            >
              pH
            </button>
            <button
              onClick={() => setChartMode('derivative')}
              className={`px-1.5 py-0.5 rounded transition-colors font-bold flex items-center gap-0.5 ${
                chartMode === 'derivative'
                  ? 'bg-cyan-800 text-white shadow-xs'
                  : 'text-cyan-900 hover:text-black'
              }`}
              title="First Derivative dpH/dV Potentiometric Inflection Peak"
            >
              <TrendingUp className="w-2.5 h-2.5" />
              <span>dpH/dV</span>
            </button>
          </div>

          <span className="text-neutral-900 font-bold bg-[#eae5d8] px-1.5 py-0.5 rounded border border-[#cdc7b5]">
            {chartMode === 'standard' ? `pH ${currentPh.toFixed(2)}` : `${instDerivative.toFixed(1)}/mL`}
          </span>

          {collapsible && (
            <button
              onClick={() => setIsExpanded(false)}
              className="p-0.5 hover:bg-neutral-800/10 rounded text-neutral-600 hover:text-black transition-colors"
              title="Minimize curve"
              aria-label="Minimize curve"
            >
              <Minimize2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        aria-label="Titration Curve Graph"
      >
        {/* Background Grid Lines */}
        {chartMode === 'standard' ? (
          // Horizontal pH lines: 0, 5, 10
          [0, 5, 10].map((phVal) => {
            const y = getY(phVal);
            return (
              <g key={`h-${phVal}`}>
                <line x1={padding.left} y1={y} x2={padding.left + plotWidth} y2={y} stroke="#e2ded4" strokeWidth="1" />
                <text x={padding.left - 6} y={y + 3.5} textAnchor="end" className="text-[10px] font-mono fill-neutral-700">
                  {phVal}
                </text>
              </g>
            );
          })
        ) : (
          // Horizontal derivative lines: 0, 15, 30, 45 (pH/mL)
          [0, 15, 30, 45].map((dVal) => {
            const y = getYDerivative(dVal);
            return (
              <g key={`hd-${dVal}`}>
                <line x1={padding.left} y1={y} x2={padding.left + plotWidth} y2={y} stroke="#d5e8eb" strokeWidth="1" />
                <text x={padding.left - 6} y={y + 3.5} textAnchor="end" className="text-[9px] font-mono fill-cyan-900">
                  {dVal}
                </text>
              </g>
            );
          })
        )}

        {/* Vertical Volume lines: 0, 10, 20, 30, 40, 50 */}
        {[0, 10, 20, 30, 40, 50].map((volVal) => {
          const x = getX(volVal);
          return (
            <line
              key={`v-${volVal}`}
              x1={x}
              y1={padding.top}
              x2={x}
              y2={padding.top + plotHeight}
              stroke="#e8e4da"
              strokeWidth="1"
            />
          );
        })}

        {/* Standard Mode: Active Indicator Transition Band */}
        {chartMode === 'standard' && (
          <g className="indicator-transition-band">
            <rect
              x={padding.left}
              y={indTopY}
              width={plotWidth}
              height={indBandHeight}
              fill={indicatorProfile.endpointColorHex}
              opacity={0.18}
            />
            <line
              x1={padding.left}
              y1={indTopY}
              x2={padding.left + plotWidth}
              y2={indTopY}
              stroke={indicatorProfile.baseColorHex}
              strokeWidth="0.8"
              strokeDasharray="2,2"
              opacity={0.55}
            />
            <line
              x1={padding.left}
              y1={indBottomY}
              x2={padding.left + plotWidth}
              y2={indBottomY}
              stroke={indicatorProfile.acidColorHex === '#DFEFF9' ? '#f472b6' : indicatorProfile.acidColorHex}
              strokeWidth="0.8"
              strokeDasharray="2,2"
              opacity={0.55}
            />
            <text
              x={padding.left + plotWidth - 3}
              y={Math.max(padding.top + 8, Math.min(padding.top + plotHeight - 3, indTopY + 8))}
              textAnchor="end"
              className="text-[7.5px] font-mono fill-neutral-700 font-semibold select-none"
            >
              {indicatorProfile.name} ({indicatorProfile.phRange[0]}-{indicatorProfile.phRange[1]})
            </text>
          </g>
        )}

        {/* Half-Equivalence Line for Weak Acid (Hidden in Unknown Mode) */}
        {chartMode === 'standard' && isWeak && !isUnknownMode && (
          <>
            <line
              x1={halfEqX}
              y1={padding.top}
              x2={halfEqX}
              y2={padding.top + plotHeight}
              stroke="#8b5cf6"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <text x={halfEqX + 3} y={padding.top + 12} className="text-[8px] font-mono fill-purple-700 font-bold">
              ½Veq (pKa 4.76)
            </text>
          </>
        )}

        {/* Vertical Dashed Equivalence Point Marker (Hidden in Unknown Mode) */}
        {!isUnknownMode && (
          <>
            <line
              x1={eqX}
              y1={padding.top}
              x2={eqX}
              y2={padding.top + plotHeight}
              stroke={chartMode === 'standard' ? '#ea580c' : '#0891b2'}
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <text
              x={eqX + 4}
              y={padding.top + plotHeight - 12}
              className={`text-[9px] font-mono font-bold ${
                chartMode === 'standard' ? 'fill-orange-700' : 'fill-cyan-800'
              }`}
            >
              {chartMode === 'standard'
                ? `Veq ${equivalenceVolume.toFixed(1)}mL`
                : `dpH/dV Peak: ${equivalenceVolume.toFixed(1)}mL`}
            </text>
          </>
        )}

        {/* Reference Curve (Dotted guideline, hidden in Unknown Mode) */}
        {!isUnknownMode ? (
          <path
            d={chartMode === 'standard' ? theoreticalPath : theoreticalDerivativePath}
            fill="none"
            stroke={chartMode === 'standard' ? '#c9c3b2' : '#a5f3fc'}
            strokeWidth="1.6"
            strokeDasharray="2 2"
          />
        ) : (
          <g>
            <text
              x={padding.left + plotWidth / 2}
              y={padding.top + 16}
              textAnchor="middle"
              className="text-[8px] font-mono fill-amber-700/80 font-bold select-none"
            >
              🔒 THEORETICAL CURVE HIDDEN FOR PRACTICAL
            </text>
          </g>
        )}

        {/* Student Active Real-time Curve */}
        {chartMode === 'standard'
          ? studentPath && (
              <path d={studentPath} fill="none" stroke="#171717" strokeWidth="2.2" strokeLinecap="round" />
            )
          : studentDerivativePath && (
              <path d={studentDerivativePath} fill="none" stroke="#0891b2" strokeWidth="2.4" strokeLinecap="round" />
            )}

        {/* Current Operating Point Marker */}
        <circle
          cx={currentX}
          cy={currentY}
          r="4.5"
          fill={chartMode === 'standard' ? '#ea580c' : '#06b6d4'}
          stroke="#ffffff"
          strokeWidth="1.5"
          className="shadow-sm transition-all duration-75"
        />

        {/* Axis Labels */}
        <text
          x={padding.left + plotWidth / 2}
          y={height - 2}
          textAnchor="middle"
          className="text-[10px] font-mono fill-neutral-600 font-medium"
        >
          Volume mL
        </text>
        <text
          x={8}
          y={padding.top + plotHeight / 2}
          textAnchor="middle"
          transform={`rotate(-90 8 ${padding.top + plotHeight / 2})`}
          className={`text-[9px] font-mono font-bold ${
            chartMode === 'standard' ? 'fill-neutral-600' : 'fill-cyan-800'
          }`}
        >
          {chartMode === 'standard' ? 'pH' : 'dpH/dV (pH/mL)'}
        </text>
      </svg>
    </div>
  );
};

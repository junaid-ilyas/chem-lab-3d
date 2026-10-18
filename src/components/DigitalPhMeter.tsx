import React, { useEffect, useState } from 'react';
import { Activity, Download, CheckCircle2, Thermometer, ShieldCheck } from 'lucide-react';

interface DigitalPhMeterProps {
  currentPh: number;
  dispensedVolume: number;
  flowMode: string;
  isStirring: boolean;
  onExportCsv?: () => void;
  className?: string;
}

export const DigitalPhMeter: React.FC<DigitalPhMeterProps> = ({
  currentPh,
  dispensedVolume,
  flowMode,
  isStirring,
  onExportCsv,
  className = '',
}) => {
  // Electrochemical sensor stabilization lag simulation (smooth exponential response)
  const [smoothedPh, setSmoothedPh] = useState<number>(currentPh);
  const [isStabilizing, setIsStabilizing] = useState<boolean>(false);

  useEffect(() => {
    setIsStabilizing(true);
    const interval = setInterval(() => {
      setSmoothedPh((prev) => {
        const diff = currentPh - prev;
        if (Math.abs(diff) < 0.005) {
          setIsStabilizing(false);
          return currentPh;
        }
        return Number((prev + diff * 0.35).toFixed(3));
      });
    }, 40);

    return () => clearInterval(interval);
  }, [currentPh]);

  return (
    <div
      className={`bg-[#141416] border-[2px] border-neutral-800 rounded-xl p-3 text-neutral-100 shadow-2xl flex flex-col justify-between select-none ${className}`}
      style={{
        boxShadow: '0 20px 30px -10px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      {/* Instrument Brand & Sensor Diagnostics Header */}
      <div className="flex items-center justify-between border-b border-neutral-800 pb-2 text-[10px] font-mono tracking-wider">
        <div className="flex items-center gap-1.5 text-amber-400 font-bold uppercase">
          <Activity className="w-3.5 h-3.5 text-amber-400" />
          <span>POTENTIOMETRIC pH-METER // MOD-720</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Temperature Sensor Tag */}
          <div className="flex items-center gap-1 text-neutral-400 bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-800">
            <Thermometer className="w-3 h-3 text-sky-400" />
            <span>25.0°C ATC</span>
          </div>

          {/* Sensor Immersion Status */}
          <div className="flex items-center gap-1 text-emerald-400 font-semibold bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-600/40">
            <CheckCircle2 className="w-2.5 h-2.5" />
            <span>ELECTRODE IN SITU</span>
          </div>
        </div>
      </div>

      {/* Main Digital LCD Display */}
      <div className="my-2.5 p-3 rounded-lg bg-[#0a0a0c] border border-neutral-800 flex items-center justify-between shadow-inner">
        <div>
          <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest flex items-center gap-1.5">
            <span>HYDROGEN ION ACTIVITY</span>
            {isStabilizing && (
              <span className="text-[9px] text-amber-400 font-bold animate-pulse">
                [STABILIZING...]
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-mono text-3xl sm:text-4xl font-extrabold text-white tracking-wider tabular-nums">
              {smoothedPh.toFixed(2)}
            </span>
            <span className="font-mono text-xs font-semibold text-neutral-400">pH</span>
          </div>
        </div>

        {/* Electrochemical Sensor Specifications */}
        <div className="text-right font-mono text-[10px] text-neutral-400 space-y-0.5">
          <div>
            Junction: <span className="text-neutral-200">Ceramic Porous</span>
          </div>
          <div>
            Ref: <span className="text-neutral-200">Ag/AgCl 3M KCl</span>
          </div>
          <div>
            Resolution: <span className="text-emerald-400 font-bold">±0.01 pH</span>
          </div>
        </div>
      </div>

      {/* Footer Controls & CSV Export */}
      <div className="flex items-center justify-between pt-1 border-t border-neutral-850 text-xs font-mono">
        <div className="flex items-center gap-2 text-[10px] text-neutral-400">
          <span>
            Titre: <strong className="text-orange-400 font-mono">{dispensedVolume.toFixed(2)} mL</strong>
          </span>
          <span>·</span>
          <span>
            Stirrer: <strong className={isStirring ? 'text-emerald-400' : 'text-neutral-500'}>{isStirring ? '350 RPM' : 'OFF'}</strong>
          </span>
        </div>

        {onExportCsv && (
          <button
            onClick={onExportCsv}
            className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white rounded border border-neutral-700 text-[10px] font-bold flex items-center gap-1.5 transition-colors shadow-xs"
            title="Download complete experimental run as formatted CSV"
          >
            <Download className="w-3 h-3 text-amber-400" />
            <span>Export CSV</span>
          </button>
        )}
      </div>
    </div>
  );
};

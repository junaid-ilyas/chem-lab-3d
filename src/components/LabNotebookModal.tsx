import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Copy,
  Printer,
  Check,
  X,
  TrendingUp,
  Table,
  Award,
  Info,
} from 'lucide-react';
import { TitrationState } from '../types/lab';
import { ACID_PROFILES } from '../services/chemistryKinetics';
import { UNKNOWN_SAMPLES } from '../services/unknownSamples';
import {
  calculateFirstDerivativeSeries,
  downloadTitrationCsv,
  generateTitrationCsv,
} from '../services/dataExport';
import { audioEngine } from '../services/audioEngine';
import { ModalDialog } from './ModalDialog';

interface LabNotebookModalProps {
  isOpen: boolean;
  onClose: () => void;
  titrationState: TitrationState;
  titrationHistory: Array<{ volumeMl: number; ph: number }>;
  currentEquivalenceVolume: number;
}

const SHADOW_SURFACE =
  '[box-shadow:0_0_0_1px_oklch(0_0_0/0.07),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)]';
const SHADOW_SURFACE_HOVER =
  'hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.11),0_1px_2px_-1px_oklch(0_0_0/0.08),0_3px_6px_0_oklch(0_0_0/0.06)]';

export const LabNotebookModal: React.FC<LabNotebookModalProps> = ({
  isOpen,
  onClose,
  titrationState,
  titrationHistory,
  currentEquivalenceVolume,
}) => {
  const [activeTab, setActiveTab] = useState<'table' | 'certificate'>('table');
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const isUnknown = titrationState.labMode === 'unknown_challenge';
  const acidProfile = ACID_PROFILES[titrationState.acidType] || ACID_PROFILES.hydrochloric_acid;
  const titrantLabel =
    titrationState.acidType === 'redox_oxalate'
      ? `Potassium Permanganate (${titrationState.baseConcentration.toFixed(3)} M KMnO₄)`
      : `Sodium Hydroxide (${titrationState.baseConcentration.toFixed(3)} M NaOH)`;

  const sampleName = isUnknown
    ? UNKNOWN_SAMPLES[titrationState.activeUnknownId || 'sample_a'].displayName
    : `${titrationState.acidConcentration.toFixed(3)} M ${acidProfile.name} (${acidProfile.formula})`;

  const trueMolarity = isUnknown
    ? UNKNOWN_SAMPLES[titrationState.activeUnknownId || 'sample_a'].trueConcentrationM
    : titrationState.acidConcentration;

  const fullData = titrationHistory;
  const hasRecordedData = fullData.length > 0;
  const fullWithDerivatives = calculateFirstDerivativeSeries(fullData);

  const maxDerivative = fullWithDerivatives.reduce(
    (max, pt) => (pt.derivativeDphDv > max.val ? { val: pt.derivativeDphDv, vol: pt.volumeMl } : max),
    { val: 0, vol: 0 }
  );

  const handleDownloadCsv = () => {
    if (!hasRecordedData) return;

    audioEngine.playSuccessChime();
    const csv = generateTitrationCsv(
      {
        experimentTitle: isUnknown
          ? 'Unknown Acid Quantitative Practical Examination'
          : 'Acid-Base Neutralization Titration',
        sampleName,
        acidType: titrationState.acidType,
        analyteVolumeMl: titrationState.acidVolume,
        analyteConcentrationM:
          isUnknown && !titrationState.isUnknownSubmitted ? 'UNKNOWN (INSPECTION LOCKED)' : trueMolarity,
        titrantConcentrationM: titrationState.baseConcentration,
        indicator: titrationState.indicator,
        finalDispensedVolumeMl: titrationState.dispensedVolume,
        equivalenceVolumeMl: currentEquivalenceVolume,
        isUnknownMode: isUnknown,
        date: new Date().toLocaleString(),
      },
      fullData
    );

    downloadTitrationCsv(
      `chemlab_${isUnknown ? titrationState.activeUnknownId : titrationState.acidType}_titration_data.csv`,
      csv
    );
  };

  const handleCopyTsv = async () => {
    try {
      audioEngine.playStopcockClick();
      const headers = ['Index', 'Volume_mL', 'pH', 'dpH_dV_Derivative', 'Solution_Phase'].join('\t');
      const rows = fullWithDerivatives.map((r, i) => {
        const phase =
          r.volumeMl < currentEquivalenceVolume - 0.2
            ? 'Acidic Excess'
            : r.volumeMl > currentEquivalenceVolume + 0.2
            ? 'Alkaline Excess'
            : 'Equivalence Inflection';
        return [i + 1, r.volumeMl.toFixed(2), r.ph.toFixed(2), r.derivativeDphDv.toFixed(3), phase].join('\t');
      });
      const tsv = [headers, ...rows].join('\n');
      await navigator.clipboard.writeText(tsv);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  const handlePrint = () => {
    audioEngine.playGlassClink();
    window.print();
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="lab-notebook-modal-title"
      className="w-[calc(100vw-2rem)] max-w-3xl"
    >
      <div className="bg-[#f5f2e9] w-full max-h-[88dvh] rounded-2xl border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.14),0_20px_48px_oklch(0_0_0/0.24)] flex flex-col overflow-hidden text-[#141416] font-sans">
        {/* Header */}
        <header className="px-5 py-4 border-b border-[#d5cfc0] bg-[#eae5d8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#141416] text-amber-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="lab-notebook-modal-title"
                  className="text-[15px] font-semibold tracking-[-0.015em] text-[#141416] leading-snug"
                >
                  Laboratory Notebook & Data Ledger
                </h2>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-900 [box-shadow:0_0_0_1px_oklch(0.75_0.16_75/0.35)] border border-transparent whitespace-nowrap">
                  Simulated Model Data
                </span>
              </div>
              <p className="text-[12.5px] text-neutral-600 mt-0.5 truncate tabular-nums">
                {sampleName} · {fullWithDerivatives.length} recorded point
                {fullWithDerivatives.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {/* Concentric Segmented Tab Control: outer 10px, p-1 (4px) -> inner 6px */}
            <div
              role="tablist"
              aria-label="Notebook view"
              className="inline-flex items-center bg-[#ddd7c7] p-1 rounded-[10px] border border-transparent [box-shadow:inset_0_0_0_1px_oklch(0_0_0/0.06)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'table'}
                onClick={() => setActiveTab('table')}
                className={`ps-2.5 pe-3 py-1.5 rounded-[6px] text-[12.5px] font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                  activeTab === 'table'
                    ? 'bg-[#141416] text-[#f5f2e9] [box-shadow:0_1px_2px_oklch(0_0_0/0.16)]'
                    : 'text-neutral-700 hover:text-[#141416]'
                }`}
              >
                <Table className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                <span>Data Ledger</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'certificate'}
                onClick={() => setActiveTab('certificate')}
                className={`ps-2.5 pe-3 py-1.5 rounded-[6px] text-[12.5px] font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                  activeTab === 'certificate'
                    ? 'bg-[#141416] text-[#f5f2e9] [box-shadow:0_1px_2px_oklch(0_0_0/0.16)]'
                    : 'text-neutral-700 hover:text-[#141416]'
                }`}
              >
                <Award
                  className={`w-3.5 h-3.5 shrink-0 ${
                    activeTab === 'certificate' ? 'text-amber-400' : 'text-amber-700'
                  }`}
                  strokeWidth={2}
                  absoluteStrokeWidth
                />
                <span>Simulation Report</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close laboratory notebook modal"
              title="Close notebook"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors shrink-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
            >
              <X className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
            </button>
          </div>
        </header>

        {/* Quick Metrics Strip */}
        <div className="px-5 py-3 bg-[#efeadc] border-b border-[#d5cfc0] grid grid-cols-2 sm:grid-cols-4 gap-4 shrink-0">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">Titre dispensed</div>
            <div className="font-semibold text-[#141416] text-[15px] tabular-nums mt-0.5">
              {titrationState.dispensedVolume.toFixed(2)} mL
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-neutral-500">Current pH</div>
            <div className="font-semibold text-[#141416] text-[15px] tabular-nums mt-0.5">
              {hasRecordedData
                ? `pH ${fullWithDerivatives[fullWithDerivatives.length - 1].ph.toFixed(2)}`
                : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-neutral-500">Peak derivative</div>
            <div className="font-semibold text-cyan-800 text-[15px] tabular-nums mt-0.5 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              <span>{hasRecordedData ? `${maxDerivative.val.toFixed(2)} pH/mL` : '—'}</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-neutral-500">Equivalence target</div>
            <div className="font-semibold text-[#141416] text-[15px] tabular-nums mt-0.5">
              {currentEquivalenceVolume.toFixed(2)} mL
            </div>
          </div>
        </div>

        {/* Body Content — single scroll container (no double scrollbars) */}
        {activeTab === 'table' ? (
          <div className="flex-1 min-h-0 flex flex-col p-5 gap-3.5 overflow-hidden">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2 text-[12.5px] text-neutral-600 min-w-0">
                <Info
                  className="w-4 h-4 text-neutral-500 shrink-0"
                  strokeWidth={1.75}
                  absoluteStrokeWidth
                />
                <span className="leading-snug">
                  Model-calculated pH at recorded titrant volumes; dpH/dV by central differences.
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyTsv}
                  disabled={!hasRecordedData}
                  title="Copy tab-delimited data to clipboard for Excel"
                  className={`ps-2.5 pe-3 py-1.5 rounded-lg bg-[#faf8f2] hover:bg-white text-[12.5px] font-semibold text-[#141416] border border-transparent ${SHADOW_SURFACE} ${SHADOW_SURFACE_HOVER} transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                >
                  {copied ? (
                    <Check
                      className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                      strokeWidth={2.25}
                      absoluteStrokeWidth
                    />
                  ) : (
                    <Copy className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                  )}
                  <span>{copied ? 'Copied TSV' : 'Copy to Excel'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  disabled={!hasRecordedData}
                  title="Download full dataset as .csv file"
                  className="ps-2.5 pe-3 py-1.5 rounded-lg bg-[#141416] hover:bg-neutral-800 text-[#f5f2e9] text-[12.5px] font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {/* Single-scroll Data Table */}
            <div
              className={`flex-1 min-h-0 rounded-xl bg-white border border-transparent ${SHADOW_SURFACE} overflow-hidden flex flex-col`}
            >
              <div className="flex-1 overflow-y-auto overscroll-contain">
                <table className="w-full text-left text-[13px] border-collapse">
                  <thead className="bg-[#eae5d8] border-b border-[#d5cfc0] sticky top-0 z-10 text-neutral-700">
                    <tr>
                      <th className="py-2.5 px-3 border-r border-[#d5cfc0] w-12 text-center font-semibold">
                        #
                      </th>
                      <th className="py-2.5 px-3.5 border-r border-[#d5cfc0] font-semibold whitespace-nowrap">
                        Volume Dispensed
                      </th>
                      <th className="py-2.5 px-3.5 border-r border-[#d5cfc0] font-semibold whitespace-nowrap">
                        Solution pH
                      </th>
                      <th className="py-2.5 px-3.5 border-r border-[#d5cfc0] font-semibold whitespace-nowrap">
                        dpH/dV
                      </th>
                      <th className="py-2.5 px-3.5 font-semibold whitespace-nowrap">
                        Volumetric Phase
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/90 tabular-nums">
                    {!hasRecordedData ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-neutral-500 text-[13.5px]">
                          Start the titration to record pH readings.
                        </td>
                      </tr>
                    ) : (
                      fullWithDerivatives.map((row, idx) => {
                        const isNearEquiv =
                          Math.abs(row.volumeMl - currentEquivalenceVolume) <= 0.25;
                        return (
                          <tr
                            key={idx}
                            className={`hover:bg-[#f5f2e9]/60 transition-colors ${
                              isNearEquiv ? 'bg-amber-50/80 font-semibold text-amber-950' : ''
                            }`}
                          >
                            <td className="py-2 px-3 border-r border-neutral-200/80 text-neutral-500 text-center">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3.5 border-r border-neutral-200/80 text-[#141416] whitespace-nowrap">
                              {row.volumeMl.toFixed(2)} mL
                            </td>
                            <td className="py-2 px-3.5 border-r border-neutral-200/80 font-semibold text-[#141416] whitespace-nowrap">
                              {row.ph.toFixed(2)}
                            </td>
                            <td className="py-2 px-3.5 border-r border-neutral-200/80 text-cyan-800 font-semibold whitespace-nowrap">
                              {row.derivativeDphDv.toFixed(3)}
                            </td>
                            <td className="py-2 px-3.5 whitespace-nowrap">
                              {isNearEquiv ? (
                                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-amber-900 bg-amber-200/70 px-2 py-0.5 rounded-full">
                                  Equivalence Inflection
                                </span>
                              ) : row.volumeMl < currentEquivalenceVolume ? (
                                <span className="text-neutral-600 text-[12.5px]">
                                  Buffer / Excess Acid
                                </span>
                              ) : (
                                <span className="text-purple-800 text-[12.5px]">
                                  Post-Equivalence Base
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5">
            {!hasRecordedData ? (
              <div className="flex h-full min-h-56 items-center justify-center text-center text-[13.5px] text-neutral-500">
                Start the titration to create a report from recorded readings.
              </div>
            ) : (
              <div
                className={`bg-white rounded-xl p-6 sm:p-7 space-y-6 border border-transparent ${SHADOW_SURFACE} print:border-none print:shadow-none`}
              >
                {/* Report Header */}
                <div className="text-center border-b border-neutral-200 pb-5 space-y-1">
                  <div className="text-[11px] font-medium tracking-wider uppercase text-neutral-500">
                    ChemLab 3D · Quantitative Analytical Chemistry
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-950 font-serif">
                    Simulated Titration Report
                  </h1>
                  <p className="text-[12.5px] italic text-neutral-600">
                    Activity-based theoretical pH model; not measured instrument data
                  </p>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px] border-b border-neutral-200 pb-5">
                  <div className="space-y-1.5">
                    <div>
                      <span className="text-neutral-500">Analyte aliquot: </span>
                      <span className="font-semibold text-[#141416]">{sampleName}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500">Aliquot volume: </span>
                      <span className="font-semibold text-[#141416] tabular-nums">
                        {titrationState.acidVolume.toFixed(2)} mL (simulated)
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500">Primary indicator: </span>
                      <span className="capitalize font-semibold text-[#141416]">
                        {titrationState.indicator.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div>
                      <span className="text-neutral-500">Titrant reagent: </span>
                      <span className="font-semibold text-[#141416]">{titrantLabel}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500">Apparatus grade: </span>
                      <span className="font-medium text-amber-800">
                        Virtual apparatus (uncalibrated model)
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500">Analysis timestamp: </span>
                      <span className="text-neutral-700 tabular-nums">
                        {new Date().toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quantitative Findings */}
                <div className="space-y-3">
                  <h3 className="text-[12.5px] font-semibold text-neutral-800">
                    Volumetric findings & stoichiometric evaluation
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#f5f2e9] rounded-xl text-center">
                    <div>
                      <div className="text-[11px] font-medium text-neutral-500">
                        Final titre volume
                      </div>
                      <div className="text-lg font-bold text-[#141416] tabular-nums mt-0.5">
                        {titrationState.dispensedVolume.toFixed(2)} mL
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-neutral-500">
                        Theoretical equivalence
                      </div>
                      <div className="text-lg font-bold text-[#141416] tabular-nums mt-0.5">
                        {currentEquivalenceVolume.toFixed(2)} mL
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-neutral-500">
                        Deviation from target
                      </div>
                      <div className="text-[15px] font-bold text-amber-800 tabular-nums mt-1">
                        {Math.abs(titrationState.dispensedVolume - currentEquivalenceVolume) <= 0.25
                          ? 'Within ±0.25 mL'
                          : `${(
                              (Math.abs(
                                titrationState.dispensedVolume - currentEquivalenceVolume
                              ) /
                                currentEquivalenceVolume) *
                              100
                            ).toFixed(1)}% off target`}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-amber-500/10 px-4 py-3 text-[12.5px] text-amber-950">
                  Simulation output only. This report is not an experimental record, calibration
                  certificate, or chemistry-department approval.
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer Controls */}
        <footer className="px-5 py-3.5 border-t border-[#d5cfc0] bg-[#eae5d8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <p className="text-[12px] text-neutral-600 leading-snug">
            Simulated model output; pH values are not experimental measurements.
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!hasRecordedData}
              className={`ps-3 pe-3.5 py-2 rounded-lg bg-[#faf8f2] hover:bg-white text-[12.5px] font-semibold text-[#141416] border border-transparent ${SHADOW_SURFACE} ${SHADOW_SURFACE_HOVER} transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
            >
              <Printer className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              <span>Print Report</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={!hasRecordedData}
              className="ps-3 pe-3.5 py-2 rounded-lg bg-[#141416] hover:bg-neutral-800 text-[#f5f2e9] text-[12.5px] font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
            >
              <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              <span>Export Dataset (.csv)</span>
            </button>
          </div>
        </footer>
      </div>
    </ModalDialog>
  );
};

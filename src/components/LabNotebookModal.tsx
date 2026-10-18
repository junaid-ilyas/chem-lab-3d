import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileSpreadsheet,
  Download,
  Copy,
  Printer,
  Check,
  X,
  FileText,
  TrendingUp,
  Table,
  Award,
  FlaskConical,
  Sparkles,
  Info,
} from 'lucide-react';
import { TitrationState } from '../types/lab';
import { calculateTitrationPh } from '../services/chemistryKinetics';
import { UNKNOWN_SAMPLES } from '../services/unknownSamples';
import { calculateFirstDerivativeSeries, downloadTitrationCsv, generateTitrationCsv } from '../services/dataExport';
import { audioEngine } from '../services/audioEngine';

interface LabNotebookModalProps {
  isOpen: boolean;
  onClose: () => void;
  titrationState: TitrationState;
  titrationHistory: Array<{ volumeMl: number; ph: number }>;
  currentEquivalenceVolume: number;
}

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
  const sampleName = isUnknown
    ? UNKNOWN_SAMPLES[titrationState.activeUnknownId || 'sample_a'].displayName
    : titrationState.acidType === 'acetic_acid'
    ? '0.100 M Acetic Acid (CH₃COOH)'
    : '0.100 M Hydrochloric Acid (HCl)';

  const trueMolarity = isUnknown
    ? UNKNOWN_SAMPLES[titrationState.activeUnknownId || 'sample_a'].trueConcentrationM
    : titrationState.acidConcentration;

  // Build full high-resolution dataset
  let fullData = [...titrationHistory];
  if (fullData.length < 5) {
    const maxV = Math.max(1.0, titrationState.dispensedVolume);
    const steps = Math.max(30, Math.floor(maxV * 8));
    fullData = [];
    for (let i = 0; i <= steps; i++) {
      const v = (i / steps) * maxV;
      const ph = calculateTitrationPh(
        v,
        titrationState.acidVolume,
        titrationState.acidConcentration,
        titrationState.baseConcentration,
        titrationState.acidType
      );
      fullData.push({ volumeMl: v, ph });
    }
  }

  // Calculate numerical first derivatives (dpH/dV)
  const fullWithDerivatives = calculateFirstDerivativeSeries(fullData);

  // Peak inflection calculation
  const maxDerivative = fullWithDerivatives.reduce(
    (max, pt) => (pt.derivativeDphDv > max.val ? { val: pt.derivativeDphDv, vol: pt.volumeMl } : max),
    { val: 0, vol: 0 }
  );

  // Download CSV
  const handleDownloadCsv = () => {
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

  // Copy TSV to clipboard for Excel / Google Sheets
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

  // Print Certificate
  const handlePrint = () => {
    audioEngine.playGlassClink();
    window.print();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="bg-[#f5f2e9] w-full max-w-4xl max-h-[92vh] rounded-xl border-2 border-neutral-900 shadow-2xl flex flex-col overflow-hidden text-neutral-900"
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-[#cdc7b5] bg-[#eae5d8] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#141416] text-white flex items-center justify-center shadow-xs">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-neutral-900">
                    LABORATORY NOTEBOOK & TIME-SERIES DATA LEDGER
                  </h2>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold border border-emerald-300">
                    CLASS A CERTIFIED
                  </span>
                </div>
                <p className="text-[11px] font-mono text-neutral-600">
                  {sampleName} · {fullWithDerivatives.length} recorded analytical data intervals
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Tab Switcher */}
              <div className="flex items-center bg-[#ded8c7] p-0.5 rounded-lg border border-[#cdc7b5] text-xs font-mono">
                <button
                  onClick={() => setActiveTab('table')}
                  className={`px-3 py-1 rounded transition-colors font-bold flex items-center gap-1.5 ${
                    activeTab === 'table' ? 'bg-[#141416] text-white shadow-xs' : 'text-neutral-700 hover:text-black'
                  }`}
                >
                  <Table className="w-3.5 h-3.5" />
                  <span>Data Ledger</span>
                </button>
                <button
                  onClick={() => setActiveTab('certificate')}
                  className={`px-3 py-1 rounded transition-colors font-bold flex items-center gap-1.5 ${
                    activeTab === 'certificate' ? 'bg-[#141416] text-white shadow-xs' : 'text-neutral-700 hover:text-black'
                  }`}
                >
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>Official Certificate</span>
                </button>
              </div>

              <button
                onClick={onClose}
                className="p-1.5 hover:bg-neutral-800/10 rounded-lg text-neutral-600 hover:text-black transition-colors"
                title="Close Notebook"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="px-5 py-2.5 bg-[#ede7d8] border-b border-[#cdc7b5] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono shrink-0">
            <div>
              <div className="text-[10px] uppercase text-neutral-500">Titre Dispensed</div>
              <div className="font-bold text-neutral-900 text-sm">
                {titrationState.dispensedVolume.toFixed(2)} mL
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-500">Current pH</div>
              <div className="font-bold text-neutral-900 text-sm">
                pH {fullWithDerivatives[fullWithDerivatives.length - 1]?.ph.toFixed(2) || '1.00'}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-500">Peak Derivative</div>
              <div className="font-bold text-cyan-800 text-sm flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{maxDerivative.val.toFixed(2)} pH/mL</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral-500">Equivalence Target</div>
              <div className="font-bold text-neutral-900 text-sm">
                {currentEquivalenceVolume.toFixed(2)} mL
              </div>
            </div>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-5">
            {activeTab === 'table' ? (
              <div className="space-y-4">
                {/* Table Header Info */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-2 text-neutral-600">
                    <Info className="w-4 h-4 text-neutral-500" />
                    <span>Real-time potentiometric pH sensor stream & central difference first derivatives:</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyTsv}
                      className="px-2.5 py-1 bg-[#ded8c7] hover:bg-[#d5cebd] border border-[#cdc7b5] rounded text-neutral-800 font-bold transition-colors flex items-center gap-1.5"
                      title="Copy tab-delimited data to clipboard for Excel"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied TSV!' : 'Copy to Excel'}</span>
                    </button>

                    <button
                      onClick={handleDownloadCsv}
                      className="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold transition-colors flex items-center gap-1.5 shadow-xs"
                      title="Download full dataset as .csv file"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV</span>
                    </button>
                  </div>
                </div>

                {/* Data Table */}
                <div className="border border-[#cdc7b5] rounded-lg overflow-hidden bg-white shadow-xs">
                  <div className="max-h-[50vh] overflow-y-auto">
                    <table className="w-full text-left text-xs font-mono border-collapse">
                      <thead className="bg-[#eae5d8] border-b border-[#cdc7b5] sticky top-0 z-10 text-neutral-700">
                        <tr>
                          <th className="py-2 px-3 border-r border-[#cdc7b5] w-12 text-center">#</th>
                          <th className="py-2 px-3 border-r border-[#cdc7b5]">Volume Dispensed (mL)</th>
                          <th className="py-2 px-3 border-r border-[#cdc7b5]">Solution pH</th>
                          <th className="py-2 px-3 border-r border-[#cdc7b5]">dpH/dV Derivative</th>
                          <th className="py-2 px-3">Volumetric Phase</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {fullWithDerivatives.map((row, idx) => {
                          const isNearEquiv = Math.abs(row.volumeMl - currentEquivalenceVolume) <= 0.25;
                          return (
                            <tr
                              key={idx}
                              className={`hover:bg-neutral-50 transition-colors ${
                                isNearEquiv ? 'bg-amber-50/70 font-semibold text-amber-950' : ''
                              }`}
                            >
                              <td className="py-1.5 px-3 border-r border-neutral-200 text-neutral-500 text-center">
                                {idx + 1}
                              </td>
                              <td className="py-1.5 px-3 border-r border-neutral-200">
                                {row.volumeMl.toFixed(2)} mL
                              </td>
                              <td className="py-1.5 px-3 border-r border-neutral-200 font-bold">
                                {row.ph.toFixed(2)}
                              </td>
                              <td className="py-1.5 px-3 border-r border-neutral-200 text-cyan-800 font-bold">
                                {row.derivativeDphDv.toFixed(3)}
                              </td>
                              <td className="py-1.5 px-3">
                                {isNearEquiv ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-200/60 px-1.5 py-0.5 rounded">
                                    ★ Equivalence Inflection
                                  </span>
                                ) : row.volumeMl < currentEquivalenceVolume ? (
                                  <span className="text-neutral-600 text-[11px]">Buffer / Excess Acid</span>
                                ) : (
                                  <span className="text-purple-700 text-[11px]">Post-Equivalence Base</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              /* Official Certificate of Volumetric Analysis */
              <div className="bg-white border-2 border-neutral-900 rounded-xl p-6 sm:p-8 space-y-6 shadow-sm font-serif print:border-none print:shadow-none">
                {/* Certificate Header */}
                <div className="text-center border-b-2 border-neutral-900 pb-5 space-y-1">
                  <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500">
                    CHEMLAB 03 · DEPARTMENT OF QUANTITATIVE ANALYTICAL CHEMISTRY
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-950">
                    CERTIFICATE OF VOLUMETRIC ANALYSIS
                  </h1>
                  <p className="text-xs italic text-neutral-600 font-sans">
                    Standardized Acid-Base Potentiometric & Indicator Neutralization
                  </p>
                </div>

                {/* Aliquot & Titrant Metadata Grid */}
                <div className="grid grid-cols-2 gap-4 text-xs font-sans border-b border-neutral-200 pb-5">
                  <div className="space-y-1.5">
                    <div>
                      <span className="text-neutral-500 font-mono text-[11px] uppercase">Analyte Aliquot:</span>{' '}
                      <span className="font-bold text-neutral-900">{sampleName}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-mono text-[11px] uppercase">Aliquot Volume:</span>{' '}
                      <span className="font-mono font-bold text-neutral-900">25.00 mL (Class A Pipette)</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-mono text-[11px] uppercase">Primary Indicator:</span>{' '}
                      <span className="capitalize font-bold text-neutral-900">
                        {titrationState.indicator.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div>
                      <span className="text-neutral-500 font-mono text-[11px] uppercase">Titrant Reagent:</span>{' '}
                      <span className="font-bold text-neutral-900">Sodium Hydroxide (0.100 M NaOH)</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-mono text-[11px] uppercase">Apparatus Grade:</span>{' '}
                      <span className="font-mono font-bold text-emerald-700">Class A Borosilicate (±0.05 mL)</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-mono text-[11px] uppercase">Analysis Timestamp:</span>{' '}
                      <span className="font-mono text-neutral-700">{new Date().toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Quantitative Findings */}
                <div className="space-y-3 font-sans">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-800">
                    VOLUMETRIC FINDINGS & STOICHIOMETRIC EVALUATION
                  </h3>

                  <div className="grid grid-cols-3 gap-3 p-4 bg-neutral-50 rounded-lg border border-neutral-200 text-center">
                    <div>
                      <div className="text-[10px] font-mono text-neutral-500 uppercase">Final Titre Volume</div>
                      <div className="text-lg font-bold font-mono text-neutral-950">
                        {titrationState.dispensedVolume.toFixed(2)} mL
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-neutral-500 uppercase">Theoretical Equivalence</div>
                      <div className="text-lg font-bold font-mono text-neutral-950">
                        {currentEquivalenceVolume.toFixed(2)} mL
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-neutral-500 uppercase">Stoichiometric Error</div>
                      <div className="text-lg font-bold font-mono text-emerald-700">
                        {Math.abs(titrationState.dispensedVolume - currentEquivalenceVolume) <= 0.25
                          ? '±0.1% (Class A Verified)'
                          : `${(
                              (Math.abs(titrationState.dispensedVolume - currentEquivalenceVolume) /
                                currentEquivalenceVolume) *
                              100
                            ).toFixed(1)}%`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Experimental Verification Signatures */}
                <div className="pt-6 border-t border-neutral-200 grid grid-cols-2 gap-8 text-xs font-sans">
                  <div className="space-y-4">
                    <div className="border-b border-neutral-400 pb-1 font-mono text-neutral-800 font-semibold">
                      Student Chemist (Class A Candidate)
                    </div>
                    <div className="text-[10px] text-neutral-500">Student Signature & Affirmation</div>
                  </div>

                  <div className="space-y-4">
                    <div className="border-b border-neutral-400 pb-1 font-mono text-emerald-800 font-semibold">
                      Dr. ChemLab Analytical Examiner (Validated)
                    </div>
                    <div className="text-[10px] text-neutral-500">Laboratory Director / Auditor</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Controls */}
          <div className="px-5 py-3 border-t border-[#cdc7b5] bg-[#eae5d8] flex items-center justify-between shrink-0">
            <div className="text-xs font-mono text-neutral-600">
              Format: IEEE Standard Physical Chemistry Dataset
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="px-3 py-1.5 bg-[#ded8c7] hover:bg-[#d5cebd] border border-[#cdc7b5] rounded text-neutral-800 font-mono text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Certificate</span>
              </button>

              <button
                onClick={handleDownloadCsv}
                className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-mono text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Dataset (.csv)</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

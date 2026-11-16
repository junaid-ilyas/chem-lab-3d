import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  AlertTriangle,
  Beaker,
  Flame,
  RotateCcw,
  ChevronRight,
  ShieldCheck,
  FileCheck2,
  Download,
} from 'lucide-react';
import {
  UNKNOWN_SALTS,
  UnknownSaltId,
  SaltEvaluationResult,
  evaluateUnknownSalt,
} from '../../services/unknownSalts';
import { generateSaltForensicReportTxt, downloadTextReport } from '../../services/dataExport';
import { CationType, AnionType } from '../../types/salt';
import { audioEngine } from '../../services/audioEngine';

interface UnknownSaltModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSampleId: UnknownSaltId;
  onSelectSample: (sampleId: UnknownSaltId) => void;
  onApplySampleToLab: (sampleId: UnknownSaltId) => void;
  onEvaluationComplete?: (result: SaltEvaluationResult) => void;
}

const CATION_CHOICES: Array<{ id: CationType; label: string; formula: string }> = [
  { id: 'Cu2+', label: 'Copper(II)', formula: 'Cu²⁺' },
  { id: 'Fe3+', label: 'Iron(III)', formula: 'Fe³⁺' },
  { id: 'Ba2+', label: 'Barium', formula: 'Ba²⁺' },
  { id: 'Ca2+', label: 'Calcium', formula: 'Ca²⁺' },
  { id: 'Na+', label: 'Sodium', formula: 'Na⁺' },
  { id: 'K+', label: 'Potassium', formula: 'K⁺' },
  { id: 'Al3+', label: 'Aluminum', formula: 'Al³⁺' },
  { id: 'Zn2+', label: 'Zinc', formula: 'Zn²⁺' },
  { id: 'NH4+', label: 'Ammonium', formula: 'NH₄⁺' },
];

const ANION_CHOICES: Array<{ id: AnionType; label: string; formula: string }> = [
  { id: 'SO4_2-', label: 'Sulfate', formula: 'SO₄²⁻' },
  { id: 'Cl-', label: 'Chloride', formula: 'Cl⁻' },
  { id: 'NO3-', label: 'Nitrate', formula: 'NO₃⁻' },
  { id: 'CO3_2-', label: 'Carbonate', formula: 'CO₃²⁻' },
];

const FLAME_COLOR_CHOICES = [
  'Emerald Green (515.2 nm)',
  'No Characteristic Flame Color',
  'Intense Golden Yellow (589.0 nm)',
  'Apple Green (524.2 nm)',
  'Brick Red (622.0 nm)',
  'Lilac / Violet (766.5 nm)',
  'No Flame Color (Clean Blue Flame)',
];

export const UnknownSaltModal: React.FC<UnknownSaltModalProps> = ({
  isOpen,
  onClose,
  activeSampleId,
  onSelectSample,
  onApplySampleToLab,
  onEvaluationComplete,
}) => {
  const currentSample = UNKNOWN_SALTS[activeSampleId];

  const [selectedCation, setSelectedCation] = useState<CationType | null>(null);
  const [selectedAnion, setSelectedAnion] = useState<AnionType | null>(null);
  const [selectedFlameColor, setSelectedFlameColor] = useState<string>(FLAME_COLOR_CHOICES[0]);
  const [evaluation, setEvaluation] = useState<SaltEvaluationResult | null>(null);

  const handleSelectSampleTab = (id: UnknownSaltId) => {
    onSelectSample(id);
    setEvaluation(null);
    setSelectedCation(null);
    setSelectedAnion(null);
    audioEngine.playStopcockClick();
  };

  const handleApplyToLab = () => {
    onApplySampleToLab(activeSampleId);
    audioEngine.playLiquidDip();
    onClose();
  };

  const handleSubmitDiagnosis = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCation || !selectedAnion) return;

    const result = evaluateUnknownSalt(
      activeSampleId,
      selectedCation,
      selectedAnion,
      selectedFlameColor
    );
    setEvaluation(result);
    if (result.passed) {
      audioEngine.playSuccessChime();
    } else {
      audioEngine.playStopcockClick();
    }
    if (onEvaluationComplete) {
      onEvaluationComplete(result);
    }
  };

  const handleResetDiagnosis = () => {
    setEvaluation(null);
    setSelectedCation(null);
    setSelectedAnion(null);
  };

  const handleExportReport = () => {
    if (!evaluation || !selectedCation || !selectedAnion) return;
    const reportText = generateSaltForensicReportTxt({
      sampleCode: currentSample.code,
      sampleTitle: currentSample.displayName,
      trueSaltName: evaluation.trueSaltName,
      trueFormula: evaluation.trueFormula,
      submittedCation: selectedCation,
      submittedAnion: selectedAnion,
      submittedFlameColor: selectedFlameColor,
      cationCorrect: evaluation.cationCorrect,
      anionCorrect: evaluation.anionCorrect,
      flameCorrect: evaluation.flameCorrect,
      score: evaluation.score,
      grade: evaluation.grade,
      passed: evaluation.passed,
      feedback: evaluation.feedback,
      techniqueAnalysis: evaluation.techniqueAnalysis,
      chemicalEquations: evaluation.chemicalEquations,
    });
    downloadTextReport(`ChemLab_Salt_${currentSample.code}_Forensic_Report.txt`, reportText);
    audioEngine.playStopcockClick();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-[#ede8dc] border-2 border-[#cdc7b5] rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]"
        >
          {/* 1. Modal Header */}
          <div className="bg-[#141416] text-white px-5 py-3.5 flex items-center justify-between border-b border-neutral-800 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400">
                <Beaker className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-mono font-bold tracking-wider uppercase text-amber-300">
                  Qualitative Salt Identification Exam
                </h2>
                <p className="text-[10px] font-mono text-neutral-400 uppercase">
                  Forensic Inorganic Chemistry Practical Challenge
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 2. Sample Selection Tabs */}
          <div className="flex items-center gap-1.5 px-5 py-2.5 bg-[#ded8c7] border-b border-[#cdc7b5] overflow-x-auto shrink-0">
            {(Object.keys(UNKNOWN_SALTS) as UnknownSaltId[]).map((sampleKey) => {
              const s = UNKNOWN_SALTS[sampleKey];
              const isCurrent = activeSampleId === sampleKey;
              return (
                <button
                  key={sampleKey}
                  onClick={() => handleSelectSampleTab(sampleKey)}
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-all border shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isCurrent
                      ? 'bg-[#141416] text-amber-300 border-neutral-900 shadow-sm'
                      : 'bg-[#ede8dc] hover:bg-[#f5f2e9] text-neutral-700 border-[#cdc7b5]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: s.fluidColorHex }}
                  />
                  <span>{s.code}</span>
                </button>
              );
            })}
          </div>

          {/* 3. Modal Body (Scrollable) */}
          <div className="p-5 overflow-y-auto space-y-4 flex-1">
            {/* Active Sample Dossier Card */}
            <div className="bg-[#f5f2e9] technical-border rounded-lg p-3.5 space-y-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-mono font-bold text-neutral-900 flex items-center gap-2">
                    <span>{currentSample.displayName}</span>
                    <span className="text-[10px] text-neutral-500 font-normal">
                      ({currentSample.subtitle})
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-neutral-600 mt-1 leading-relaxed">
                    {currentSample.description}
                  </p>
                </div>

                <button
                  onClick={handleApplyToLab}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-mono text-[11px] font-bold rounded-lg shadow-sm transition-all shrink-0 ml-3 flex items-center gap-1 cursor-pointer"
                  title="Load this unknown sample into Tube 1 on the laboratory rack"
                >
                  <span>Load into Tube 1</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="pt-2 border-t border-[#ded8c7] flex items-center justify-between text-[10px] font-mono text-neutral-600">
                <span>Analytical Task: Identify Cation and Anion using flame test and wet reagents.</span>
                <span className="font-bold text-amber-800">Status: Unidentified</span>
              </div>
            </div>

            {/* Evaluation Results Card (If Submitted) */}
            {evaluation ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-[#141416] text-white rounded-xl p-4 space-y-3.5 border-2 border-neutral-800 shadow-xl"
              >
                <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    {evaluation.passed ? (
                      <ShieldCheck className="w-6 h-6 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-6 h-6 text-amber-400" />
                    )}
                    <div>
                      <div className="text-sm font-mono font-bold text-white uppercase tracking-wider">
                        Forensic Laboratory Audit Report
                      </div>
                      <div className="text-[10px] font-mono text-neutral-400">
                        Designation: <span className="text-amber-400 font-bold">{evaluation.grade}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-3xl font-mono font-black text-amber-400">
                      {evaluation.score}%
                    </span>
                    <div className="text-[9px] font-mono text-neutral-400">COMPOSITE SCORE</div>
                  </div>
                </div>

                {/* Score Breakdown Chips (45 / 45 / 10 Rubric) */}
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                  <div
                    className={`p-2 rounded-lg border ${
                      evaluation.cationCorrect
                        ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                        : 'bg-red-950/70 border-red-500/60 text-red-300'
                    }`}
                  >
                    <div className="text-[9px] uppercase tracking-wider text-neutral-400">
                      Cation (45 pts)
                    </div>
                    <div className="font-bold mt-0.5">
                      {evaluation.cationCorrect ? 'VERIFIED ✓' : 'INCORRECT ✗'}
                    </div>
                  </div>

                  <div
                    className={`p-2 rounded-lg border ${
                      evaluation.anionCorrect
                        ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                        : 'bg-red-950/70 border-red-500/60 text-red-300'
                    }`}
                  >
                    <div className="text-[9px] uppercase tracking-wider text-neutral-400">
                      Anion (45 pts)
                    </div>
                    <div className="font-bold mt-0.5">
                      {evaluation.anionCorrect ? 'VERIFIED ✓' : 'INCORRECT ✗'}
                    </div>
                  </div>

                  <div
                    className={`p-2 rounded-lg border ${
                      evaluation.flameCorrect
                        ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                        : 'bg-amber-950/70 border-amber-500/60 text-amber-300'
                    }`}
                  >
                    <div className="text-[9px] uppercase tracking-wider text-neutral-400">
                      Flame Line (10 pts)
                    </div>
                    <div className="font-bold mt-0.5">
                      {evaluation.flameCorrect ? 'ACCURATE ✓' : 'DEVIATION ✗'}
                    </div>
                  </div>
                </div>

                {/* True Identity Reveal */}
                <div className="p-3 bg-neutral-900 rounded-lg border border-neutral-800 space-y-1.5 font-mono">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-400">True Chemical Formulation:</span>
                    <span className="font-bold text-emerald-400 text-sm">
                      {evaluation.trueSaltName} ({evaluation.trueFormula})
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-300 leading-relaxed pt-1 border-t border-neutral-800">
                    {evaluation.feedback}
                  </p>
                </div>

                {/* Chemical Equations */}
                <div className="space-y-1">
                  <div className="text-[9px] font-mono uppercase tracking-wider text-neutral-400 font-bold">
                    Confirmatory Ionic Equations:
                  </div>
                  {evaluation.chemicalEquations.map((eq, idx) => (
                    <div
                      key={idx}
                      className="text-[10.5px] font-mono text-emerald-300 bg-black/40 px-2 py-1 rounded border border-neutral-800"
                    >
                      {eq}
                    </div>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-800">
                  <button
                    onClick={handleExportReport}
                    className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-amber-300 border border-amber-500/40 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Forensic Report (.TXT)</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleResetDiagnosis}
                      className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retest Diagnosis</span>
                    </button>
                    <button
                      onClick={onClose}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold transition-colors cursor-pointer"
                    >
                      Return to Laboratory
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : (
              /* Diagnosis Submission Form */
              <form onSubmit={handleSubmitDiagnosis} className="space-y-4">
                {/* 1. Cation Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-neutral-700 font-bold flex items-center justify-between">
                    <span>1. Select Identified Cation (Basic Radical):</span>
                    {selectedCation && (
                      <span className="text-amber-800 font-bold">{selectedCation}</span>
                    )}
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {CATION_CHOICES.map((cation) => {
                      const isSelected = selectedCation === cation.id;
                      return (
                        <button
                          key={cation.id}
                          type="button"
                          onClick={() => {
                            setSelectedCation(cation.id);
                            audioEngine.playStopcockClick();
                          }}
                          className={`p-2 rounded-lg text-left font-mono border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#141416] text-amber-300 border-neutral-900 shadow-md scale-102 font-bold'
                              : 'bg-white hover:bg-neutral-50 text-neutral-800 border-[#cdc7b5]'
                          }`}
                        >
                          <div className="text-xs font-bold">{cation.formula}</div>
                          <div className="text-[9px] text-neutral-500 truncate">{cation.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Anion Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-neutral-700 font-bold flex items-center justify-between">
                    <span>2. Select Identified Anion (Acidic Radical):</span>
                    {selectedAnion && (
                      <span className="text-amber-800 font-bold">{selectedAnion}</span>
                    )}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {ANION_CHOICES.map((anion) => {
                      const isSelected = selectedAnion === anion.id;
                      return (
                        <button
                          key={anion.id}
                          type="button"
                          onClick={() => {
                            setSelectedAnion(anion.id);
                            audioEngine.playStopcockClick();
                          }}
                          className={`p-2 rounded-lg text-left font-mono border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#141416] text-amber-300 border-neutral-900 shadow-md scale-102 font-bold'
                              : 'bg-white hover:bg-neutral-50 text-neutral-800 border-[#cdc7b5]'
                          }`}
                        >
                          <div className="text-xs font-bold">{anion.formula}</div>
                          <div className="text-[9px] text-neutral-500 truncate">{anion.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Observed Flame Emission Color */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-neutral-700 font-bold flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-600" />
                    <span>3. Observed Atomic Flame Emission Line:</span>
                  </label>
                  <select
                    value={selectedFlameColor}
                    onChange={(e) => setSelectedFlameColor(e.target.value)}
                    className="w-full p-2 bg-white border-2 border-[#cdc7b5] rounded-lg text-xs font-mono text-neutral-900 font-bold focus:outline-none focus:border-neutral-900 cursor-pointer"
                  >
                    {FLAME_COLOR_CHOICES.map((color) => (
                      <option key={color} value={color}>
                        {color}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Submit Action */}
                <div className="pt-2 flex items-center justify-between border-t border-[#cdc7b5]">
                  <div className="text-[10px] font-mono text-neutral-500">
                    {!selectedCation || !selectedAnion
                      ? 'Select Cation (45%), Anion (45%) & Flame (10%) to submit'
                      : 'Ready for forensic verification audit (Rubric: 45 / 45 / 10)'}
                  </div>

                  <button
                    type="submit"
                    disabled={!selectedCation || !selectedAnion}
                    className={`px-5 py-2.5 rounded-lg font-mono text-xs font-bold tracking-wide flex items-center gap-2 shadow-sm transition-all cursor-pointer ${
                      selectedCation && selectedAnion
                        ? 'bg-[#141416] hover:bg-neutral-800 text-amber-300 border-2 border-neutral-900 active:scale-95'
                        : 'bg-[#ded8c7] text-neutral-400 border border-[#cdc7b5] cursor-not-allowed'
                    }`}
                  >
                    <FileCheck2 className="w-4 h-4 text-amber-400" />
                    <span>Submit Identification</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

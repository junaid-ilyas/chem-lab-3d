import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Award,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Calculator,
  HelpCircle,
  RotateCcw,
  Sparkles,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import {
  UNKNOWN_SAMPLES,
  UnknownSampleId,
  UnknownEvaluationResult,
  evaluateUnknownSubmission,
} from '../services/unknownSamples';
import { ModalDialog } from './ModalDialog';

interface UnknownSampleModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSampleId: UnknownSampleId;
  onSelectSample: (sampleId: UnknownSampleId) => void;
  currentDispensedVolume: number;
  onApplySampleToLab: (sampleId: UnknownSampleId) => void;
  isUnknownSubmitted?: boolean;
  onSubmitResult?: (result: UnknownEvaluationResult) => void;
}

export const UnknownSampleModal: React.FC<UnknownSampleModalProps> = ({
  isOpen,
  onClose,
  activeSampleId,
  onSelectSample,
  currentDispensedVolume,
  onApplySampleToLab,
  onSubmitResult,
}) => {
  const currentSample = UNKNOWN_SAMPLES[activeSampleId];
  const [inputMolarity, setInputMolarity] = useState<string>('');
  const [evaluation, setEvaluation] = useState<UnknownEvaluationResult | null>(null);
  const [showFormulaHelp, setShowFormulaHelp] = useState<boolean>(false);
  const [molarityError, setMolarityError] = useState<string | null>(null);
  const [hasBlurredInput, setHasBlurredInput] = useState<boolean>(false);
  const molarityInputRef = useRef<HTMLInputElement>(null);

  // Suggested calculation based on physical volume dispensed so far:
  // C_acid = (0.100 M * V_dispensed) / 25.0 mL
  const formulaSuggestedMolarity = (
    (currentSample.baseConcentrationM * currentDispensedVolume) /
    currentSample.sampleVolumeMl
  ).toFixed(4);

  const validateMolarity = (raw: string): string | null => {
    if (!raw.trim()) {
      return 'Enter your calculated molarity (0.001 to 2.000 mol/L).';
    }
    const val = parseFloat(raw);
    if (!Number.isFinite(val) || val < 0.001 || val > 2.0) {
      return 'Enter a molarity between 0.001 and 2.000 mol/L.';
    }
    return null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHasBlurredInput(true);
    const err = validateMolarity(inputMolarity);
    if (err) {
      setMolarityError(err);
      molarityInputRef.current?.focus();
      return;
    }

    setMolarityError(null);
    const val = parseFloat(inputMolarity);
    const result = evaluateUnknownSubmission(activeSampleId, val, currentDispensedVolume);
    setEvaluation(result);
    if (onSubmitResult) {
      onSubmitResult(result);
    }
  };

  const handleQuickFillFromTitre = () => {
    setInputMolarity(formulaSuggestedMolarity);
    setMolarityError(null);
  };

  const handleResetForNewAttempt = () => {
    setEvaluation(null);
    setInputMolarity('');
    setMolarityError(null);
    setHasBlurredInput(false);
    onApplySampleToLab(activeSampleId);
  };

  if (!isOpen) return null;

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="unknown-sample-modal-title"
      className="w-[calc(100vw-2rem)] max-w-xl"
    >
      <div
        className="w-full bg-[#f5f2e9] border-[2.5px] border-neutral-900 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        style={{
          boxShadow: '0 24px 48px -12px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.15)',
        }}
      >
          {/* Top Title Bar */}
          <div className="bg-[#141416] px-4 py-3 flex items-center justify-between border-b border-neutral-800 text-neutral-200">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-amber-400" strokeWidth={2} absoluteStrokeWidth />
              <h2 id="unknown-sample-modal-title" className="font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
                PRACTICAL EXAM // UNKNOWN ACID QUANTITATION
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 hover:bg-neutral-800 rounded text-neutral-400 hover:text-white transition-colors"
              aria-label="Close unknown acid quantitation modal"
            >
              <X className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
            </button>
          </div>

          <div className="p-5 overflow-y-auto overscroll-contain space-y-5 text-neutral-900 font-sans">
            {/* 1. Sample Selection Tabs: Sample A / Sample B / Sample C */}
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-600 mb-2 flex items-center justify-between">
                <span>1. SELECT TEST SAMPLE</span>
                <span className="text-neutral-500 font-normal">SIMULATED ALIQUOT: 25.00 mL</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['sample_a', 'sample_b', 'sample_c'] as UnknownSampleId[]).map((id) => {
                  const s = UNKNOWN_SAMPLES[id];
                  const isSelected = activeSampleId === id;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        onSelectSample(id);
                        setEvaluation(null);
                        setInputMolarity('');
                      }}
                      className={`p-2.5 rounded-lg border-2 text-left transition-all ${
                        isSelected
                          ? 'border-neutral-900 bg-[#eae5d8] shadow-md ring-1 ring-neutral-900'
                          : 'border-[#cdc7b5] bg-[#faf8f2] hover:bg-[#eae5d8]/70 hover:border-neutral-600'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono font-bold text-xs text-neutral-950">{s.name}</span>
                        {isSelected && <span className="w-2 h-2 rounded-full bg-amber-500" />}
                      </div>
                      <div className="text-[10px] font-mono text-neutral-600 truncate">
                        {s.acidFormula} · {s.isWeakAcid ? 'Weak' : 'Strong'}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Sample Detail Banner */}
              <div className="mt-2.5 p-3 rounded-lg border border-[#ded8c7] bg-[#ede7d8] text-xs font-mono space-y-1">
                <div className="flex items-center justify-between font-bold text-neutral-900">
                  <span>{currentSample.displayName}</span>
                  <span className="text-[10px] text-neutral-600 font-normal">
                    {currentSample.acidName} ({currentSample.acidFormula})
                  </span>
                </div>
                <p className="text-[11px] text-neutral-700 font-sans leading-relaxed">
                  {currentSample.description}
                </p>
              </div>
            </div>

            {/* 2. Titration Progress & Formula Assistant */}
            <div className="p-3.5 rounded-lg border border-neutral-300 bg-white/70 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                <span className="text-neutral-600 font-bold uppercase text-[10px]">CURRENT TITRE READING:</span>
                <span className="font-extrabold text-neutral-950 bg-[#eae5d8] px-2 py-0.5 rounded border border-[#cdc7b5] text-sm">
                  {currentDispensedVolume.toFixed(2)} mL
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-neutral-600">
                <span>Standard Titrant:</span>
                <span className="font-bold text-neutral-900">0.100 M NaOH</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-neutral-600">
                <span>Analyte Pipette Aliquot:</span>
                <span className="font-bold text-neutral-900">25.00 mL Unknown</span>
              </div>

              {/* Collapsible Stoichiometric Calculation Helper */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowFormulaHelp(!showFormulaHelp)}
                  className="flex items-center gap-1.5 text-[11px] text-orange-700 font-semibold hover:underline"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>{showFormulaHelp ? 'Hide stoichiometric formula' : 'View titration formula & method'}</span>
                </button>

                {showFormulaHelp && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-2 p-2.5 bg-[#faf8f2] rounded border border-neutral-300 text-[11px] font-mono space-y-1.5 text-neutral-800"
                  >
                    <div className="font-bold text-neutral-900">Equivalence Reaction: C₁·V₁ = C₂·V₂</div>
                    <div className="text-neutral-700">
                      C<sub>acid</sub> = (C<sub>NaOH</sub> × V<sub>titre</sub>) ÷ V<sub>aliquot</sub>
                    </div>
                    <div className="text-[10px] text-neutral-500 pt-1">
                      Example with {currentDispensedVolume.toFixed(2)} mL titre: (0.100 M ×{' '}
                      {currentDispensedVolume.toFixed(2)}) ÷ 25.00 ={' '}
                      <span className="font-bold text-neutral-900">{formulaSuggestedMolarity} M</span>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>

            {/* 3. Quantitative Molarity Submission Form */}
            {!evaluation ? (
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="unknown-molarity-input"
                    className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-800"
                  >
                    Enter Calculated Analyte Concentration (M):
                  </label>
                  <span id="unknown-molarity-hint" className="block text-[10.5px] font-mono text-neutral-600">
                    Range: 0.001 – 2.000 mol/L (e.g. 0.0840)
                  </span>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        ref={molarityInputRef}
                        id="unknown-molarity-input"
                        type="number"
                        step="0.0001"
                        min="0.001"
                        max="2.000"
                        required
                        value={inputMolarity}
                        aria-invalid={molarityError ? 'true' : 'false'}
                        aria-describedby={
                          molarityError
                            ? 'unknown-molarity-hint unknown-molarity-error'
                            : 'unknown-molarity-hint'
                        }
                        onBlur={() => {
                          setHasBlurredInput(true);
                          if (inputMolarity.trim()) {
                            setMolarityError(validateMolarity(inputMolarity));
                          }
                        }}
                        onChange={(e) => {
                          const next = e.target.value;
                          setInputMolarity(next);
                          if (hasBlurredInput || molarityError) {
                            setMolarityError(validateMolarity(next));
                          }
                        }}
                        placeholder="e.g. 0.0840"
                        className={`lab-input w-full ps-3 pe-20 py-2 bg-white border-2 border-neutral-900 rounded-lg font-mono text-sm font-bold text-neutral-950 focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                          molarityError ? 'user-invalid-fallback' : ''
                        }`}
                      />
                      <span className="absolute end-3 top-2.5 text-xs font-mono font-bold text-neutral-500">
                        mol/L (M)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleQuickFillFromTitre}
                      disabled={currentDispensedVolume <= 0.1}
                      className="px-3 py-2 rounded-lg border border-neutral-400 bg-[#eae5d8] text-xs font-mono font-bold hover:bg-[#dfd9ca] disabled:opacity-40 transition-colors"
                      title="Calculate directly from current physical titre"
                    >
                      Fill from titre
                    </button>
                  </div>
                  <div
                    id="unknown-molarity-error"
                    aria-live="polite"
                    className={`text-[11px] font-mono text-red-700 flex items-center gap-1.5 ${
                      molarityError ? 'pt-0.5' : 'visually-hidden'
                    }`}
                  >
                    {molarityError && (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{molarityError}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 bg-neutral-950 hover:bg-neutral-800 text-white rounded-lg font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all hover:scale-[1.01]"
                  >
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>Submit & audit accuracy</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onApplySampleToLab(activeSampleId);
                      onClose();
                    }}
                    className="py-2.5 px-3 bg-[#ede7d8] hover:bg-[#dfd9ca] text-neutral-800 rounded-lg font-mono text-xs border border-[#cdc7b5] transition-colors"
                    title="Load this sample into the flask to start titrating"
                  >
                    Load into flask
                  </button>
                </div>
              </form>
            ) : (
              /* 4. Submission Audit & Letter Grade Results */
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 rounded-2xl border-2 border-neutral-900 bg-[#ede7d8] space-y-4 shadow-inner"
              >
                {/* Grade Badge Header */}
                <div className="flex items-center justify-between border-b border-[#cdc7b5] pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-lg bg-neutral-950 text-amber-400 border border-neutral-800 flex items-center justify-center font-mono font-extrabold text-xl shadow">
                      {evaluation.letterGrade}
                    </div>
                    <div>
                      <div className="font-mono text-xs font-bold text-neutral-950 uppercase">
                        {evaluation.gradeTitle}
                      </div>
                      <div className="text-[11px] text-neutral-600 font-mono">
                        Score: <span className="font-bold text-neutral-900">{evaluation.scoreOutOf100}/100</span> ·{' '}
                        {evaluation.isWithinGradingBand ? 'Within challenge grading band' : 'Outside challenge grading band'}
                      </div>
                    </div>
                  </div>

                  <div className="text-end font-mono text-xs">
                    <div className="text-[10px] text-neutral-500 uppercase">RELATIVE ERROR</div>
                    <div
                      className={`text-sm font-extrabold ${
                        evaluation.relativeErrorPercent <= 1.5 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {evaluation.relativeErrorPercent.toFixed(2)}%
                    </div>
                  </div>
                </div>

                {/* Quantitative Comparison Matrix */}
                <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-white/70 p-3 rounded-lg border border-neutral-300">
                  <div>
                    <span className="text-[10px] text-neutral-500 block">TRUE CONCENTRATION:</span>
                    <span className="font-extrabold text-neutral-950 text-sm">
                      {evaluation.trueConcentrationM.toFixed(4)} M
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-500 block">SUBMITTED VALUE:</span>
                    <span className="font-extrabold text-neutral-950 text-sm">
                      {evaluation.submittedConcentrationM.toFixed(4)} M
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-neutral-200">
                    <span className="text-[10px] text-neutral-500 block">EXPERIMENTAL TITRE:</span>
                    <span className="font-bold text-neutral-800">
                      {evaluation.simulatedDispensedVolumeMl.toFixed(2)} mL
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-neutral-200">
                    <span className="text-[10px] text-neutral-500 block">ABSOLUTE DIFFERENCE:</span>
                    <span className="font-bold text-neutral-800">
                      ±{evaluation.absoluteErrorM.toFixed(4)} M
                    </span>
                  </div>
                </div>

                {/* Analytical Qualitative Feedback */}
                <div className="text-xs font-sans leading-relaxed text-neutral-800 bg-[#faf8f2] p-3 rounded-lg border border-[#cdc7b5]">
                  <p>{evaluation.feedbackText}</p>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={handleResetForNewAttempt}
                    className="flex-1 py-2 px-3 bg-neutral-950 hover:bg-neutral-800 text-white rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Try another titration</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2 px-4 bg-[#eae5d8] hover:bg-[#dfd9ca] text-neutral-800 rounded-lg font-mono text-xs font-bold border border-[#cdc7b5] transition-colors"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            )}
          </div>
      </div>
    </ModalDialog>
  );
};

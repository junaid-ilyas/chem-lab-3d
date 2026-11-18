import React, { useRef, useState } from 'react';
import {
  BinaryMixtureId,
  DistillationEvaluationResult,
  DistillationState,
  UnknownDistillationId,
} from '../../types/distillation';
import { BINARY_MIXTURES } from '../../services/distillationChemistry';
import {
  UNKNOWN_DISTILLATIONS,
  evaluateUnknownDistillation,
} from '../../services/unknownDistillations';
import {
  downloadTextReport,
  generateDistillationReportTxt,
} from '../../services/dataExport';
import { audioEngine } from '../../services/audioEngine';
import { Award, CheckCircle2, AlertCircle, X, FlaskConical, FileDown } from 'lucide-react';
import { ModalDialog } from '../ModalDialog';

interface UnknownDistillationModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSampleId: UnknownDistillationId;
  distillationState: DistillationState;
  onSelectSample: (id: UnknownDistillationId) => void;
  onApplySampleToLab: (id: UnknownDistillationId) => void;
  onEvaluationComplete: (res: DistillationEvaluationResult) => void;
}

export const UnknownDistillationModal: React.FC<UnknownDistillationModalProps> = ({
  isOpen,
  onClose,
  activeSampleId,
  distillationState,
  onSelectSample,
  onApplySampleToLab,
  onEvaluationComplete,
}) => {
  const sample = UNKNOWN_DISTILLATIONS[activeSampleId];
  const [guessedMixtureId, setGuessedMixtureId] = useState<BinaryMixtureId>('acetone_water');
  const [guessedVolatilePct, setGuessedVolatilePct] = useState<string>('50');
  const [evaluation, setEvaluation] = useState<DistillationEvaluationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasBlurredPct, setHasBlurredPct] = useState<boolean>(false);
  const pctInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const validatePct = (raw: string): string | null => {
    const numericPct = Number(raw);
    if (!raw.trim() || !Number.isFinite(numericPct) || numericPct < 1 || numericPct > 99) {
      return 'Error: Enter an estimated volatile mole percentage between 1 and 99%.';
    }
    return null;
  };

  const handleSelectTab = (id: UnknownDistillationId) => {
    onSelectSample(id);
    setEvaluation(null);
    setErrorMsg(null);
    setHasBlurredPct(false);
    audioEngine.playStopcockClick();
  };

  const handleApply = () => {
    audioEngine.playGlassClink();
    onApplySampleToLab(activeSampleId);
    setEvaluation(null);
    setErrorMsg(null);
    setHasBlurredPct(false);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHasBlurredPct(true);
    const err = validatePct(guessedVolatilePct);
    if (err) {
      setErrorMsg(err);
      pctInputRef.current?.focus();
      return;
    }
    const numericPct = Number(guessedVolatilePct);
    setErrorMsg(null);
    const result = evaluateUnknownDistillation(
      activeSampleId,
      guessedMixtureId,
      numericPct,
      distillationState
    );
    setEvaluation(result);
    onEvaluationComplete(result);
    if (result.passed) {
      audioEngine.playSuccessChime();
    } else {
      audioEngine.playStopcockClick();
    }
  };

  const handleExportTxt = () => {
    if (!evaluation) return;
    audioEngine.playSuccessChime();
    const report = generateDistillationReportTxt({
      sampleCode: sample.code,
      sampleTitle: sample.displayName,
      guessedMixtureName: BINARY_MIXTURES[guessedMixtureId].name,
      guessedVolatilePct: Number(guessedVolatilePct),
      evaluation,
      state: distillationState,
    });
    downloadTextReport(`chemlab_${sample.code.toLowerCase()}_distillation_report.txt`, report);
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="unknown-distillation-modal-title"
      className="w-[calc(100vw-2rem)] max-w-2xl"
    >
      <div className="bg-[#f5f2e9] border-2 border-neutral-900 rounded-xl shadow-2xl w-full overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="bg-[#141416] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-4 h-4 text-amber-400" />
            <div>
              <h2 id="unknown-distillation-modal-title" className="font-mono font-bold text-sm tracking-wide">
                UNKNOWN DISTILLATION PRACTICAL EXAMINATION
              </h2>
              <p className="text-[10px] font-mono text-neutral-400">
                Rubric: Binary Pair ID (40 pts) · Initial Feed mol% (35 pts) · Heart Cut Purity (25 pts)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close unknown distillation modal"
            className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-neutral-900">
          {/* Specimen Selector */}
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(UNKNOWN_DISTILLATIONS) as UnknownDistillationId[]).map((id) => {
              const item = UNKNOWN_DISTILLATIONS[id];
              return (
                <button
                  key={id}
                  onClick={() => handleSelectTab(id)}
                  className={`p-2.5 rounded-lg border text-left font-mono transition-colors cursor-pointer ${
                    activeSampleId === id
                      ? 'bg-[#141416] text-white border-[#141416]'
                      : 'bg-[#eae5d8] hover:bg-[#ded8c7] text-neutral-800 border-[#cdc7b5]'
                  }`}
                >
                  <div className="font-bold text-xs">{item.code}</div>
                  <div className="text-[10px] opacity-80 truncate">{item.displayName}</div>
                </button>
              );
            })}
          </div>

          <div className="bg-[#eae5d8] border border-[#cdc7b5] rounded-lg p-3 flex items-center justify-between gap-3">
            <div className="text-xs font-mono text-neutral-700 leading-snug">
              <span className="font-bold text-neutral-900 block mb-0.5">{sample.displayName}</span>
              <span>Analytical Clue: {sample.hint}</span>
            </div>
            <button
              type="button"
              onClick={handleApply}
              className="px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-mono text-xs font-bold shrink-0 cursor-pointer"
            >
              Charge {sample.code} to Pot
            </button>
          </div>

          {/* Submission Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <div>
              <label className="block text-[11px] font-mono font-bold uppercase text-neutral-600 mb-1.5">
                1. Identify Binary Liquid Pair (40 pts)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(BINARY_MIXTURES) as BinaryMixtureId[]).map((id) => {
                  const mix = BINARY_MIXTURES[id];
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => setGuessedMixtureId(id)}
                      className={`p-2 rounded border text-left font-mono text-xs cursor-pointer ${
                        guessedMixtureId === id
                          ? 'bg-[#141416] text-white border-[#141416]'
                          : 'bg-white hover:bg-[#eae5d8] text-neutral-900 border-[#cdc7b5]'
                      }`}
                    >
                      <div className="font-bold">{mix.name}</div>
                      <div className="text-[10px] opacity-75">
                        {mix.volatile.bpC.toFixed(1)}°C / {mix.lessVolatile.bpC.toFixed(1)}°C
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="distillation-mole-pct-input"
                className="block text-[11px] font-mono font-bold uppercase text-neutral-600 mb-0.5"
              >
                2. Estimate Initial Volatile Component Mole % (35 pts)
              </label>
              <span id="distillation-mole-pct-hint" className="block text-[10px] font-mono text-neutral-500 mb-1.5">
                Integer or decimal between 1 and 99 mol%
              </span>
              <div className="flex items-center gap-3">
                <input
                  ref={pctInputRef}
                  id="distillation-mole-pct-input"
                  type="number"
                  min={1}
                  max={99}
                  step={1}
                  required
                  value={guessedVolatilePct}
                  aria-invalid={errorMsg ? 'true' : 'false'}
                  aria-describedby={
                    errorMsg
                      ? 'distillation-mole-pct-hint distillation-mole-pct-error'
                      : 'distillation-mole-pct-hint'
                  }
                  onBlur={() => {
                    setHasBlurredPct(true);
                    setErrorMsg(validatePct(guessedVolatilePct));
                  }}
                  onChange={(e) => {
                    const next = e.target.value;
                    setGuessedVolatilePct(next);
                    if (hasBlurredPct || errorMsg) {
                      setErrorMsg(validatePct(next));
                    }
                  }}
                  className={`lab-input w-36 px-3 py-2 rounded border border-neutral-400 bg-white font-mono text-sm font-bold text-neutral-900 tabular-nums ${
                    errorMsg ? 'user-invalid-fallback' : ''
                  }`}
                />
                <span className="text-xs font-mono text-neutral-600">
                  mol% (Current total distilled: {distillationState.totalDistilledMl.toFixed(1)} mL · Heart cut: {distillationState.receivers.heart.volumeMl.toFixed(1)} mL)
                </span>
              </div>
            </div>

            <div
              id="distillation-mole-pct-error"
              aria-live="polite"
              className={
                errorMsg
                  ? 'text-xs font-mono text-red-700 bg-red-50 border border-red-300 rounded px-3 py-2 flex items-center gap-1.5'
                  : 'visually-hidden'
              }
            >
              {errorMsg && (
                <>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#141416] hover:bg-neutral-800 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4 text-amber-400" />
              <span>Grade Unknown Distillation &amp; Separation Yield</span>
            </button>
          </form>

          {/* Evaluation Output */}
          {evaluation && (
            <div
              className={`rounded-lg border-2 p-4 space-y-2.5 font-mono ${
                evaluation.passed
                  ? 'bg-emerald-50 border-emerald-700 text-emerald-950'
                  : 'bg-amber-50 border-amber-700 text-amber-950'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm">
                  {evaluation.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                  )}
                  <span>
                    Score: {evaluation.score}/100 — {evaluation.grade}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleExportTxt}
                  className="px-3 py-1.5 bg-[#141416] hover:bg-neutral-800 text-white rounded text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export Forensic Report (.TXT)</span>
                </button>
              </div>
              <p className="text-xs leading-relaxed">{evaluation.feedback}</p>
              <p className="text-[11px] opacity-85 border-t border-black/15 pt-2">
                {evaluation.techniqueAudit}
              </p>
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};

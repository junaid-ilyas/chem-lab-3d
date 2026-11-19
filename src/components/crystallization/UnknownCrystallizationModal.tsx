import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ModalDialog } from '../ModalDialog';
import {
  X,
  AlertTriangle,
  FlaskConical,
  RotateCcw,
  ChevronRight,
  ShieldCheck,
  FileCheck2,
  Thermometer,
  Sparkles,
} from 'lucide-react';
import { CrystallizationSolute, CrystallizationState } from '../../types/crystallization';
import { SOLUTE_PROFILES } from '../../services/crystallizationChemistry';
import {
  UNKNOWN_CRYSTALLIZATIONS,
  UnknownCrystallizationId,
  UnknownCrystallizationEvaluation,
  evaluateUnknownCrystallization,
} from '../../services/unknownCrystallizations';
import { audioEngine } from '../../services/audioEngine';

interface UnknownCrystallizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSampleId: UnknownCrystallizationId;
  isUnknownMode: boolean;
  state: CrystallizationState;
  onSelectSample: (sampleId: UnknownCrystallizationId) => void;
  onLoadSampleToBench: (sampleId: UnknownCrystallizationId) => void;
  onExitUnknownMode: () => void;
}

const SOLUTE_CHOICES: Array<{
  id: CrystallizationSolute;
  name: string;
  formula: string;
  habit: string;
}> = [
  {
    id: 'copper_sulfate',
    name: 'Copper(II) Sulfate Pentahydrate',
    formula: 'CuSO₄·5H₂O',
    habit: 'Triclinic Prismatic Gems',
  },
  {
    id: 'potassium_nitrate',
    name: 'Potassium Nitrate',
    formula: 'KNO₃',
    habit: 'Orthorhombic Prism Clusters',
  },
  {
    id: 'benzoic_acid',
    name: 'Benzoic Acid',
    formula: 'C₆H₅COOH',
    habit: 'Acicular White Needles',
  },
  {
    id: 'potassium_alum',
    name: 'Potassium Alum',
    formula: 'KAl(SO₄)₂·12H₂O',
    habit: 'Octahedral Bipyramidal Gems',
  },
];

export const UnknownCrystallizationModal: React.FC<UnknownCrystallizationModalProps> = ({
  isOpen,
  onClose,
  activeSampleId,
  isUnknownMode,
  state,
  onSelectSample,
  onLoadSampleToBench,
  onExitUnknownMode,
}) => {
  const currentSample = UNKNOWN_CRYSTALLIZATIONS[activeSampleId];

  const [selectedSolute, setSelectedSolute] = useState<CrystallizationSolute | null>(null);
  const [observedHabit, setObservedHabit] = useState<string>('');
  const [observedMeltingCue, setObservedMeltingCue] = useState<string>('');
  const [evaluation, setEvaluation] = useState<UnknownCrystallizationEvaluation | null>(null);

  const collectedMassG =
    state.collectedCrystalMassG > 0 ? state.collectedCrystalMassG : state.crystallizedMassG;

  const handleSelectSampleTab = (id: UnknownCrystallizationId) => {
    onSelectSample(id);
    setEvaluation(null);
    setSelectedSolute(null);
    setObservedHabit('');
    setObservedMeltingCue('');
    audioEngine.playStopcockClick();
  };

  const handleLoadToBench = () => {
    onLoadSampleToBench(activeSampleId);
    setEvaluation(null);
    audioEngine.playLiquidDip();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSolute) return;

    const result = evaluateUnknownCrystallization(
      activeSampleId,
      selectedSolute,
      state,
      observedHabit,
      observedMeltingCue
    );
    setEvaluation(result);
    if (result.passed) {
      audioEngine.playSuccessChime();
    } else {
      audioEngine.playStopcockClick();
    }
  };

  const handleRetest = () => {
    setEvaluation(null);
    setSelectedSolute(null);
  };

  if (!isOpen) return null;

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="unknown-cryst-modal-title"
      className="w-[calc(100vw-2rem)] max-w-2xl"
    >
      <div className="bg-[#ede8dc] border-2 border-[#cdc7b5] rounded-xl shadow-2xl w-full overflow-hidden flex flex-col max-h-[92dvh]">
        {/* 1. Modal Header */}
        <div className="bg-[#141416] text-white px-5 py-3.5 flex items-center justify-between border-b border-neutral-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="unknown-cryst-modal-title"
                className="text-sm font-mono font-bold tracking-wider uppercase text-amber-300"
              >
                Unknown Impure Sample Recrystallization Exam
              </h2>
              <p className="text-[10px] font-mono text-neutral-400 uppercase">
                Module 03 · Blind Purification, Identification &amp; Yield Practical
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close unknown crystallization exam modal"
            className="p-1.5 rounded-md hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2. Blind Sample Selection Tabs */}
        <div className="flex items-center justify-between gap-2 px-5 py-2.5 bg-[#ded8c7] border-b border-[#cdc7b5] overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5">
            {(Object.keys(UNKNOWN_CRYSTALLIZATIONS) as UnknownCrystallizationId[]).map(
              (sampleKey) => {
                const s = UNKNOWN_CRYSTALLIZATIONS[sampleKey];
                const isCurrent = activeSampleId === sampleKey;
                return (
                  <button
                    key={sampleKey}
                    type="button"
                    onClick={() => handleSelectSampleTab(sampleKey)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition-all border shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isCurrent
                        ? 'bg-[#141416] text-amber-300 border-neutral-900 shadow-sm'
                        : 'bg-[#ede8dc] hover:bg-[#f5f2e9] text-neutral-700 border-[#cdc7b5]'
                    }`}
                  >
                    <span>{s.code}</span>
                  </button>
                );
              }
            )}
          </div>

          {isUnknownMode && (
            <button
              type="button"
              onClick={() => {
                onExitUnknownMode();
                setEvaluation(null);
                onClose();
              }}
              className="px-2.5 py-1 rounded-md bg-[#ede8dc] hover:bg-white text-neutral-700 border border-[#cdc7b5] font-mono text-[10px] font-bold uppercase cursor-pointer shrink-0"
            >
              Exit Exam Mode
            </button>
          )}
        </div>

        {/* 3. Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Active Blind Sample Dossier Card */}
          <div className="bg-[#f5f2e9] technical-border rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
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
                type="button"
                onClick={handleLoadToBench}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-mono text-[11px] font-bold rounded-lg shadow-sm transition-all shrink-0 flex items-center gap-1 cursor-pointer"
                title="Load this blind crude solid into the recrystallization beaker"
              >
                <span>Load into Beaker</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Live Bench Telemetry Strip */}
            <div className="pt-2 border-t border-[#ded8c7] grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono text-neutral-700">
              <div>
                <span className="text-neutral-500 block">CRUDE CHARGE</span>
                <span className="font-bold">{currentSample.crudeMassG.toFixed(1)} g</span>
              </div>
              <div>
                <span className="text-neutral-500 block">BENCH TEMP</span>
                <span className="font-bold">{state.temperatureC.toFixed(1)} °C</span>
              </div>
              <div>
                <span className="text-neutral-500 block">CRYSTALS RECOVERED</span>
                <span className="font-bold text-emerald-700">{collectedMassG.toFixed(2)} g</span>
              </div>
              <div>
                <span className="text-neutral-500 block">FILTRATION</span>
                <span className="font-bold uppercase">
                  {state.filtrationStatus === 'filtered'
                    ? state.hasColdWash
                      ? 'Filtered + Washed'
                      : 'Filtered'
                    : state.filtrationStatus}
                </span>
              </div>
            </div>
          </div>

          {/* Evaluation Results Dossier OR Submission Form */}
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
                      Graded Recrystallization Dossier
                    </div>
                    <div className="text-[10px] font-mono text-neutral-400">
                      Designation:{' '}
                      <span className="text-amber-400 font-bold">{evaluation.grade}</span>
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

              {/* 50 / 30 / 20 Rubric Breakdown */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                <div
                  className={`p-2 rounded-lg border ${
                    evaluation.identificationCorrect
                      ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                      : 'bg-red-950/70 border-red-500/60 text-red-300'
                  }`}
                >
                  <div className="text-[9px] uppercase tracking-wider text-neutral-400">
                    Identity (50 pts)
                  </div>
                  <div className="font-bold mt-0.5">
                    {evaluation.identificationScore} / 50
                  </div>
                </div>

                <div
                  className={`p-2 rounded-lg border ${
                    evaluation.purityScore >= 22
                      ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                      : 'bg-amber-950/70 border-amber-500/60 text-amber-300'
                  }`}
                >
                  <div className="text-[9px] uppercase tracking-wider text-neutral-400">
                    Purity (30 pts)
                  </div>
                  <div className="font-bold mt-0.5">
                    {evaluation.purityScore} / 30 ({evaluation.achievedPurityPct.toFixed(1)}%)
                  </div>
                </div>

                <div
                  className={`p-2 rounded-lg border ${
                    evaluation.yieldScore >= 14
                      ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                      : 'bg-amber-950/70 border-amber-500/60 text-amber-300'
                  }`}
                >
                  <div className="text-[9px] uppercase tracking-wider text-neutral-400">
                    Yield (20 pts)
                  </div>
                  <div className="font-bold mt-0.5">
                    {evaluation.yieldScore} / 20 ({evaluation.actualRecoveryPct.toFixed(1)}%)
                  </div>
                </div>
              </div>

              {/* True Identity & Thermal Verification */}
              <div className="p-3 bg-neutral-900 rounded-lg border border-neutral-800 space-y-1.5 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">True Compound Identity:</span>
                  <span className="font-bold text-emerald-400">
                    {evaluation.trueSoluteName} ({evaluation.trueFormula})
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-400">True Crystal Habit:</span>
                  <span className="text-neutral-200">{evaluation.trueCrystalHabit}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-400">Melting Point (Lit. / Obs.):</span>
                  <span className="text-amber-300 font-bold">
                    {evaluation.trueMeltingPointC.toFixed(1)} °C /{' '}
                    {evaluation.observedMeltingPointC > 0
                      ? `${evaluation.observedMeltingPointC.toFixed(1)} °C`
                      : 'N/A'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-400">Recorded Habit / Thermal Cues:</span>
                  <span className="text-neutral-300 text-right max-w-[60%] truncate">
                    {evaluation.observedHabitNote} · {evaluation.observedMeltingCueNote}
                  </span>
                </div>
                <p className="text-[10.5px] text-neutral-300 leading-relaxed pt-1.5 border-t border-neutral-800">
                  {evaluation.feedback}
                </p>
              </div>

              {/* Technique Audit */}
              <div className="space-y-1">
                <div className="text-[9px] font-mono uppercase tracking-wider text-neutral-400 font-bold">
                  Purification Technique Audit:
                </div>
                {evaluation.techniqueFeedback.map((line, idx) => (
                  <div
                    key={idx}
                    className="text-[10.5px] font-mono text-neutral-200 bg-black/40 px-2.5 py-1 rounded border border-neutral-800"
                  >
                    {line}
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={handleRetest}
                  className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retest Diagnosis</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold transition-colors cursor-pointer"
                >
                  Return to Bench
                </button>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* 1. Solute Identification */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-neutral-700 font-bold flex items-center justify-between">
                  <span>1. Select Identified Pure Solute (50 pts):</span>
                  {selectedSolute && (
                    <span className="text-amber-800 font-bold">
                      {SOLUTE_PROFILES[selectedSolute].formula}
                    </span>
                  )}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SOLUTE_CHOICES.map((choice) => {
                    const isSelected = selectedSolute === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => {
                          setSelectedSolute(choice.id);
                          audioEngine.playStopcockClick();
                        }}
                        className={`p-2.5 rounded-lg text-left font-mono border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#141416] text-amber-300 border-neutral-900 shadow-md font-bold'
                            : 'bg-white hover:bg-neutral-50 text-neutral-800 border-[#cdc7b5]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{choice.name}</span>
                          <span className={isSelected ? 'text-amber-400' : 'text-neutral-500'}>
                            {choice.formula}
                          </span>
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 ${
                            isSelected ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        >
                          Habit: {choice.habit}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Observed Crystal Habit */}
              <div className="space-y-1.5">
                <label
                  htmlFor="unknown-cryst-habit"
                  className="text-[11px] font-mono uppercase tracking-wider text-neutral-700 font-bold flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-sky-700" />
                  <span>2. Observed Crystal Habit &amp; Color:</span>
                </label>
                <input
                  id="unknown-cryst-habit"
                  type="text"
                  value={observedHabit}
                  onChange={(e) => setObservedHabit(e.target.value)}
                  placeholder="e.g., Deep blue triclinic prisms, white acicular needles, orthorhombic clusters..."
                  className="w-full px-3 py-2 bg-white border-2 border-[#cdc7b5] rounded-lg text-xs font-mono text-neutral-900 focus:outline-none focus:border-neutral-900"
                />
              </div>

              {/* 3. Observed Melting Point / Thermal Cues */}
              <div className="space-y-1.5">
                <label
                  htmlFor="unknown-cryst-mp"
                  className="text-[11px] font-mono uppercase tracking-wider text-neutral-700 font-bold flex items-center gap-1.5"
                >
                  <Thermometer className="w-3.5 h-3.5 text-amber-700" />
                  <span>3. Observed Melting Point / Thermal Cues:</span>
                </label>
                <input
                  id="unknown-cryst-mp"
                  type="text"
                  value={observedMeltingCue}
                  onChange={(e) => setObservedMeltingCue(e.target.value)}
                  placeholder="e.g., ~110 °C dehydration, ~122 °C sharp melt, ~334 °C high melt..."
                  className="w-full px-3 py-2 bg-white border-2 border-[#cdc7b5] rounded-lg text-xs font-mono text-neutral-900 focus:outline-none focus:border-neutral-900"
                />
              </div>

              {/* Submit Action */}
              <div className="pt-2 flex items-center justify-between border-t border-[#cdc7b5]">
                <div className="text-[10px] font-mono text-neutral-500">
                  {!selectedSolute
                    ? 'Select identified solute to grade (Rubric: 50 ID / 30 Purity / 20 Yield)'
                    : 'Ready to grade identification, purity & practical recovery yield'}
                </div>

                <button
                  type="submit"
                  disabled={!selectedSolute}
                  className={`px-5 py-2.5 rounded-lg font-mono text-xs font-bold tracking-wide flex items-center gap-2 shadow-sm transition-all cursor-pointer ${
                    selectedSolute
                      ? 'bg-[#141416] hover:bg-neutral-800 text-amber-300 border-2 border-neutral-900 active:scale-95'
                      : 'bg-[#ded8c7] text-neutral-400 border border-[#cdc7b5] cursor-not-allowed'
                  }`}
                >
                  <FileCheck2 className="w-4 h-4 text-amber-400" />
                  <span>Submit Evaluation</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};

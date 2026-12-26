import React from 'react';
import { CrystallizationState } from '../../types/crystallization';
import {
  SOLUTE_PROFILES,
  calculateTheoreticalYield,
  evaluateCrystallizationPurity,
} from '../../services/crystallizationChemistry';
import { Award, X, Download } from 'lucide-react';
import {
  generateCrystallizationReportTxt,
  downloadTextReport,
} from '../../services/dataExport';
import { ModalDialog } from '../ModalDialog';

interface CrystallizationDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: CrystallizationState;
}

export const CrystallizationDossierModal: React.FC<CrystallizationDossierModalProps> = ({
  isOpen,
  onClose,
  state,
}) => {
  if (!isOpen) return null;

  const profile = SOLUTE_PROFILES[state.solute];
  const effectiveFinalTempC = Math.min(state.temperatureC, state.minTempReachedC);
  const theoretical = calculateTheoreticalYield(
    state.solute,
    state.crudeMassG,
    profile.initialPurityPct,
    state.solventVolumeMl,
    effectiveFinalTempC
  );

  const actualMassG =
    state.collectedCrystalMassG > 0 ? state.collectedCrystalMassG : state.crystallizedMassG;

  const evaluation = evaluateCrystallizationPurity(
    state.solute,
    state.coolingMode,
    state.hasSeedCrystal,
    state.isHotFiltered,
    actualMassG,
    state.crudeMassG,
    state.hasColdWash,
    state.hotFilterLossG,
    state.solventVolumeMl
  );

  const actualRecoveryPct = (actualMassG / state.crudeMassG) * 100.0;

  const handleExportReport = () => {
    const content = generateCrystallizationReportTxt({
      soluteName: profile.name,
      formula: profile.formula,
      crystalHabit: profile.crystalHabit,
      crudeMassG: state.crudeMassG,
      solventVolumeMl: state.solventVolumeMl,
      effectiveFinalTempC,
      coolingMode: state.coolingMode,
      hasSeedCrystal: state.hasSeedCrystal,
      isHotFiltered: state.isHotFiltered,
      hasColdWash: state.hasColdWash,
      isWeighedOnWatchGlass: state.isWeighedOnWatchGlass,
      hotFilterLossG: state.hotFilterLossG,
      theoreticalMaxCrystalsG: theoretical.theoreticalMaxCrystalsG,
      theoreticalMaxRecoveryPct: theoretical.theoreticalMaxRecoveryPct,
      actualMassG,
      actualRecoveryPct,
      unrecoverableInSolventG: theoretical.unrecoverableInSolventG,
      purityPct: evaluation.purityPct,
      grade: evaluation.grade,
      crystalHabitRating: evaluation.crystalHabitRating,
      meltingPointPureC: profile.meltingPointPureC,
      meltingPointObservedC: evaluation.meltingPointObservedC,
      feedback: evaluation.feedback,
      integrityScore: state.integrityScore,
    });
    downloadTextReport(`crystallization_${state.solute}_certificate.txt`, content);
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="crystallization-dossier-title"
      className="w-[calc(100vw-2rem)] max-w-xl"
    >
      <div className="bg-[#fcfaf2] border-2 border-[#141416] rounded-xl shadow-2xl w-full overflow-hidden text-neutral-900 font-mono">
        {/* Header */}
        <div className="bg-[#141416] text-white p-4 flex items-center justify-between border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <div>
              <h2 id="crystallization-dossier-title" className="text-sm font-bold tracking-wider uppercase">
                CERTIFICATE OF ANALYSIS // RECRYSTALLIZATION DOSSIER
              </h2>
              <div className="text-[10px] text-neutral-400">
                MODULE 03 · THERMODYNAMIC SEPARATION &amp; PURITY AUDIT
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crystallization dossier modal"
            className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Top Grade Banner */}
          <div className="bg-[#ede8dc] border-2 border-[#cdc7b5] p-3.5 rounded-lg flex items-center justify-between">
            <div>
              <div className="text-[10px] text-neutral-500 uppercase font-bold">
                Crystallographic Quality &amp; Separation Score
              </div>
              <div className="text-lg font-bold text-neutral-900 flex items-center gap-2 mt-0.5">
                <span>{evaluation.crystalHabitRating}</span>
              </div>
              <div className="text-xs text-neutral-600 mt-0.5">
                Purity: <span className="font-bold text-emerald-700">{evaluation.purityPct.toFixed(1)}%</span> · Recovery: <span className="font-bold text-sky-700">{actualRecoveryPct.toFixed(1)}%</span>
              </div>
            </div>

            <div className="w-14 h-14 rounded-full bg-[#141416] text-amber-400 font-extrabold text-2xl flex items-center justify-center shadow-md border-2 border-amber-400">
              {evaluation.grade}
            </div>
          </div>

          {/* Quantitative Gravimetric Yield Table */}
          <div className="border border-[#cdc7b5] rounded-lg overflow-hidden bg-white text-xs">
            <div className="bg-[#ede8dc] px-3 py-1.5 font-bold border-b border-[#cdc7b5] text-neutral-800 uppercase text-[10px]">
              Quantitative Gravimetric Balance
            </div>
            <div className="divide-y divide-neutral-200">
              <div className="p-2.5 flex justify-between">
                <span className="text-neutral-600">Initial Crude Solid Charge:</span>
                <span className="font-bold">{state.crudeMassG.toFixed(2)} g</span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span className="text-neutral-600">Theoretical Maximum Pure Yield:</span>
                <span className="font-bold text-sky-800">{theoretical.theoreticalMaxCrystalsG.toFixed(2)} g ({theoretical.theoreticalMaxRecoveryPct.toFixed(1)}%)</span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span className="text-neutral-600">Actual Pure Crystals Recovered:</span>
                <span className="font-bold text-emerald-800">{actualMassG.toFixed(2)} g ({actualRecoveryPct.toFixed(1)}%)</span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span className="text-neutral-600">Solute Lost in Mother Liquor (at {effectiveFinalTempC.toFixed(1)}°C):</span>
                <span className="font-bold text-neutral-500">{theoretical.unrecoverableInSolventG.toFixed(2)} g</span>
              </div>
              {state.hotFilterLossG > 0.1 && (
                <div className="p-2.5 flex justify-between bg-amber-50/70">
                  <span className="text-amber-800">Solute Trapped by Premature Hot Filtration:</span>
                  <span className="font-bold text-amber-800">-{state.hotFilterLossG.toFixed(2)} g</span>
                </div>
              )}
              {!state.isWeighedOnWatchGlass && (
                <div className="p-2.5 text-[10px] text-amber-800 bg-amber-50">
                  Note: Crystal cake has not yet been transferred and weighed on the Watch Glass balance.
                </div>
              )}
            </div>
          </div>

          {/* Physical Analytical Thermal Verification Test */}
          <div className="border border-[#cdc7b5] rounded-lg overflow-hidden bg-white text-xs">
            <div className="bg-[#ede8dc] px-3 py-1.5 font-bold border-b border-[#cdc7b5] text-neutral-800 uppercase text-[10px]">
              {evaluation.verificationMode === 'capillary_mp'
                ? 'Capillary Melting Point Verification'
                : 'Hydrate Thermal Verification & Assay Purity'}
            </div>
            <div className="p-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-neutral-600">
                  {evaluation.verificationMode === 'capillary_mp'
                    ? 'Literature Pure Melting Point:'
                    : 'Literature Transition / Dehydration Temp:'}
                </span>
                <span className="font-bold">{profile.meltingPointPureC.toFixed(1)} °C</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">
                  {evaluation.verificationMode === 'capillary_mp'
                    ? 'Observed Capillary Melting Point:'
                    : 'Observed Thermal Verification Temp:'}
                </span>
                <span className="font-bold text-amber-700">{evaluation.meltingPointObservedC.toFixed(1)} °C</span>
              </div>
              {evaluation.verificationMode === 'hydrate_assay' && (
                <div className="flex justify-between">
                  <span className="text-neutral-600">Gravimetric Assay Purity:</span>
                  <span className="font-bold text-emerald-700">{evaluation.purityPct.toFixed(1)}%</span>
                </div>
              )}
              <p className="text-[10px] text-neutral-500 pt-1 border-t border-neutral-100">
                {evaluation.verificationMode === 'capillary_mp'
                  ? evaluation.purityPct > 96.0
                    ? 'Sharp, narrow capillary melting range matches pure benzoic acid standard.'
                    : 'Colligative melting point depression indicates occluded mother liquor or soluble impurity.'
                  : evaluation.coCrystallizedImpurityG > 0
                  ? `Co-crystallized NaCl (~${evaluation.coCrystallizedImpurityG.toFixed(2)} g) lowered assay purity due to over-evaporation.`
                  : 'Inorganic hydrates/salts are verified by assay purity and thermal dehydration rather than organic capillary ΔTm (insoluble grit does not depress lattice Tm).'}
              </p>
            </div>
          </div>

          {/* Laboratory Feedback Checklist */}
          <div className="bg-[#ede8dc] p-3 rounded-lg space-y-1.5 text-xs">
            <div className="text-[10px] font-bold text-neutral-700 uppercase">
              Analytical Feedback &amp; Technique Audit:
            </div>
            {evaluation.feedback.map((item, idx) => (
              <div key={idx} className="text-neutral-700 flex items-start gap-1.5">
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-[#ede8dc] p-3 border-t border-[#cdc7b5] flex items-center justify-between gap-2">
          <button
            onClick={handleExportReport}
            className="px-3.5 py-2 bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-900 border border-[#cdc7b5] rounded text-xs font-bold font-mono transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Certificate (.TXT)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#141416] hover:bg-neutral-800 text-white rounded text-xs font-bold font-mono transition-colors cursor-pointer"
          >
            Close &amp; Return to Bench
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};

import React from 'react';
import { FlaskConical, FileCheck2, X } from 'lucide-react';
import { ThreeCrystallizationCanvas } from '../../components/crystallization/ThreeCrystallizationCanvas';
import { CrystalMorphologyZoomBox } from '../../components/crystallization/CrystalMorphologyZoomBox';
import { SolubilityCurveChart } from '../../components/crystallization/SolubilityCurveChart';
import { CrystallizationControlBar } from '../../components/crystallization/CrystallizationControlBar';
import { CrystallizationSidebar } from '../../components/crystallization/CrystallizationSidebar';
import { CrystallizationDossierModal } from '../../components/crystallization/CrystallizationDossierModal';
import { UnknownCrystallizationModal } from '../../components/crystallization/UnknownCrystallizationModal';
import { UNKNOWN_CRYSTALLIZATIONS } from '../../services/unknownCrystallizations';
import { useCrystallizationLab } from './useCrystallizationLab';

interface CrystallizationWorkspaceProps {
  lab: ReturnType<typeof useCrystallizationLab>;
  apparatusDrawer?: React.ReactNode;
  rigBanner?: React.ReactNode;
  stagedIds?: string[];
  isRigReady?: boolean;
}

export const CrystallizationWorkspace: React.FC<CrystallizationWorkspaceProps> = ({
  lab,
  apparatusDrawer,
  rigBanner,
  stagedIds,
  isRigReady = true,
}) => {
  const {
    crystallizationState,
    isCrystallizationDossierOpen,
    setIsCrystallizationDossierOpen,
    isUnknownMode,
    activeUnknownCrystId,
    isUnknownModalOpen,
    setIsUnknownModalOpen,
    handleToggleUnknownMode,
    handleSelectUnknownSample,
    beakerAnchor,
    setBeakerAnchor,
    handleSelectCrystallizationSolute,
    handleSetCrystallizationBurner,
    handleAddCrystallizationSolvent,
    handleSetCrystallizationCooling,
    handleAddSeedCrystal,
    handleHotGravityFilter,
    handleStartVacuumFiltration,
    handleWashCrystals,
    handleWeighOnWatchGlass,
    handleResetCrystallization,
  } = lab;

  const activeUnknownSample = UNKNOWN_CRYSTALLIZATIONS[activeUnknownCrystId];

  return (
    <>
      <main className="flex-1 flex overflow-hidden relative">
        {apparatusDrawer}

        <div className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
          {rigBanner}

          {/* Unknown Impure Sample Exam Controls */}
          <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
            {isUnknownMode ? (
              <div className="flex items-center gap-1.5 bg-[#141416]/95 text-white border border-amber-500/50 rounded-lg px-2.5 py-1.5 shadow-lg backdrop-blur-xs">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-[11px] font-mono font-bold text-amber-300 tracking-wide">
                  {activeUnknownSample.code} · {activeUnknownSample.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => setIsUnknownModalOpen(true)}
                  className="ml-1.5 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-[#141416] font-mono text-[10px] font-extrabold uppercase flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <FileCheck2 className="w-3 h-3" />
                  <span>Submit Exam</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleUnknownMode}
                  title="Exit Unknown Sample Exam Mode"
                  aria-label="Exit Unknown Sample Exam Mode"
                  className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsUnknownModalOpen(true)}
                className="px-3 py-1.5 bg-[#141416]/95 hover:bg-neutral-800 text-amber-300 border border-amber-500/40 rounded-lg shadow-md font-mono text-xs font-bold tracking-wide flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                title="Launch blind Unknown Impure Sample Recrystallization Exam"
              >
                <FlaskConical className="w-3.5 h-3.5 text-amber-400" />
                <span>Unknown Sample Exam</span>
              </button>
            )}
          </div>

          <ThreeCrystallizationCanvas
            state={crystallizationState}
            stagedIds={stagedIds}
            onBeakerAnchorUpdate={setBeakerAnchor}
          />

          <CrystalMorphologyZoomBox
            solute={crystallizationState.solute}
            coolingMode={crystallizationState.coolingMode}
            growthProgress={crystallizationState.growthProgress}
            crystallizedMassG={
              crystallizationState.collectedCrystalMassG > 0
                ? crystallizationState.collectedCrystalMassG
                : crystallizationState.crystallizedMassG
            }
            temperatureC={crystallizationState.temperatureC}
            filtrationStatus={crystallizationState.filtrationStatus}
            isWeighedOnWatchGlass={crystallizationState.isWeighedOnWatchGlass}
            hasColdWash={crystallizationState.hasColdWash}
            anchor={beakerAnchor || undefined}
          />

          <div className="absolute top-4 right-4 sm:top-5 sm:right-6 md:right-8 w-72 sm:w-80 z-20 pointer-events-none">
            {isUnknownMode ? (
              <div className="bg-[#141416]/90 text-white border border-amber-500/40 rounded-lg p-3 shadow-lg font-mono pointer-events-auto">
                <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                  Blind Exam Mode · Curve Masked
                </div>
                <p className="text-[10.5px] text-neutral-300 mt-1 leading-snug">
                  Reference solubility curve is hidden during {activeUnknownSample.code}. Observe
                  crystal habit, solution color, and cooling behavior to identify the solute.
                </p>
              </div>
            ) : (
              <SolubilityCurveChart
                solute={crystallizationState.solute}
                currentTempC={crystallizationState.temperatureC}
                currentConcentrationGPer100Ml={
                  (crystallizationState.dissolvedSoluteG /
                    Math.max(1, crystallizationState.solventVolumeMl)) *
                  100
                }
                collapsible={true}
              />
            )}
          </div>
        </div>

        <CrystallizationSidebar
          state={crystallizationState}
          onSelectSolute={handleSelectCrystallizationSolute}
          onHotFilter={() => {
            if (!isRigReady) return;
            handleHotGravityFilter();
          }}
          onOpenDossier={() => setIsCrystallizationDossierOpen(true)}
        />
      </main>

      <div
        className={!isRigReady ? 'opacity-50 pointer-events-none select-none' : undefined}
        aria-disabled={!isRigReady || undefined}
      >
        <CrystallizationControlBar
          state={crystallizationState}
          onSetBurner={(intensity) => {
            if (!isRigReady) return;
            handleSetCrystallizationBurner(intensity);
          }}
          onAddSolvent={(volumeMl) => {
            if (!isRigReady) return;
            handleAddCrystallizationSolvent(volumeMl);
          }}
          onSetCoolingMode={(mode) => {
            if (!isRigReady) return;
            handleSetCrystallizationCooling(mode);
          }}
          onAddSeedCrystal={() => {
            if (!isRigReady) return;
            handleAddSeedCrystal();
          }}
          onStartVacuumFiltration={() => {
            if (!isRigReady) return;
            handleStartVacuumFiltration();
          }}
          onWashCrystals={() => {
            if (!isRigReady) return;
            handleWashCrystals();
          }}
          onWeighOnWatchGlass={() => {
            if (!isRigReady) return;
            handleWeighOnWatchGlass();
          }}
          onReset={handleResetCrystallization}
        />
      </div>

      <CrystallizationDossierModal
        isOpen={isCrystallizationDossierOpen}
        onClose={() => setIsCrystallizationDossierOpen(false)}
        state={crystallizationState}
      />

      <UnknownCrystallizationModal
        isOpen={isUnknownModalOpen}
        onClose={() => setIsUnknownModalOpen(false)}
        activeSampleId={activeUnknownCrystId}
        isUnknownMode={isUnknownMode}
        state={crystallizationState}
        onSelectSample={(sampleId) => handleSelectUnknownSample(sampleId, false)}
        onLoadSampleToBench={(sampleId) => handleSelectUnknownSample(sampleId, true)}
        onExitUnknownMode={handleToggleUnknownMode}
      />
    </>
  );
};

export default CrystallizationWorkspace;

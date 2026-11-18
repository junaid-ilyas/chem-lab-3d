import React from 'react';
import { ThreeCrystallizationCanvas } from '../../components/crystallization/ThreeCrystallizationCanvas';
import { CrystalMorphologyZoomBox } from '../../components/crystallization/CrystalMorphologyZoomBox';
import { SolubilityCurveChart } from '../../components/crystallization/SolubilityCurveChart';
import { CrystallizationControlBar } from '../../components/crystallization/CrystallizationControlBar';
import { CrystallizationSidebar } from '../../components/crystallization/CrystallizationSidebar';
import { CrystallizationDossierModal } from '../../components/crystallization/CrystallizationDossierModal';
import { useCrystallizationLab } from './useCrystallizationLab';

interface CrystallizationWorkspaceProps {
  lab: ReturnType<typeof useCrystallizationLab>;
  apparatusDrawer?: React.ReactNode;
  rigBanner?: React.ReactNode;
  stagedIds?: string[];
}

export const CrystallizationWorkspace: React.FC<CrystallizationWorkspaceProps> = ({
  lab,
  apparatusDrawer,
  rigBanner,
  stagedIds,
}) => {
  const {
    crystallizationState,
    isCrystallizationDossierOpen,
    setIsCrystallizationDossierOpen,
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

  return (
    <>
      <main className="flex-1 flex overflow-hidden relative">
        {apparatusDrawer}

        <div className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
          {rigBanner}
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
          </div>

          <div className="absolute bottom-3 left-4 text-[10px] font-mono text-neutral-600 bg-[#eae5d8]/85 px-2 py-1 rounded border border-[#cdc7b5] pointer-events-none">
            3D Crystallization Viewport: Heat solute on tripod gauze · Cool on bench or ice bath · Filter &amp; weigh on watch glass
          </div>
        </div>

        <CrystallizationSidebar
          state={crystallizationState}
          onSelectSolute={handleSelectCrystallizationSolute}
          onHotFilter={handleHotGravityFilter}
          onOpenDossier={() => setIsCrystallizationDossierOpen(true)}
        />
      </main>

      <CrystallizationControlBar
        state={crystallizationState}
        onSetBurner={handleSetCrystallizationBurner}
        onAddSolvent={handleAddCrystallizationSolvent}
        onSetCoolingMode={handleSetCrystallizationCooling}
        onAddSeedCrystal={handleAddSeedCrystal}
        onStartVacuumFiltration={handleStartVacuumFiltration}
        onWashCrystals={handleWashCrystals}
        onWeighOnWatchGlass={handleWeighOnWatchGlass}
        onReset={handleResetCrystallization}
      />

      <CrystallizationDossierModal
        isOpen={isCrystallizationDossierOpen}
        onClose={() => setIsCrystallizationDossierOpen(false)}
        state={crystallizationState}
      />
    </>
  );
};

export default CrystallizationWorkspace;

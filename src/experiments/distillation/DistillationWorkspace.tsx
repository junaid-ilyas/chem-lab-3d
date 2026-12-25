import React from 'react';
import { ThreeDistillationCanvas } from '../../components/distillation/ThreeDistillationCanvas';
import { DistillationCurveChart } from '../../components/distillation/DistillationCurveChart';
import { RefractometerZoomBox } from '../../components/distillation/RefractometerZoomBox';
import { DistillationSidebar } from '../../components/distillation/DistillationSidebar';
import { DistillationControlBar } from '../../components/distillation/DistillationControlBar';
import { UnknownDistillationModal } from '../../components/distillation/UnknownDistillationModal';
import { UNKNOWN_DISTILLATIONS } from '../../services/unknownDistillations';
import { useDistillationLab } from './useDistillationLab';

interface DistillationWorkspaceProps {
  lab: ReturnType<typeof useDistillationLab>;
  apparatusDrawer?: React.ReactNode;
  rigBanner?: React.ReactNode;
  stagedIds?: string[];
  isRigReady?: boolean;
}

export const DistillationWorkspace: React.FC<DistillationWorkspaceProps> = ({
  lab,
  apparatusDrawer,
  rigBanner,
  stagedIds,
  isRigReady = true,
}) => {
  const {
    distillationState,
    isUnknownDistillationMode,
    activeUnknownDistId,
    setActiveUnknownDistId,
    isUnknownDistModalOpen,
    setIsUnknownDistModalOpen,
    distillationAnchor,
    setDistillationAnchor,
    handleDistillationSelectMixture,
    handleDistillationSelectMode,
    handleDistillationRefluxRatio,
    handleDistillationHeaterPower,
    handleDistillationToggleWater,
    handleDistillationAddChips,
    handleDistillationSelectReceiver,
    handleDistillationReset,
    handleApplyUnknownDistillation,
    handleExportDistillationCsv,
  } = lab;

  return (
    <>
      <main className="flex-1 flex overflow-hidden relative">
        {apparatusDrawer}

        <div className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
          {rigBanner}
          <ThreeDistillationCanvas
            state={distillationState}
            stagedIds={stagedIds}
            onSelectReceiver={(cut) => {
              if (!isRigReady) return;
              handleDistillationSelectReceiver(cut);
            }}
            onReceiverAnchorUpdate={setDistillationAnchor}
          />

          <RefractometerZoomBox
            mixtureId={distillationState.mixtureId}
            instantRefractiveIndex={distillationState.instantRefractiveIndex}
            instantVaporMoleFrac={distillationState.instantVaporMoleFrac}
            condensateFlowRateMlPerSec={distillationState.condensateFlowRateMlPerSec}
            headTempC={distillationState.headTempC}
            isUnknownMode={isUnknownDistillationMode}
            anchor={distillationAnchor || undefined}
          />

          <div className="absolute top-4 right-4 sm:top-5 sm:right-6 md:right-8 w-72 sm:w-80 z-20 pointer-events-none">
            <DistillationCurveChart
              mixtureId={distillationState.mixtureId}
              apparatusMode={distillationState.apparatusMode}
              history={distillationState.history}
              currentDistilledMl={distillationState.totalDistilledMl}
              currentPotTempC={distillationState.potTempC}
              currentHeadTempC={distillationState.headTempC}
              potVolatileMoleFrac={distillationState.potVolatileMoleFrac}
              instantVaporMoleFrac={distillationState.instantVaporMoleFrac}
              isBoiling={distillationState.isBoiling}
              isDrySafeStop={distillationState.isDrySafeStop}
              isUnknownMode={isUnknownDistillationMode}
              unknownCode={UNKNOWN_DISTILLATIONS[activeUnknownDistId].code}
            />
          </div>
        </div>

        <DistillationSidebar
          state={distillationState}
          isUnknownMode={isUnknownDistillationMode}
          activeUnknownCode={UNKNOWN_DISTILLATIONS[activeUnknownDistId].code}
          onSelectMixture={handleDistillationSelectMixture}
          onSelectApparatusMode={handleDistillationSelectMode}
          onChangeRefluxRatio={handleDistillationRefluxRatio}
          onSelectReceiver={(cut) => {
            if (!isRigReady) return;
            handleDistillationSelectReceiver(cut);
          }}
          onOpenUnknownModal={() => setIsUnknownDistModalOpen(true)}
          onExportCsv={handleExportDistillationCsv}
        />
      </main>

      <div
        className={!isRigReady ? 'opacity-50 pointer-events-none select-none' : undefined}
        aria-disabled={!isRigReady || undefined}
      >
        <DistillationControlBar
          state={distillationState}
          onSetHeaterPower={(pct) => {
            if (!isRigReady) return;
            handleDistillationHeaterPower(pct);
          }}
          onToggleCondenserWater={() => {
            if (!isRigReady) return;
            handleDistillationToggleWater();
          }}
          onAddBoilingChips={() => {
            if (!isRigReady) return;
            handleDistillationAddChips();
          }}
          onSelectReceiver={(cut) => {
            if (!isRigReady) return;
            handleDistillationSelectReceiver(cut);
          }}
          onReset={handleDistillationReset}
        />
      </div>

      <UnknownDistillationModal
        isOpen={isUnknownDistModalOpen}
        onClose={() => setIsUnknownDistModalOpen(false)}
        activeSampleId={activeUnknownDistId}
        distillationState={distillationState}
        onSelectSample={(id) => setActiveUnknownDistId(id)}
        onApplySampleToLab={handleApplyUnknownDistillation}
        onEvaluationComplete={() => {}}
      />
    </>
  );
};

export default DistillationWorkspace;

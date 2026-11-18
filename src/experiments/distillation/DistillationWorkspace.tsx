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
}

export const DistillationWorkspace: React.FC<DistillationWorkspaceProps> = ({
  lab,
  apparatusDrawer,
  rigBanner,
  stagedIds,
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
            onSelectReceiver={handleDistillationSelectReceiver}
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

          <div className="absolute bottom-3 left-4 text-[10px] font-mono text-neutral-600 bg-[#eae5d8]/85 px-2 py-1 rounded border border-[#cdc7b5] pointer-events-none">
            3D Distillation Viewport: Orbit with mouse drag · Click receiver flasks to rotate cow adapter
          </div>
        </div>

        <DistillationSidebar
          state={distillationState}
          isUnknownMode={isUnknownDistillationMode}
          activeUnknownCode={UNKNOWN_DISTILLATIONS[activeUnknownDistId].code}
          onSelectMixture={handleDistillationSelectMixture}
          onSelectApparatusMode={handleDistillationSelectMode}
          onSelectReceiver={handleDistillationSelectReceiver}
          onOpenUnknownModal={() => setIsUnknownDistModalOpen(true)}
          onExportCsv={handleExportDistillationCsv}
        />
      </main>

      <DistillationControlBar
        state={distillationState}
        onSetHeaterPower={handleDistillationHeaterPower}
        onToggleCondenserWater={handleDistillationToggleWater}
        onAddBoilingChips={handleDistillationAddChips}
        onSelectReceiver={handleDistillationSelectReceiver}
        onReset={handleDistillationReset}
      />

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

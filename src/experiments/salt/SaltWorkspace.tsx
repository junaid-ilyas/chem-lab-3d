import React, { useRef } from 'react';
import { ThreeSaltCanvas } from '../../components/salt/ThreeSaltCanvas';
import { PrecipitateZoomBox } from '../../components/salt/PrecipitateZoomBox';
import { ReagentCarouselBar } from '../../components/salt/ReagentCarouselBar';
import { SaltSidebar } from '../../components/salt/SaltSidebar';
import { UnknownSaltModal } from '../../components/salt/UnknownSaltModal';
import { UNKNOWN_SALTS } from '../../services/unknownSalts';
import { useSaltAnalysisLab } from './useSaltAnalysisLab';

interface SaltWorkspaceProps {
  lab: ReturnType<typeof useSaltAnalysisLab>;
  apparatusDrawer?: React.ReactNode;
  rigBanner?: React.ReactNode;
  stagedIds?: string[];
  isRigReady?: boolean;
}

export const SaltWorkspace: React.FC<SaltWorkspaceProps> = ({
  lab,
  apparatusDrawer,
  rigBanner,
  stagedIds,
  isRigReady = true,
}) => {
  const {
    saltState,
    activeSaltTube,
    activeTubeAnchor,
    setActiveTubeAnchor,
    isUnknownSaltModalOpen,
    setIsUnknownSaltModalOpen,
    activeUnknownSaltId,
    setActiveUnknownSaltId,
    isUnknownSaltMode,
    isMaskedUnknownActive,
    saltProtocol,
    handleApplyUnknownSaltToLab,
    handleSelectSaltTube,
    handleSelectSaltPreset,
    handleTriggerFlameTest,
    handleFlameTestComplete,
    handleWandCoated,
    handleWandFlameIgnited,
    handleAddSaltReagent,
    handleResetSaltTube,
    handleResetSaltBench,
    handleToggleSaltReagentMode,
    handleRotateSaltAirVane,
  } = lab;
  const canvasRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <main className="flex-1 flex overflow-hidden relative">
        {apparatusDrawer}

        <div ref={canvasRef} className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
          {rigBanner}
          <ThreeSaltCanvas
            saltState={saltState}
            stagedIds={stagedIds}
            onSelectTube={handleSelectSaltTube}
            onActiveTubeAnchorUpdate={setActiveTubeAnchor}
            onWandCoated={(cation, fluidColorHex) => {
              if (!isRigReady) return;
              handleWandCoated(cation, fluidColorHex);
            }}
            onWandFlameIgnited={(cation) => {
              if (!isRigReady) return;
              handleWandFlameIgnited(cation);
            }}
            onFlameTestComplete={handleFlameTestComplete}
          />

          <PrecipitateZoomBox
            precipitate={activeSaltTube.precipitate}
            precipitates={activeSaltTube.precipitates}
            fluidColorHex={activeSaltTube.fluidColorHex}
            tubeLabel={activeSaltTube.label}
            fluidVolumeMl={activeSaltTube.fluidVolumeMl}
            hasEffervescence={activeSaltTube.hasEffervescence}
            effervescenceGas={activeSaltTube.effervescenceGas}
            anchor={activeTubeAnchor || undefined}
            dragContainerRef={canvasRef}
          />
        </div>

        <SaltSidebar
          currentStep={saltProtocol.protocolStep}
          protocolInstruction={saltProtocol.protocolInstruction}
          verificationLedger={saltProtocol.ledger}
          activeSaltCode={saltState.activeSaltCode}
          activeTubeIndex={saltState.activeTubeIndex}
          tubes={saltState.tubes}
          lastReactionNote={saltState.lastReactionNote}
          onSelectSaltPreset={handleSelectSaltPreset}
          onSelectTube={handleSelectSaltTube}
          onResetTube={handleResetSaltTube}
          isUnknownMode={isUnknownSaltMode}
          activeUnknownSaltCode={UNKNOWN_SALTS[activeUnknownSaltId].code}
          onOpenUnknownModal={() => setIsUnknownSaltModalOpen(true)}
        />
      </main>

      <div
        className={!isRigReady ? 'opacity-50 pointer-events-none select-none' : undefined}
        aria-disabled={!isRigReady || undefined}
      >
        <ReagentCarouselBar
          reagentMode={saltState.reagentMode}
          onToggleReagentMode={() => {
            if (!isRigReady) return;
            handleToggleSaltReagentMode();
          }}
          onAddReagent={(reagent) => {
            if (!isRigReady) return;
            handleAddSaltReagent(reagent);
          }}
          bunsenMode={saltState.bunsenMode}
          airVaneAngleDeg={saltState.airVaneAngleDeg}
          onRotateAirVane={() => {
            if (!isRigReady) return;
            handleRotateSaltAirVane();
          }}
          onTriggerFlameTest={() => {
            if (!isRigReady) return;
            handleTriggerFlameTest();
          }}
          isFlameTesting={saltState.isFlameTestRunning}
          isFlameTested={Boolean(activeSaltTube.hasFlameTested)}
          isUnknownMode={isMaskedUnknownActive}
          wavelengthNm={saltState.spectroscopyWavelengthNm}
          cation={saltState.activeCation}
          anion={saltState.activeAnion}
          onResetBench={handleResetSaltBench}
        />
      </div>

      <UnknownSaltModal
        isOpen={isUnknownSaltModalOpen}
        onClose={() => setIsUnknownSaltModalOpen(false)}
        activeSampleId={activeUnknownSaltId}
        onSelectSample={(sampleId) => setActiveUnknownSaltId(sampleId)}
        onApplySampleToLab={handleApplyUnknownSaltToLab}
        onEvaluationComplete={() => {}}
      />
    </>
  );
};

export default SaltWorkspace;

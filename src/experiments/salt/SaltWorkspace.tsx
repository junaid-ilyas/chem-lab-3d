import React from 'react';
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
}

export const SaltWorkspace: React.FC<SaltWorkspaceProps> = ({
  lab,
  apparatusDrawer,
  rigBanner,
  stagedIds,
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

  return (
    <>
      <main className="flex-1 flex overflow-hidden relative">
        {apparatusDrawer}

        <div className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
          {rigBanner}
          <ThreeSaltCanvas
            saltState={saltState}
            stagedIds={stagedIds}
            onSelectTube={handleSelectSaltTube}
            onActiveTubeAnchorUpdate={setActiveTubeAnchor}
            onWandCoated={handleWandCoated}
            onWandFlameIgnited={handleWandFlameIgnited}
            onFlameTestComplete={handleFlameTestComplete}
          />

          <PrecipitateZoomBox
            precipitate={activeSaltTube.precipitate}
            fluidColorHex={activeSaltTube.fluidColorHex}
            tubeLabel={activeSaltTube.label}
            fluidVolumeMl={activeSaltTube.fluidVolumeMl}
            hasEffervescence={activeSaltTube.hasEffervescence}
            effervescenceGas={activeSaltTube.effervescenceGas}
            anchor={activeTubeAnchor || undefined}
          />

          <div className="absolute bottom-3 left-4 text-[10px] font-mono text-neutral-600 bg-[#eae5d8]/85 px-2 py-1 rounded border border-[#cdc7b5] pointer-events-none">
            3D Salt Viewport: Click test tubes in rack to select · Orbit with mouse drag
          </div>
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

      <ReagentCarouselBar
        reagentMode={saltState.reagentMode}
        onToggleReagentMode={handleToggleSaltReagentMode}
        onAddReagent={handleAddSaltReagent}
        bunsenMode={saltState.bunsenMode}
        airVaneAngleDeg={saltState.airVaneAngleDeg}
        onRotateAirVane={handleRotateSaltAirVane}
        onTriggerFlameTest={handleTriggerFlameTest}
        isFlameTesting={saltState.isFlameTestRunning}
        isFlameTested={Boolean(activeSaltTube.hasFlameTested)}
        isUnknownMode={isMaskedUnknownActive}
        wavelengthNm={saltState.spectroscopyWavelengthNm}
        cation={saltState.activeCation}
        anion={saltState.activeAnion}
        onResetBench={handleResetSaltBench}
      />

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

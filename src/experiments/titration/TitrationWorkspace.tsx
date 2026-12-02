import React, { useRef } from 'react';
import { Calculator, Check, FlaskConical, RotateCcw } from 'lucide-react';
import { ThreeLabCanvas } from '../../components/ThreeLabCanvas';
import { MeniscusZoomBox } from '../../components/MeniscusZoomBox';
import { TitrationChart } from '../../components/TitrationChart';
import { IndicatorSelector } from '../../components/IndicatorSelector';
import { EvaluationDossierModal } from '../../components/EvaluationDossierModal';
import { UnknownSampleModal } from '../../components/UnknownSampleModal';
import { LabNotebookModal } from '../../components/LabNotebookModal';
import { UNKNOWN_SAMPLES } from '../../services/unknownSamples';
import { ACID_PROFILES, calculateEquivalenceVolume } from '../../services/chemistryKinetics';
import { AcidType } from '../../types/lab';
import { useTitrationLab } from './useTitrationLab';

interface TitrationWorkspaceProps {
  lab: ReturnType<typeof useTitrationLab>;
  apparatusDrawer?: React.ReactNode;
  rigBanner?: React.ReactNode;
  stagedIds?: string[];
  isRigReady?: boolean;
}

export const TitrationWorkspace: React.FC<TitrationWorkspaceProps> = ({
  lab,
  apparatusDrawer,
  rigBanner,
  stagedIds,
  isRigReady = true,
}) => {
  const {
    labMode,
    activeUnknownId,
    setActiveUnknownId,
    isUnknownModalOpen,
    setIsUnknownModalOpen,
    isDossierOpen,
    setIsDossierOpen,
    isNotebookOpen,
    setIsNotebookOpen,
    currentStep,
    integrityScore,
    buretteAnchor,
    titrationState,
    currentPh,
    currentEquivalenceVolume,
    titrationHistory,
    handleAddVolume,
    handleSetFlowMode,
    handleHangHalfDrop,
    handleTouchOffHalfDrop,
    handleSelectAcid,
    handleSetIndicator,
    handleApplyUnknownSample,
    handleReset,
    handleToggleStirrer,
    handleBuretteAnchorUpdate,
    handleEyeLevelChange,
    markUnknownSubmitted,
  } = lab;

  const isRedoxSystem = titrationState.acidType === 'redox_oxalate';
  const canvasRef = useRef<HTMLDivElement>(null);
  const activeAcidProfile = ACID_PROFILES[titrationState.acidType] || ACID_PROFILES.hydrochloric_acid;
  const effectiveEquivalenceVolume =
    labMode === 'unknown_challenge'
      ? currentEquivalenceVolume
      : Number(
          calculateEquivalenceVolume(
            titrationState.acidVolume,
            titrationState.acidConcentration,
            titrationState.baseConcentration,
            titrationState.acidType
          ).toFixed(2)
        );

  const handleSelectAnalyte = (acid: AcidType) => {
    handleSelectAcid(acid);
    if (acid === 'redox_oxalate') {
      handleSetIndicator('kmno4');
    } else if (titrationState.indicator === 'kmno4') {
      handleSetIndicator('phenolphthalein');
    }
  };

  const analyteOptions: Array<{
    id: AcidType;
    label: string;
    subtitle: string;
    dotColor: string;
    fullWidth?: boolean;
  }> = [
    {
      id: 'hydrochloric_acid',
      label: '0.100 M HCl',
      subtitle: 'Strong · Veq 25 mL',
      dotColor: 'bg-emerald-400',
    },
    {
      id: 'acetic_acid',
      label: '0.100 M CH₃COOH',
      subtitle: 'Weak · Eq pH ~8.64',
      dotColor: 'bg-purple-400',
    },
    {
      id: 'diprotic',
      label: '0.100 M H₂SO₄',
      subtitle: 'Diprotic · 2× Veq 50 mL',
      dotColor: 'bg-amber-400',
    },
    {
      id: 'triprotic',
      label: '0.100 M H₃PO₄',
      subtitle: 'Triprotic · 25/50/75 mL',
      dotColor: 'bg-sky-400',
    },
    {
      id: 'redox_oxalate',
      label: '0.100 M H₂C₂O₄ (Redox)',
      subtitle: 'KMnO₄ 2:5 · Veq 10.0 mL (self-indicating)',
      dotColor: 'bg-fuchsia-400',
      fullWidth: true,
    },
  ];

  const analyteBadge =
    titrationState.acidType === 'acetic_acid' || titrationState.acidType === 'weak'
      ? { label: 'WEAK ACID', className: 'text-purple-700 font-bold' }
      : titrationState.acidType === 'diprotic'
      ? { label: 'DIPROTIC ACID', className: 'text-amber-700 font-bold' }
      : titrationState.acidType === 'triprotic'
      ? { label: 'TRIPROTIC ACID', className: 'text-sky-700 font-bold' }
      : titrationState.acidType === 'redox_oxalate'
      ? { label: 'REDOX SYSTEM', className: 'text-fuchsia-700 font-bold' }
      : { label: 'STRONG ACID', className: 'text-neutral-800 font-bold' };

  return (
    <>
      <main className="flex-1 flex overflow-hidden relative">
        {apparatusDrawer}

        {/* Center: 3D Viewport with Meniscus Zoom Inset */}
        <div ref={canvasRef} className="flex-1 h-full relative bg-[#a8a08c] overflow-hidden">
          {rigBanner}
          <ThreeLabCanvas
            titrationState={titrationState}
            equivalenceVolume={effectiveEquivalenceVolume}
            stagedIds={stagedIds}
            onBuretteAnchorUpdate={handleBuretteAnchorUpdate}
            onFlowModeChange={(mode) => {
              if (!isRigReady) return;
              handleSetFlowMode(mode);
            }}
          />

          {(!stagedIds || stagedIds.includes('burette')) && (
            <MeniscusZoomBox
              currentVolume={50.0 - titrationState.dispensedVolume}
              dispensedVolume={titrationState.dispensedVolume}
              anchor={buretteAnchor}
              onEyeLevelChange={handleEyeLevelChange}
              dragContainerRef={canvasRef}
            />
          )}

          <div className="absolute inset-0 z-20 pointer-events-none">
            <TitrationChart
              currentDispensedVolume={titrationState.dispensedVolume}
              currentPh={currentPh}
              equivalenceVolume={effectiveEquivalenceVolume}
              acidVolume={titrationState.acidVolume}
              acidConcentration={titrationState.acidConcentration}
              baseConcentration={titrationState.baseConcentration}
              acidType={titrationState.acidType}
              indicatorType={titrationState.indicator}
              collapsible={true}
              isUnknownMode={labMode === 'unknown_challenge'}
              unknownSampleName={UNKNOWN_SAMPLES[activeUnknownId].name}
              dragContainerRef={canvasRef}
              className="absolute top-4 right-4 sm:top-5 sm:right-6 md:right-8 w-72 sm:w-80"
            />
          </div>
        </div>

        {/* Right Sidebar: Protocol & State Verification Ledger */}
        <aside className="lab-panel-contain hidden lg:flex w-72 xl:w-80 bg-[#eae5d8] border-l border-[#cdc7b5] h-full flex-col p-4 shrink-0 overflow-y-auto space-y-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
              LABORATORY PROTOCOL · STEP 0{currentStep}/04
            </div>

            <div className="grid grid-cols-4 gap-1.5 my-2">
              {[1, 2, 3, 4].map((stepIdx) => (
                <div
                  key={stepIdx}
                  className={`h-2.5 rounded-sm technical-border ${
                    stepIdx <= currentStep ? 'bg-[#141416]' : 'bg-[#ded8c7]'
                  }`}
                />
              ))}
            </div>

            <h2 className="text-sm font-bold tracking-tight text-neutral-900 font-mono mt-1 uppercase">
              {currentStep === 1 && 'TITRATE UNTIL ENDPOINT'}
              {currentStep === 2 && 'APPROACHING EQUIVALENCE'}
              {currentStep === 3 && 'DROPWISE ENDPOINT LEVELING'}
              {currentStep === 4 && 'ENDPOINT REACHED & AUDIT'}
            </h2>
            <p className="text-[11px] font-mono text-neutral-600 uppercase">
              {currentStep < 4
                ? isRedoxSystem
                  ? 'DISPENSE KMnO₄ INTO OXALATE SOLUTION'
                  : 'DISPENSE NaOH INTO ACID SOLUTION'
                : 'RECORD BURETTE VOLUME & GENERATE DOSSIER'}
            </p>
          </div>

          {labMode === 'unknown_challenge' ? (
            <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2.5 border-2 border-amber-600/40">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-amber-900 border-b border-[#ded8c7] pb-1 font-bold">
                <span className="flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 text-amber-700" />
                  <span>UNKNOWN ALIQUOT IN FLASK</span>
                </span>
                <span className="bg-amber-300 text-amber-950 px-1.5 py-0.2 rounded font-mono font-extrabold text-[9px]">
                  CHALLENGE
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-[#ede7d8] border border-[#ded8c7] flex items-center justify-between">
                <div>
                  <div className="font-mono font-bold text-xs text-neutral-950">
                    {UNKNOWN_SAMPLES[activeUnknownId].displayName}
                  </div>
                  <div className="text-[10px] font-mono text-neutral-600">
                    {UNKNOWN_SAMPLES[activeUnknownId].acidFormula} · {titrationState.acidVolume.toFixed(2)} mL Aliquot
                  </div>
                </div>
                <button
                  onClick={() => setIsUnknownModalOpen(true)}
                  className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-white font-mono text-[10px] font-bold rounded transition-colors"
                >
                  Change
                </button>
              </div>

              <button
                onClick={() => setIsUnknownModalOpen(true)}
                className="w-full py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Calculate & Submit Molarity</span>
              </button>
            </div>
          ) : (
            <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
                <span>ANALYTE ACID SYSTEM</span>
                <span className={analyteBadge.className}>{analyteBadge.label}</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                {analyteOptions.map((option) => {
                  const isActive =
                    titrationState.acidType === option.id ||
                    (option.id === 'hydrochloric_acid' && titrationState.acidType === 'strong') ||
                    (option.id === 'acetic_acid' && titrationState.acidType === 'weak');
                  return (
                    <button
                      key={option.id}
                      onClick={() => handleSelectAnalyte(option.id)}
                      className={`px-2.5 py-2 text-left rounded text-xs font-mono font-bold border transition-colors flex flex-col gap-0.5 ${
                        option.fullWidth ? 'col-span-2' : ''
                      } ${
                        isActive
                          ? 'bg-[#141416] text-white border-[#141416] shadow-sm'
                          : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>{option.label}</span>
                        {isActive && <span className={`w-1.5 h-1.5 rounded-full ${option.dotColor}`} />}
                      </div>
                      <span
                        className={`text-[10px] font-normal ${
                          isActive ? 'text-neutral-300' : 'text-neutral-600'
                        }`}
                      >
                        {option.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="text-[10px] font-mono text-neutral-600 leading-tight pt-1 border-t border-[#e8e4da]">
                {activeAcidProfile.description}
              </div>
            </div>
          )}

          {/* State Verification Ledger */}
          <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
              STATE VERIFICATION LEDGER
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">
                Burette charged [{titrationState.buretteInitialVolume.toFixed(1)} mL]
              </span>
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <Check className="w-3.5 h-3.5 -ml-2" />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">Stopcock sealed [{titrationState.flowMode}]</span>
              <span
                className={`font-bold flex items-center gap-1 ${
                  titrationState.flowMode === 'CLOSED' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <Check className="w-3.5 h-3.5 -ml-2" />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">
                Flask: {titrationState.acidVolume.toFixed(1)} mL {activeAcidProfile.formula} + Indicator
              </span>
              <span className="text-emerald-700 font-bold">
                <Check className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">
                Magnetic Stirrer [{titrationState.isStirring ? '350 RPM' : 'OFF'}]
              </span>
              <span
                className={`font-bold ${
                  titrationState.isStirring ? 'text-emerald-700' : 'text-neutral-400'
                }`}
              >
                {titrationState.isStirring ? '✓' : '...'}
              </span>
            </div>
          </div>

          <IndicatorSelector
            currentIndicator={titrationState.indicator}
            currentPh={currentPh}
            acidType={titrationState.acidType}
            onSelectIndicator={handleSetIndicator}
          />
        </aside>
      </main>

      {/* Bottom Control Strip */}
      <footer className="h-20 border-t border-[#cdc7b5] bg-[#eae5d8] px-4 flex items-center justify-between shrink-0 select-none">
        <div className="flex flex-col gap-1">
          <div className="text-[11px] font-mono text-neutral-700 font-semibold tracking-wide">
            Burette 1 · {titrationState.baseConcentration.toFixed(3)} M {isRedoxSystem ? 'KMnO₄' : 'NaOH'}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!isRigReady}
                onClick={() => handleSetFlowMode('CLOSED')}
                className={`px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors disabled:opacity-45 ${
                  titrationState.flowMode === 'CLOSED'
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                CLOSED
              </button>
              <button
                type="button"
                disabled={!isRigReady}
                onClick={() => handleSetFlowMode('DROPWISE')}
                className={`px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors disabled:opacity-45 ${
                  titrationState.flowMode === 'DROPWISE'
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                DROPWISE
              </button>
              <button
                type="button"
                disabled={!isRigReady}
                onClick={() => handleSetFlowMode('STREAM')}
                className={`px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors disabled:opacity-45 ${
                  titrationState.flowMode === 'STREAM'
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                STREAM
              </button>
            </div>

            <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!isRigReady}
                onClick={() => handleAddVolume(0.1)}
                className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors disabled:opacity-45"
                title="Dispense exactly +0.10 mL (dropwise burst)"
              >
                +0.1 mL
              </button>
              <button
                type="button"
                disabled={!isRigReady}
                onClick={() => handleAddVolume(1.0)}
                className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors disabled:opacity-45"
                title="Dispense +1.00 mL"
              >
                +1.0 mL
              </button>
              <button
                type="button"
                disabled={!isRigReady}
                onClick={() => handleAddVolume(5.0)}
                className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors disabled:opacity-45"
                title="Dispense +5.00 mL"
              >
                +5.0 mL
              </button>
            </div>

            <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

            <div className="flex items-center gap-1.5">
              {!titrationState.hasHangingHalfDrop ? (
                <button
                  type="button"
                  disabled={!isRigReady}
                  onClick={handleHangHalfDrop}
                  className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors flex items-center gap-1.5 disabled:opacity-45"
                  title="Hang a 0.025 mL micro-droplet on the burette capillary jet tip"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                  Hang Half-Drop (0.025 mL)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!isRigReady}
                  onClick={handleTouchOffHalfDrop}
                  className="px-3 py-2 text-xs font-mono font-bold rounded bg-amber-500 hover:bg-amber-400 text-neutral-950 border border-amber-600 transition-all flex items-center gap-1.5 shadow-sm motion-safe:animate-pulse disabled:opacity-45"
                  title="Touch-off suspended droplet against flask wall or rinse down with deionized water"
                >
                  <span className="w-2 h-2 rounded-full bg-white motion-safe:animate-ping" />
                  Touch-Off Half-Drop
                </button>
              )}
            </div>

            <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

            <button
              type="button"
              disabled={!isRigReady}
              onClick={handleToggleStirrer}
              className={`px-3 py-2 text-xs font-mono font-semibold rounded border transition-colors disabled:opacity-45 ${
                titrationState.isStirring
                  ? 'bg-neutral-800 text-white border-neutral-800'
                  : 'bg-[#ded8c7] text-neutral-600 border-[#cdc7b5]'
              }`}
            >
              STIRRER {titrationState.isStirring ? '350 RPM' : 'OFF'}
            </button>

            <button
              onClick={handleReset}
              className="p-2 text-neutral-700 hover:text-neutral-900 bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded transition-colors"
              title="Refill Burette & Reset Experiment"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="h-16 bg-[#141416] technical-border-dark rounded-md px-6 flex items-center justify-center gap-8 shadow-inner">
          <div className="flex items-baseline gap-3">
            <span className="text-neutral-400 font-mono text-sm uppercase">pH</span>
            <span className="text-white font-mono text-3xl font-bold tracking-wider tabular-nums">
              {currentPh.toFixed(2)}
            </span>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="text-[#ea580c] font-mono text-3xl font-bold tracking-wider tabular-nums">
              {titrationState.dispensedVolume.toFixed(2)}
            </span>
            <span className="text-[#ea580c] font-mono text-sm font-semibold">mL</span>
          </div>
        </div>
      </footer>

      <EvaluationDossierModal
        isOpen={isDossierOpen}
        onClose={() => setIsDossierOpen(false)}
        titrationState={titrationState}
        integrityScore={integrityScore}
      />

      <UnknownSampleModal
        isOpen={isUnknownModalOpen}
        onClose={() => setIsUnknownModalOpen(false)}
        activeSampleId={activeUnknownId}
        onSelectSample={(sampleId) => setActiveUnknownId(sampleId)}
        currentDispensedVolume={titrationState.dispensedVolume}
        onApplySampleToLab={handleApplyUnknownSample}
        onSubmitResult={markUnknownSubmitted}
      />

      <LabNotebookModal
        isOpen={isNotebookOpen}
        onClose={() => setIsNotebookOpen(false)}
        titrationState={titrationState}
        titrationHistory={titrationHistory}
        currentEquivalenceVolume={effectiveEquivalenceVolume}
      />
    </>
  );
};

export default TitrationWorkspace;

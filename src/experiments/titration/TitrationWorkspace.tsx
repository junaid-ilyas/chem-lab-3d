import React, { useRef, useState } from 'react';
import { Calculator, Check, FlaskConical, PanelRightOpen, RotateCcw, X } from 'lucide-react';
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
    examDifficulty,
    setExamDifficulty,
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
    buretteRefillCount,
    columnDispensedMl,
    apparentReadingMl,
    titrationHistory,
    handleAddVolume,
    handleSetFlowMode,
    handleHangHalfDrop,
    handleTouchOffHalfDrop,
    handleRefillBurette,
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
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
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
            hideDigitalPh={labMode === 'unknown_challenge' && examDifficulty === 'strict_optical'}
            stagedIds={stagedIds}
            onBuretteAnchorUpdate={handleBuretteAnchorUpdate}
            onFlowModeChange={(mode) => {
              if (!isRigReady) return;
              handleSetFlowMode(mode);
            }}
          />

          {(!stagedIds || stagedIds.includes('burette')) && (
            <MeniscusZoomBox
              currentVolume={50.0 - columnDispensedMl}
              dispensedVolume={columnDispensedMl}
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
              hideDigitalPh={labMode === 'unknown_challenge' && examDifficulty === 'strict_optical'}
              unknownSampleName={UNKNOWN_SAMPLES[activeUnknownId].name}
              dragContainerRef={canvasRef}
              className="absolute top-4 end-4 sm:top-5 sm:end-6 md:end-8 w-72 sm:w-80"
            />
          </div>
        </div>

        {isSidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/30 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Right Sidebar: Protocol & State Verification Ledger */}
        <aside
          id="titration-protocol-sidebar"
          className={`lab-panel-contain ${
            isSidebarOpen
              ? 'flex fixed lg:static inset-y-0 end-0 z-30 shadow-2xl'
              : 'hidden lg:flex'
          } w-72 xl:w-80 bg-[#eae5d8] border-s border-[#cdc7b5] h-full flex-col p-4 shrink-0 overflow-y-auto overscroll-contain space-y-4`}
        >
          <div className="flex items-center justify-between lg:hidden pb-2 border-b border-[#cdc7b5]">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-800">
              Protocol &amp; Indicator
            </span>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="p-1.5 rounded border border-[#cdc7b5] bg-[#f5f2e9] text-neutral-800 hover:bg-[#ded8c7]"
              aria-label="Close protocol sidebar"
            >
              <X className="w-4 h-4 shrink-0" strokeWidth={2} absoluteStrokeWidth />
            </button>
          </div>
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
            <div className="bg-[#f5f2e9] technical-border rounded-xl p-3 space-y-2.5 border-2 border-amber-600/40">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-amber-900 border-b border-[#ded8c7] pb-1 font-bold">
                <span className="flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 shrink-0 text-amber-700" strokeWidth={2} absoluteStrokeWidth />
                  <span>UNKNOWN ALIQUOT IN FLASK</span>
                </span>
                <span className="bg-amber-300 text-amber-950 px-1.5 py-0.2 rounded font-mono font-extrabold text-[9px] shrink-0">
                  CHALLENGE
                </span>
              </div>

              <div className="p-2.5 rounded-md bg-[#ede7d8] border border-[#ded8c7] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-xs text-neutral-950 truncate">
                    {UNKNOWN_SAMPLES[activeUnknownId].displayName}
                  </div>
                  <div className="text-[10px] font-mono text-neutral-600">
                    {UNKNOWN_SAMPLES[activeUnknownId].acidFormula} · {titrationState.acidVolume.toFixed(2)} mL Aliquot
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUnknownModalOpen(true)}
                  className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-white font-mono text-[10px] font-bold rounded transition-colors shrink-0"
                >
                  Change
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsUnknownModalOpen(true)}
                className="w-full py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
              >
                <Calculator className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                <span>Calculate & submit molarity</span>
              </button>

              <div className="pt-2 border-t border-[#ded8c7] space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 font-bold">
                  Exam Difficulty
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExamDifficulty('standard')}
                    className={`px-2 py-1.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                      examDifficulty === 'standard'
                        ? 'bg-[#141416] text-white border-[#141416]'
                        : 'bg-[#ede7d8] text-neutral-700 border-[#cdc7b5] hover:bg-[#ded8c7]'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setExamDifficulty('strict_optical')}
                    className={`px-2 py-1.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                      examDifficulty === 'strict_optical'
                        ? 'bg-amber-700 text-white border-amber-800'
                        : 'bg-[#ede7d8] text-neutral-700 border-[#cdc7b5] hover:bg-[#ded8c7]'
                    }`}
                    title="Hide digital pH readout to prevent V=0 initial-pH shortcuts"
                  >
                    Strict Optical
                  </button>
                </div>
              </div>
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
                      className={`px-2.5 py-2 text-start rounded text-xs font-mono font-bold border transition-colors flex flex-col gap-0.5 ${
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
              <span className="text-emerald-700 font-bold flex items-center gap-1 shrink-0">
                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                <Check className="w-3.5 h-3.5 shrink-0 -ms-2" strokeWidth={2} absoluteStrokeWidth />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">Stopcock sealed [{titrationState.flowMode}]</span>
              <span
                className={`font-bold flex items-center gap-1 shrink-0 ${
                  titrationState.flowMode === 'CLOSED' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                <Check className="w-3.5 h-3.5 shrink-0 -ms-2" strokeWidth={2} absoluteStrokeWidth />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">
                Flask: {titrationState.acidVolume.toFixed(1)} mL {activeAcidProfile.formula} + Indicator
              </span>
              <span className="text-emerald-700 font-bold shrink-0">
                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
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
      <footer className="min-h-20 border-t border-[#cdc7b5] bg-[#eae5d8] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 select-none">
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="text-[11px] font-mono text-neutral-700 font-semibold tracking-wide">
            Burette 1 · {titrationState.baseConcentration.toFixed(3)} M {isRedoxSystem ? 'KMnO₄' : 'NaOH'}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!isRigReady}
                onClick={() => handleSetFlowMode('CLOSED')}
                className={`px-3 sm:px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors disabled:opacity-45 ${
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
                className={`px-3 sm:px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors disabled:opacity-45 ${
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
                className={`px-3 sm:px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors disabled:opacity-45 ${
                  titrationState.flowMode === 'STREAM'
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                STREAM
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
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

            <div className="flex items-center gap-1.5">
              {!titrationState.hasHangingHalfDrop ? (
                <button
                  type="button"
                  disabled={!isRigReady}
                  onClick={handleHangHalfDrop}
                  className="ps-2.5 pe-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors flex items-center gap-1.5 disabled:opacity-45"
                  title="Hang a 0.025 mL micro-droplet on the burette capillary jet tip"
                >
                  <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-sky-500" />
                  Hang half-drop (0.025 mL)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!isRigReady}
                  onClick={handleTouchOffHalfDrop}
                  className="ps-2.5 pe-3 py-2 text-xs font-mono font-bold rounded bg-amber-500 hover:bg-amber-400 text-neutral-950 border border-amber-600 transition-all flex items-center gap-1.5 shadow-sm motion-safe:animate-pulse disabled:opacity-45"
                  title="Touch-off suspended droplet against flask wall or rinse down with deionized water"
                >
                  <span className="w-2 h-2 shrink-0 rounded-full bg-white motion-safe:animate-ping" />
                  Touch off half-drop
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!isRigReady || columnDispensedMl <= 0 || titrationState.dispensedVolume >= 100.0}
                onClick={handleRefillBurette}
                className={`px-3 py-2 text-xs font-mono font-bold rounded border transition-colors disabled:opacity-45 ${
                  columnDispensedMl >= 45.0 && titrationState.dispensedVolume < 100.0
                    ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950 border-amber-600 shadow-sm'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
                title="Refill 50.0 mL burette column to 0.00 mL without clearing flask contents (required for H₂SO₄ > 50 mL or H₃PO₄ 75 mL)"
              >
                Refill burette{buretteRefillCount > 0 ? ` (×${buretteRefillCount})` : ''}
              </button>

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
                type="button"
                onClick={handleReset}
                className="p-2 text-neutral-700 hover:text-neutral-900 bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded transition-colors"
                title="Refill burette and reset experiment"
                aria-label="Refill burette and reset experiment"
              >
                <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              </button>

              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                aria-expanded={isSidebarOpen}
                aria-controls="titration-protocol-sidebar"
                className="lg:hidden ps-2.5 pe-3 py-2 text-xs font-mono font-semibold rounded border border-[#cdc7b5] bg-[#f5f2e9] text-neutral-900 hover:bg-[#ded8c7] transition-colors inline-flex items-center gap-1.5"
              >
                <PanelRightOpen className="w-3.5 h-3.5 shrink-0 text-[#d94813]" strokeWidth={2} absoluteStrokeWidth />
                <span>Protocol</span>
              </button>
            </div>
          </div>
        </div>

        <div className="h-14 sm:h-16 bg-[#141416] technical-border-dark rounded-md px-4 sm:px-6 flex items-center justify-center gap-5 sm:gap-8 shadow-inner shrink-0">
          <div className="flex items-baseline gap-2.5 sm:gap-3">
            <span className="text-neutral-400 font-mono text-xs sm:text-sm uppercase">pH</span>
            {labMode === 'unknown_challenge' && examDifficulty === 'strict_optical' ? (
              <span
                className="text-amber-400 font-mono text-sm sm:text-base font-bold tracking-wider uppercase"
                title="Hidden in Strict Optical exam mode — rely on indicator transition"
              >
                MASKED
              </span>
            ) : (
              <span className="text-white font-mono text-2xl sm:text-3xl font-bold tracking-wider tabular-nums">
                {currentPh.toFixed(2)}
              </span>
            )}
          </div>

          <div className="flex flex-col items-end">
            <div className="flex items-baseline gap-1">
              <span className="text-[#ea580c] font-mono text-2xl sm:text-3xl font-bold tracking-wider tabular-nums">
                {(labMode === 'unknown_challenge'
                  ? apparentReadingMl
                  : titrationState.dispensedVolume
                ).toFixed(2)}
              </span>
              <span className="text-[#ea580c] font-mono text-xs sm:text-sm font-semibold">mL</span>
            </div>
            {labMode === 'unknown_challenge' &&
              !titrationState.isEyeLevelAligned && (
                <span className="text-[10px] font-mono text-amber-400 tabular-nums leading-none">
                  APPARENT (PARALLAX)
                </span>
              )}
            {buretteRefillCount > 0 && (
              <span className="text-[10px] font-mono text-neutral-400 tabular-nums leading-none">
                COL {columnDispensedMl.toFixed(2)} mL · REFILL ×{buretteRefillCount}
              </span>
            )}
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
        currentDispensedVolume={apparentReadingMl}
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

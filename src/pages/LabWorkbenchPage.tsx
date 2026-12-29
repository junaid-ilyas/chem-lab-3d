import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronRight, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { ApparatusCatalog } from '../components/ApparatusCatalog';
import { CanvasErrorBoundary } from '../components/CanvasErrorBoundary';
import { LabCopilotDrawer } from '../components/LabCopilotDrawer';
import { LabHeader } from '../components/LabHeader';
import { ModalDialog } from '../components/ModalDialog';
import { RigStatusBanner } from '../components/RigStatusBanner';
import { EXPERIMENT_CATALOG, isExperimentType } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import { ApparatusBuilderController, useApparatusBuilder } from '../hooks/useApparatusBuilder';
import {
  CopilotOrchestratorController,
  useCopilotOrchestrator,
} from '../hooks/useCopilotOrchestrator';
import { useCrystallizationLab } from '../experiments/crystallization/useCrystallizationLab';
import { useDistillationLab } from '../experiments/distillation/useDistillationLab';
import { useSaltAnalysisLab } from '../experiments/salt/useSaltAnalysisLab';
import { useTitrationLab } from '../experiments/titration/useTitrationLab';
import {
  apiClient,
  CopilotWorkflowPlan,
  LabRunPayload,
  LabTelemetrySnapshot,
} from '../services/apiClient';
import { audioEngine } from '../services/audioEngine';
import { ACID_PROFILES } from '../services/chemistryKinetics';
import { createDemoCredentials } from '../services/runArchiveHelpers';
import { SALT_PRESETS } from '../services/saltChemistry';
import { ExperimentType } from '../types/lab';

const TitrationWorkspace = lazy(() => import('../experiments/titration/TitrationWorkspace'));
const SaltWorkspace = lazy(() => import('../experiments/salt/SaltWorkspace'));
const CrystallizationWorkspace = lazy(
  () => import('../experiments/crystallization/CrystallizationWorkspace')
);
const DistillationWorkspace = lazy(
  () => import('../experiments/distillation/DistillationWorkspace')
);

const WorkspaceFallback: React.FC = () => (
  <main className="flex-1 flex items-center justify-center bg-[#dad5c6] text-neutral-700 font-mono text-xs">
    Loading 3D laboratory bench…
  </main>
);

interface RouteShellProps {
  experiment: ExperimentType;
  isApparatusBuilder: boolean;
  apparatusBuilder: ApparatusBuilderController;
  isMuted: boolean;
  userName: string | null;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  isCopilotOpen: boolean;
  onOpenCopilot: () => void;
  onCloseCopilot: () => void;
  onSaveSnapshot: (snapshot: LabRunPayload) => void;
  onToggleApparatusBuilder: () => void;
  onOpenApparatusDrawer: () => void;
  onCloseApparatusDrawer: () => void;
  onToggleMute: () => void;
}

interface LabCopilotBenchWidgetProps {
  experiment: ExperimentType;
  isUnknownExam: boolean;
  telemetrySummary: string;
  telemetrySnapshot: LabTelemetrySnapshot;
  orchestrator: CopilotOrchestratorController;
  isOpen: boolean;
  onClose: () => void;
}

const LabCopilotBenchWidget: React.FC<LabCopilotBenchWidgetProps> = ({
  experiment,
  isUnknownExam,
  telemetrySummary,
  telemetrySnapshot,
  orchestrator,
  isOpen,
  onClose,
}) => (
  <LabCopilotDrawer
    isOpen={isOpen}
    onClose={onClose}
    experiment={experiment}
    isUnknownExam={isUnknownExam}
    telemetrySummary={telemetrySummary}
    telemetrySnapshot={telemetrySnapshot}
    orchestrator={orchestrator}
  />
);

interface LabBreadcrumbBarProps {
  experimentId: ExperimentType;
  isUnknownExam: boolean;
  isCopilotOpen: boolean;
  onToggleCopilot: () => void;
}

function LabBreadcrumbBar({
  experimentId,
  isUnknownExam,
  isCopilotOpen,
  onToggleCopilot,
}: LabBreadcrumbBarProps) {
  const descriptor = EXPERIMENT_CATALOG.find((e) => e.id === experimentId);
  return (
    <div className="h-9 border-b border-[#cdc7b5] px-4 flex items-center justify-between gap-3 bg-[#f5f2e9] shrink-0 text-xs font-mono text-neutral-700">
      <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
        <Link to="/" className="hover:text-[#d94813] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
        <Link to="/dashboard" className="hover:text-[#d94813] transition-colors">
          Dashboard
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
        <span className="font-bold text-[#141416]">
          {descriptor?.shortTitle ?? experimentId}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/#experiments"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#d94813] hover:underline whitespace-nowrap shrink-0"
        >
          Switch practical
          <ArrowRight className="w-3 h-3" />
        </Link>

        <span className="h-4 w-px bg-[#cdc7b5]" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleCopilot}
          aria-expanded={isCopilotOpen}
          aria-label={isCopilotOpen ? 'Close Socratic AI Lab Copilot' : 'Open Socratic AI Lab Copilot'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-sans font-semibold border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
            isCopilotOpen
              ? 'bg-[#d94813] text-white border-[#d94813]'
              : 'bg-[#141416] text-[#f5f2e9] border-[#141416] hover:bg-neutral-800 hover:border-[#d94813]'
          }`}
        >
          <Sparkles className={`w-3 h-3 ${isCopilotOpen ? 'text-white' : 'text-[#d94813]'}`} />
          <span>AI Copilot</span>
          {isUnknownExam && (
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-mono ${
                isCopilotOpen
                  ? 'bg-white/20 text-white'
                  : 'bg-[#d94813]/25 text-[#ff936b]'
              }`}
            >
              <ShieldCheck className="w-2.5 h-2.5" />
              Safe
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

const TitrationRouteShell: React.FC<RouteShellProps> = ({
  experiment,
  isApparatusBuilder,
  apparatusBuilder,
  isMuted,
  userName,
  saveState,
  isCopilotOpen,
  onOpenCopilot,
  onCloseCopilot,
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useTitrationLab();
  const isUnknownExam = lab.labMode === 'unknown_challenge';
  const isStrictOptical = isUnknownExam && lab.examDifficulty === 'strict_optical';
  const ts = lab.titrationState;
  const acidProfile = ACID_PROFILES[ts.acidType] || ACID_PROFILES.hydrochloric_acid;
  const titrantLabel = ts.acidType === 'redox_oxalate' ? 'KMnO4' : 'NaOH';
  const copilotTelemetry = isUnknownExam
    ? `Dispensed ${ts.dispensedVolume.toFixed(2)} mL titrant (apparent ${lab.apparentReadingMl.toFixed(2)} mL, tilt ${(ts.viewingAngle ?? 0).toFixed(1)} deg); indicator ${ts.indicator}${isStrictOptical ? '; digital pH hidden (Strict Optical)' : `; live pH ${lab.currentPh.toFixed(2)}`}; flow ${ts.flowMode}; stirring ${ts.isStirring ? 'on' : 'off'}; integrity ${lab.integrityScore}/100.`
    : `Analyte ${acidProfile.formula} (${acidProfile.name}); dispensed ${ts.dispensedVolume.toFixed(2)} mL ${titrantLabel} (apparent ${lab.apparentReadingMl.toFixed(2)} mL); indicator ${ts.indicator}; live pH ${lab.currentPh.toFixed(2)}; flow ${ts.flowMode}; stirring ${ts.isStirring ? 'on' : 'off'}; integrity ${lab.integrityScore}/100.`;

  const telemetrySnapshot: LabTelemetrySnapshot = {
    experiment: 'titration',
    apparatusMode: apparatusBuilder.mode,
    isRigReady: apparatusBuilder.readyCheck.ready,
    missingApparatusNames: apparatusBuilder.readyCheck.missingNames,
    protocolStep: lab.currentStep,
    integrityScore: lab.integrityScore,
    acidType: isUnknownExam ? undefined : ts.acidType,
    dispensedVolumeMl: Number(ts.dispensedVolume.toFixed(2)),
    apparentVolumeMl: lab.apparentReadingMl,
    viewingAngleDeg: Number((ts.viewingAngle ?? 0).toFixed(1)),
    isEyeLevelAligned: ts.isEyeLevelAligned ?? true,
    currentPh: isStrictOptical ? undefined : Number(lab.currentPh.toFixed(2)),
    indicator: ts.indicator,
    flowMode: ts.flowMode,
    isStirring: ts.isStirring,
    usedHalfDropTechnique: Boolean(ts.usedHalfDropTechnique),
    buretteRefillCount: lab.buretteRefillCount,
    examDifficulty: isUnknownExam ? lab.examDifficulty : undefined,
  };

  const orchestrator = useCopilotOrchestrator({
    experiment: 'titration',
    isUnknownExam,
    apparatusBuilder,
    onOpenApparatusDrawer,
    onCloseApparatusDrawer,
    resetExperiment: lab.handleReset,
    applyExperimentSetup: (plan: CopilotWorkflowPlan) => {
      if (plan.config.acidType) {
        lab.handleSelectAcid(plan.config.acidType);
      }
      if (plan.config.indicator) {
        lab.handleSetIndicator(plan.config.indicator);
      }
      lab.handleSetStirring(plan.config.isStirring ?? true);
      if (plan.config.startFlowMode) {
        lab.handleSetFlowMode(plan.config.startFlowMode);
      }
    },
  });

  const buildSnapshot = (): LabRunPayload => {
    const s = lab.titrationState;
    const eqVol = lab.currentEquivalenceVolume;
    const deltaMl = Math.abs(s.dispensedVolume - eqVol);
    const estimatedScore =
      s.dispensedVolume > 0 ? Math.max(0, Math.round(100 - deltaMl * 25)) : undefined;

    return {
      experiment: 'titration',
      title: `${acidProfile.formula} (${s.indicator})`,
      mode: lab.labMode === 'unknown_challenge' ? 'unknown_challenge' : 'guided',
      score: estimatedScore,
      integrityScore: lab.integrityScore,
      summary: `Dispensed ${s.dispensedVolume.toFixed(2)} mL ${titrantLabel}; live simulated pH ${lab.currentPh.toFixed(2)} (target equivalence ${eqVol.toFixed(2)} mL).`,
      payload: {
        acidType: s.acidType,
        dispensedVolume: s.dispensedVolume,
        currentPh: lab.currentPh,
        indicator: s.indicator,
      },
    };
  };

  const rigLabel =
    apparatusBuilder.mode === 'build_rig'
      ? `${apparatusBuilder.stagedIds.length}/${apparatusBuilder.slots.length}`
      : undefined;

  return (
    <>
      <h1 className="visually-hidden">Acid-Base Titration Workbench</h1>
      <LabHeader
        showTitrationControls={true}
        labMode={lab.labMode}
        activeUnknownId={lab.activeUnknownId}
        isApparatusBuilder={isApparatusBuilder}
        rigProgressLabel={rigLabel}
        isMuted={isMuted}
        integrityScore={lab.integrityScore}
        userName={userName}
        saveState={saveState}
        onSaveRun={() => onSaveSnapshot(buildSnapshot())}
        onToggleLabMode={lab.handleToggleLabMode}
        onOpenUnknownModal={() => lab.setIsUnknownModalOpen(true)}
        onToggleApparatusBuilder={onToggleApparatusBuilder}
        onToggleMute={onToggleMute}
        onOpenNotebook={() => lab.setIsNotebookOpen(true)}
        onOpenDossier={() => lab.setIsDossierOpen(true)}
      />
      <LabBreadcrumbBar
        experimentId="titration"
        isUnknownExam={isUnknownExam}
        isCopilotOpen={isCopilotOpen}
        onToggleCopilot={() => (isCopilotOpen ? onCloseCopilot() : onOpenCopilot())}
      />
      <CanvasErrorBoundary experiment={experiment}>
        <Suspense fallback={<WorkspaceFallback />}>
          <TitrationWorkspace
            lab={lab}
            apparatusDrawer={
              <ApparatusCatalog
                isOpen={isApparatusBuilder}
                builder={apparatusBuilder}
                onClose={onCloseApparatusDrawer}
              />
            }
            rigBanner={<RigStatusBanner builder={apparatusBuilder} onOpenDrawer={onOpenApparatusDrawer} />}
            stagedIds={apparatusBuilder.mode === 'build_rig' ? apparatusBuilder.stagedIds : undefined}
            isRigReady={apparatusBuilder.readyCheck.ready}
          />
        </Suspense>
      </CanvasErrorBoundary>
      <LabCopilotBenchWidget
        experiment="titration"
        isUnknownExam={isUnknownExam}
        telemetrySummary={copilotTelemetry}
        telemetrySnapshot={telemetrySnapshot}
        orchestrator={orchestrator}
        isOpen={isCopilotOpen}
        onClose={onCloseCopilot}
      />
    </>
  );
};

const SaltRouteShell: React.FC<RouteShellProps> = ({
  experiment,
  isApparatusBuilder,
  apparatusBuilder,
  isMuted,
  userName,
  saveState,
  isCopilotOpen,
  onOpenCopilot,
  onCloseCopilot,
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useSaltAnalysisLab();
  const isUnknownExam = lab.isUnknownSaltMode;
  const ss = lab.saltState;
  const activeTube = lab.activeSaltTube;
  const tubePrecipitates =
    activeTube?.precipitates && activeTube.precipitates.length > 0
      ? activeTube.precipitates
      : activeTube?.precipitate
        ? [activeTube.precipitate]
        : [];
  const copilotTelemetry = isUnknownExam
    ? `Active tube #${ss.activeTubeIndex + 1}; Bunsen ${ss.bunsenMode}; protocol step ${ss.protocolStep}; flame observation ${ss.flameLabel || 'none'}; reagents ${activeTube?.addedReagents.length ?? 0}; integrity ${ss.integrityScore}/100.`
    : `Sample ${ss.activeSaltCode}; tube #${ss.activeTubeIndex + 1}; Bunsen ${ss.bunsenMode}; protocol step ${ss.protocolStep}; flame ${ss.flameLabel || 'none'}; integrity ${ss.integrityScore}/100.`;

  const telemetrySnapshot: LabTelemetrySnapshot = {
    experiment: 'salt',
    apparatusMode: apparatusBuilder.mode,
    isRigReady: apparatusBuilder.readyCheck.ready,
    missingApparatusNames: apparatusBuilder.readyCheck.missingNames,
    protocolStep: ss.protocolStep,
    integrityScore: ss.integrityScore,
    activeTubeIndex: ss.activeTubeIndex,
    bunsenMode: ss.bunsenMode,
    airVaneAngleDeg: ss.airVaneAngleDeg,
    flameObservedLabel: ss.flameLabel || 'none',
    hasFlameTested: Boolean(activeTube?.hasFlameTested),
    addedReagents: (activeTube?.addedReagents ?? [])
      .slice(-20)
      .map((r) => `${r.reagent} (${r.mode})`),
    observedPrecipitates: tubePrecipitates.map((p) => ({
      colorHex: p.colorHex,
      texture: p.texture,
      label: isUnknownExam ? `${p.texture} precipitate` : `${p.name} (${p.formula})`,
    })),
    observedGas: activeTube?.hasEffervescence
      ? isUnknownExam
        ? 'effervescence gas observed'
        : activeTube.effervescenceGas
      : undefined,
    activeSaltLabel: isUnknownExam ? undefined : ss.activeSaltCode,
  };

  const orchestrator = useCopilotOrchestrator({
    experiment: 'salt',
    isUnknownExam,
    apparatusBuilder,
    onOpenApparatusDrawer,
    onCloseApparatusDrawer,
    resetExperiment: lab.handleResetSaltBench,
    applyExperimentSetup: (plan: CopilotWorkflowPlan) => {
      if (plan.config.presetId) {
        const preset = SALT_PRESETS.find((p) => p.id === plan.config.presetId);
        if (preset) {
          lab.handleSelectSaltPreset(preset);
        }
      }
      lab.handleSetSaltBunsenMode(plan.config.bunsenMode ?? 'oxidizing');
      if (plan.config.runFlameTest) {
        lab.handleTriggerFlameTest();
      }
    },
  });

  const buildSnapshot = (): LabRunPayload => {
    const s = lab.saltState;
    return {
      experiment: 'salt',
      title: `Salt Bench ${s.activeSaltCode} (${s.activeCation} / ${s.activeAnion})`,
      mode: lab.isUnknownSaltMode ? 'unknown_challenge' : 'guided',
      integrityScore: s.integrityScore,
      summary:
        s.lastReactionNote ||
        `Inspected test tube #${s.activeTubeIndex + 1} with flame test (${s.flameLabel}) and wet reagents.`,
      payload: {
        activeSaltCode: s.activeSaltCode,
        protocolStep: s.protocolStep,
        flameLabel: s.flameLabel,
      },
    };
  };

  const noop = () => {};
  const rigLabel =
    apparatusBuilder.mode === 'build_rig'
      ? `${apparatusBuilder.stagedIds.length}/${apparatusBuilder.slots.length}`
      : undefined;

  return (
    <>
      <h1 className="visually-hidden">Qualitative Salt Analysis Workbench</h1>
      <LabHeader
        showTitrationControls={false}
        labMode="guided"
        activeUnknownId="sample_a"
        isApparatusBuilder={isApparatusBuilder}
        rigProgressLabel={rigLabel}
        isMuted={isMuted}
        integrityScore={lab.saltState.integrityScore}
        userName={userName}
        saveState={saveState}
        onSaveRun={() => onSaveSnapshot(buildSnapshot())}
        onToggleLabMode={noop}
        onOpenUnknownModal={noop}
        onToggleApparatusBuilder={onToggleApparatusBuilder}
        onToggleMute={onToggleMute}
        onOpenNotebook={noop}
        onOpenDossier={noop}
      />
      <LabBreadcrumbBar
        experimentId="salt"
        isUnknownExam={isUnknownExam}
        isCopilotOpen={isCopilotOpen}
        onToggleCopilot={() => (isCopilotOpen ? onCloseCopilot() : onOpenCopilot())}
      />
      <CanvasErrorBoundary experiment={experiment}>
        <Suspense fallback={<WorkspaceFallback />}>
          <SaltWorkspace
            lab={lab}
            apparatusDrawer={
              <ApparatusCatalog
                isOpen={isApparatusBuilder}
                builder={apparatusBuilder}
                onClose={onCloseApparatusDrawer}
              />
            }
            rigBanner={<RigStatusBanner builder={apparatusBuilder} onOpenDrawer={onOpenApparatusDrawer} />}
            stagedIds={apparatusBuilder.mode === 'build_rig' ? apparatusBuilder.stagedIds : undefined}
            isRigReady={apparatusBuilder.readyCheck.ready}
          />
        </Suspense>
      </CanvasErrorBoundary>
      <LabCopilotBenchWidget
        experiment="salt"
        isUnknownExam={isUnknownExam}
        telemetrySummary={copilotTelemetry}
        telemetrySnapshot={telemetrySnapshot}
        orchestrator={orchestrator}
        isOpen={isCopilotOpen}
        onClose={onCloseCopilot}
      />
    </>
  );
};

const CrystallizationRouteShell: React.FC<RouteShellProps> = ({
  experiment,
  isApparatusBuilder,
  apparatusBuilder,
  isMuted,
  userName,
  saveState,
  isCopilotOpen,
  onOpenCopilot,
  onCloseCopilot,
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useCrystallizationLab(true);
  const isUnknownExam = lab.isUnknownMode;
  const cs = lab.crystallizationState;
  const copilotTelemetry = isUnknownExam
    ? `Temp ${cs.temperatureC.toFixed(1)} C; solvent ${cs.solventVolumeMl.toFixed(1)} mL; burner ${cs.burnerIntensity}; cooling ${cs.coolingMode}; crystallized ${cs.crystallizedMassG.toFixed(2)} g; filtration ${cs.filtrationStatus}; recovered ${cs.collectedCrystalMassG.toFixed(2)} g.`
    : `Solute ${cs.solute}; temp ${cs.temperatureC.toFixed(1)} C; solvent ${cs.solventVolumeMl.toFixed(1)} mL; burner ${cs.burnerIntensity}; cooling ${cs.coolingMode}; crystallized ${cs.crystallizedMassG.toFixed(2)} g; filtration ${cs.filtrationStatus}.`;

  const telemetrySnapshot: LabTelemetrySnapshot = {
    experiment: 'crystallization',
    apparatusMode: apparatusBuilder.mode,
    isRigReady: apparatusBuilder.readyCheck.ready,
    missingApparatusNames: apparatusBuilder.readyCheck.missingNames,
    protocolStep: cs.protocolStep,
    integrityScore: cs.integrityScore,
    solute: isUnknownExam ? undefined : cs.solute,
    temperatureC: Number(cs.temperatureC.toFixed(1)),
    solventVolumeMl: Number(cs.solventVolumeMl.toFixed(1)),
    burnerIntensity: cs.burnerIntensity,
    coolingMode: cs.coolingMode,
    isHotFiltered: cs.isHotFiltered,
    hasSeedCrystal: cs.hasSeedCrystal,
    hasColdWash: cs.hasColdWash,
    undissolvedSoluteG: Number(cs.undissolvedSoluteG.toFixed(2)),
    crystallizedMassG: Number(cs.crystallizedMassG.toFixed(2)),
    filtrationStatus: cs.filtrationStatus,
  };

  const orchestrator = useCopilotOrchestrator({
    experiment: 'crystallization',
    isUnknownExam,
    apparatusBuilder,
    onOpenApparatusDrawer,
    onCloseApparatusDrawer,
    resetExperiment: lab.handleResetCrystallization,
    applyExperimentSetup: (plan: CopilotWorkflowPlan) => {
      if (plan.config.solute) {
        lab.handleSelectCrystallizationSolute(plan.config.solute);
      }
      lab.handleSetCrystallizationBurner(plan.config.burnerIntensity ?? 'low');
    },
  });

  const buildSnapshot = (): LabRunPayload => {
    const s = lab.crystallizationState;
    return {
      experiment: 'crystallization',
      title: `Crystallization (${s.solute})`,
      mode: s.coolingMode,
      summary: `Temp ${s.temperatureC.toFixed(1)} C, crystallized ${s.crystallizedMassG.toFixed(2)} g, filtration ${s.filtrationStatus}, recovered ${s.collectedCrystalMassG.toFixed(2)} g.`,
      payload: {
        solute: s.solute,
        temperatureC: s.temperatureC,
        crystallizedMassG: s.crystallizedMassG,
        collectedCrystalMassG: s.collectedCrystalMassG,
        filtrationStatus: s.filtrationStatus,
      },
    };
  };

  const noop = () => {};
  const rigLabel =
    apparatusBuilder.mode === 'build_rig'
      ? `${apparatusBuilder.stagedIds.length}/${apparatusBuilder.slots.length}`
      : undefined;

  return (
    <>
      <h1 className="visually-hidden">Fractional Crystallization Workbench</h1>
      <LabHeader
        showTitrationControls={false}
        labMode="guided"
        activeUnknownId="sample_a"
        isApparatusBuilder={isApparatusBuilder}
        rigProgressLabel={rigLabel}
        isMuted={isMuted}
        userName={userName}
        saveState={saveState}
        onSaveRun={() => onSaveSnapshot(buildSnapshot())}
        onToggleLabMode={noop}
        onOpenUnknownModal={noop}
        onToggleApparatusBuilder={onToggleApparatusBuilder}
        onToggleMute={onToggleMute}
        onOpenNotebook={noop}
        onOpenDossier={noop}
      />
      <LabBreadcrumbBar
        experimentId="crystallization"
        isUnknownExam={isUnknownExam}
        isCopilotOpen={isCopilotOpen}
        onToggleCopilot={() => (isCopilotOpen ? onCloseCopilot() : onOpenCopilot())}
      />
      <CanvasErrorBoundary experiment={experiment}>
        <Suspense fallback={<WorkspaceFallback />}>
          <CrystallizationWorkspace
            lab={lab}
            apparatusDrawer={
              <ApparatusCatalog
                isOpen={isApparatusBuilder}
                builder={apparatusBuilder}
                onClose={onCloseApparatusDrawer}
              />
            }
            rigBanner={<RigStatusBanner builder={apparatusBuilder} onOpenDrawer={onOpenApparatusDrawer} />}
            stagedIds={apparatusBuilder.mode === 'build_rig' ? apparatusBuilder.stagedIds : undefined}
            isRigReady={apparatusBuilder.readyCheck.ready}
          />
        </Suspense>
      </CanvasErrorBoundary>
      <LabCopilotBenchWidget
        experiment="crystallization"
        isUnknownExam={isUnknownExam}
        telemetrySummary={copilotTelemetry}
        telemetrySnapshot={telemetrySnapshot}
        orchestrator={orchestrator}
        isOpen={isCopilotOpen}
        onClose={onCloseCopilot}
      />
    </>
  );
};

const DistillationRouteShell: React.FC<RouteShellProps> = ({
  experiment,
  isApparatusBuilder,
  apparatusBuilder,
  isMuted,
  userName,
  saveState,
  isCopilotOpen,
  onOpenCopilot,
  onCloseCopilot,
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useDistillationLab(true);
  const isUnknownExam = lab.isUnknownDistillationMode;
  const ds = lab.distillationState;
  const copilotTelemetry = isUnknownExam
    ? `Apparatus ${ds.apparatusMode}; R=${ds.refluxRatio.toFixed(1)}; mantle ${ds.heaterPowerPct}%; water ${ds.isCondenserWaterOn ? 'on' : 'off'}; chips ${ds.hasBoilingChips ? 'yes' : 'no'}; pot temp ${ds.potTempC.toFixed(1)} C; head temp ${ds.headTempC.toFixed(1)} C; total distilled ${ds.totalDistilledMl.toFixed(1)} mL.`
    : `Mixture ${ds.mixtureId}; apparatus ${ds.apparatusMode}; R=${ds.refluxRatio.toFixed(1)}; mantle ${ds.heaterPowerPct}%; water ${ds.isCondenserWaterOn ? 'on' : 'off'}; chips ${ds.hasBoilingChips ? 'yes' : 'no'}; pot temp ${ds.potTempC.toFixed(1)} C; head temp ${ds.headTempC.toFixed(1)} C; total distilled ${ds.totalDistilledMl.toFixed(1)} mL.`;

  const telemetrySnapshot: LabTelemetrySnapshot = {
    experiment: 'distillation',
    apparatusMode: apparatusBuilder.mode,
    isRigReady: apparatusBuilder.readyCheck.ready,
    missingApparatusNames: apparatusBuilder.readyCheck.missingNames,
    protocolStep: ds.protocolStep,
    integrityScore: ds.integrityScore,
    mixtureId: isUnknownExam ? undefined : ds.mixtureId,
    distillationMode: ds.apparatusMode,
    refluxRatio: Number(ds.refluxRatio.toFixed(2)),
    heaterPowerPct: ds.heaterPowerPct,
    potTempC: Number(ds.potTempC.toFixed(1)),
    headTempC: Number(ds.headTempC.toFixed(1)),
    isCondenserWaterOn: ds.isCondenserWaterOn,
    hasBoilingChips: ds.hasBoilingChips,
    bumpingEvents: ds.bumpingEvents,
    uncondensedVaporLossMl: Number(ds.uncondensedVaporLossMl.toFixed(2)),
    activeReceiver: ds.activeReceiver,
    totalDistilledMl: Number(ds.totalDistilledMl.toFixed(1)),
    receiversSummary: (['forerun', 'heart', 'tail'] as const).map((id) => ({
      id,
      label: ds.receivers[id].label,
      volumeMl: Number(ds.receivers[id].volumeMl.toFixed(2)),
      refractiveIndex: Number(ds.receivers[id].refractiveIndex.toFixed(4)),
      avgHeadTempC: Number(ds.receivers[id].avgHeadTempC.toFixed(1)),
    })),
  };

  const orchestrator = useCopilotOrchestrator({
    experiment: 'distillation',
    isUnknownExam,
    apparatusBuilder,
    onOpenApparatusDrawer,
    onCloseApparatusDrawer,
    resetExperiment: lab.handleDistillationReset,
    applyExperimentSetup: (plan: CopilotWorkflowPlan) => {
      if (plan.config.mixtureId) {
        lab.handleDistillationSelectMixture(plan.config.mixtureId);
      }
      if (plan.config.apparatusMode) {
        lab.handleDistillationSelectMode(plan.config.apparatusMode);
      }
      if (plan.config.refluxRatio !== undefined) {
        lab.handleDistillationRefluxRatio(plan.config.refluxRatio);
      }
      if (plan.config.addBoilingChips !== false) {
        lab.handleDistillationAddChips();
      }
      lab.handleDistillationSetWater(plan.config.condenserWaterOn ?? true);
      lab.handleDistillationHeaterPower(plan.config.heaterPowerPct ?? 45);
    },
  });

  const buildSnapshot = (): LabRunPayload => {
    const s = lab.distillationState;
    return {
      experiment: 'distillation',
      title: `Distillation (${s.mixtureId}, ${s.apparatusMode})`,
      mode: lab.isUnknownDistillationMode ? 'unknown_challenge' : s.apparatusMode,
      summary: `Pot ${s.potTempC.toFixed(1)} C, Head ${s.headTempC.toFixed(1)} C, total distilled ${s.totalDistilledMl.toFixed(1)} mL.`,
      payload: {
        mixtureId: s.mixtureId,
        apparatusMode: s.apparatusMode,
        potTempC: s.potTempC,
        headTempC: s.headTempC,
        totalDistilledMl: s.totalDistilledMl,
      },
    };
  };

  const noop = () => {};
  const rigLabel =
    apparatusBuilder.mode === 'build_rig'
      ? `${apparatusBuilder.stagedIds.length}/${apparatusBuilder.slots.length}`
      : undefined;

  return (
    <>
      <h1 className="visually-hidden">Fractional Distillation Workbench</h1>
      <LabHeader
        showTitrationControls={false}
        labMode="guided"
        activeUnknownId="sample_a"
        isApparatusBuilder={isApparatusBuilder}
        rigProgressLabel={rigLabel}
        isMuted={isMuted}
        userName={userName}
        saveState={saveState}
        onSaveRun={() => onSaveSnapshot(buildSnapshot())}
        onToggleLabMode={noop}
        onOpenUnknownModal={noop}
        onToggleApparatusBuilder={onToggleApparatusBuilder}
        onToggleMute={onToggleMute}
        onOpenNotebook={noop}
        onOpenDossier={noop}
      />
      <LabBreadcrumbBar
        experimentId="distillation"
        isUnknownExam={isUnknownExam}
        isCopilotOpen={isCopilotOpen}
        onToggleCopilot={() => (isCopilotOpen ? onCloseCopilot() : onOpenCopilot())}
      />
      <CanvasErrorBoundary experiment={experiment}>
        <Suspense fallback={<WorkspaceFallback />}>
          <DistillationWorkspace
            lab={lab}
            apparatusDrawer={
              <ApparatusCatalog
                isOpen={isApparatusBuilder}
                builder={apparatusBuilder}
                onClose={onCloseApparatusDrawer}
              />
            }
            rigBanner={<RigStatusBanner builder={apparatusBuilder} onOpenDrawer={onOpenApparatusDrawer} />}
            stagedIds={apparatusBuilder.mode === 'build_rig' ? apparatusBuilder.stagedIds : undefined}
            isRigReady={apparatusBuilder.readyCheck.ready}
          />
        </Suspense>
      </CanvasErrorBoundary>
      <LabCopilotBenchWidget
        experiment="distillation"
        isUnknownExam={isUnknownExam}
        telemetrySummary={copilotTelemetry}
        telemetrySnapshot={telemetrySnapshot}
        orchestrator={orchestrator}
        isOpen={isCopilotOpen}
        onClose={onCloseCopilot}
      />
    </>
  );
};

export const LabWorkbenchPage: React.FC = () => {
  const { experimentId } = useParams<{ experimentId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, login, register } = useAuth();

  const [isApparatusBuilder, setIsApparatusBuilder] = useState<boolean>(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pendingSnapshot, setPendingSnapshot] = useState<LabRunPayload | null>(null);

  // In-workbench modal auth state so guests keep live 3D progress when saving
  const [modalMode, setModalMode] = useState<'register' | 'login'>('register');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const isValidExperiment = isExperimentType(experimentId);
  const activeExperiment: ExperimentType = isValidExperiment ? experimentId : 'titration';
  const apparatusBuilder = useApparatusBuilder(activeExperiment);
  const { loadRig } = apparatusBuilder;

  const requestedRigId = searchParams.get('rig');

  useEffect(() => {
    if (!requestedRigId || !user || !isValidExperiment) return;
    let cancelled = false;
    apiClient
      .listSavedRigs(activeExperiment)
      .then((res) => {
        if (cancelled) return;
        const match = res.rigs.find((r) => r.id === requestedRigId);
        if (match) {
          loadRig(match.mode, match.stagedIds);
          if (match.mode === 'build_rig') {
            setIsApparatusBuilder(true);
          }
        }
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('rig');
        setSearchParams(nextParams, { replace: true });
      })
      .catch(() => {
        /* ignore rig load error */
      });
    return () => {
      cancelled = true;
    };
  }, [requestedRigId, user, isValidExperiment, activeExperiment, loadRig, searchParams, setSearchParams]);

  useEffect(() => {
    setSaveState('idle');
  }, [experimentId]);

  useEffect(() => {
    if (saveState === 'saved' || saveState === 'error') {
      const timer = window.setTimeout(() => setSaveState('idle'), 2800);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [saveState]);

  if (!isValidExperiment) {
    return <Navigate to="/labs/titration" replace />;
  }

  const handleToggleMute = () => {
    setIsMuted(audioEngine.toggleMute());
  };

  const handleSaveSnapshot = async (snapshot: LabRunPayload) => {
    if (!user) {
      setPendingSnapshot(snapshot);
      setAuthError(null);
      return;
    }
    setSaveState('saving');
    try {
      await apiClient.createLabRun(snapshot);
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const handleModalAuthSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError(null);

    const alreadySignedIn = Boolean(user);
    if (!alreadySignedIn) {
      if (modalMode === 'register' && authName.trim().length < 2) {
        setAuthError('Enter a student name of at least 2 characters.');
        return;
      }
      if (!authEmail.includes('@')) {
        setAuthError('Enter a valid email address.');
        return;
      }
      if (authPassword.length < (modalMode === 'register' ? 8 : 1)) {
        setAuthError(
          modalMode === 'register' ? 'Password must be at least 8 characters.' : 'Enter your password.'
        );
        return;
      }
    }

    setAuthBusy(true);
    let authenticated = alreadySignedIn;
    try {
      if (!alreadySignedIn) {
        if (modalMode === 'register') {
          await register(authName.trim(), authEmail.trim(), authPassword);
        } else {
          await login(authEmail.trim(), authPassword);
        }
        authenticated = true;
        setAuthPassword('');
      }
      const snapshotToSave = pendingSnapshot;
      if (snapshotToSave) {
        setSaveState('saving');
        await apiClient.createLabRun(snapshotToSave);
        setSaveState('saved');
      }
      setPendingSnapshot(null);
    } catch (err) {
      if (authenticated) {
        setSaveState('error');
      }
      setAuthError(
        err instanceof Error
          ? err.message
          : authenticated
            ? 'Signed in, but could not save the lab run. Please retry.'
            : 'Authentication failed.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFillDemoInModal = () => {
    const demo = createDemoCredentials();
    setModalMode('register');
    setAuthName(demo.name);
    setAuthEmail(demo.email);
    setAuthPassword(demo.password);
    setAuthError(null);
  };

  const commonProps: RouteShellProps = {
    experiment: activeExperiment,
    isApparatusBuilder,
    apparatusBuilder,
    isMuted,
    userName: user?.name ?? null,
    saveState,
    isCopilotOpen,
    onOpenCopilot: () => setIsCopilotOpen(true),
    onCloseCopilot: () => setIsCopilotOpen(false),
    onSaveSnapshot: handleSaveSnapshot,
    onToggleApparatusBuilder: () => setIsApparatusBuilder((prev) => !prev),
    onOpenApparatusDrawer: () => setIsApparatusBuilder(true),
    onCloseApparatusDrawer: () => setIsApparatusBuilder(false),
    onToggleMute: handleToggleMute,
  };

  return (
    <div className="flex flex-col h-dvh w-dvw bg-[#eae5d8] text-neutral-900 overflow-hidden font-sans">
      {experimentId === 'crystallization' ? (
        <CrystallizationRouteShell {...commonProps} />
      ) : experimentId === 'salt' ? (
        <SaltRouteShell {...commonProps} />
      ) : experimentId === 'distillation' ? (
        <DistillationRouteShell {...commonProps} />
      ) : (
        <TitrationRouteShell {...commonProps} />
      )}

      <ModalDialog
        isOpen={pendingSnapshot !== null}
        onClose={() => setPendingSnapshot(null)}
        ariaLabelledBy="save-auth-modal-title"
        className="w-[calc(100vw-2rem)] max-w-md"
      >
        <div className="bg-[#f5f2e9] border border-[#cdc7b5] rounded-xl p-6 space-y-4 text-[#141416]">
          <div className="flex items-start justify-between gap-3 border-b border-[#cdc7b5] pb-3">
            <div>
              <h2 id="save-auth-modal-title" className="text-base font-bold">
                Sign In to Save Your Lab Run
              </h2>
              <p className="text-xs text-neutral-600 mt-0.5">
                Authenticate in place — your current 3D experiment stays open.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingSnapshot(null)}
              aria-label="Close sign in dialog"
              className="p-1 text-neutral-600 hover:text-neutral-950"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!user && (
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setModalMode('register')}
                  className={`px-3 py-1 rounded-md ${
                    modalMode === 'register' ? 'bg-[#141416] text-white' : 'text-neutral-700'
                  }`}
                >
                  Register
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('login')}
                  className={`px-3 py-1 rounded-md ${
                    modalMode === 'login' ? 'bg-[#141416] text-white' : 'text-neutral-700'
                  }`}
                >
                  Sign in
                </button>
              </div>
              <button
                type="button"
                onClick={handleFillDemoInModal}
                className="text-xs font-semibold text-[#d94813] hover:underline"
              >
                Fill demo
              </button>
            </div>
          )}

          <form onSubmit={handleModalAuthSubmit} noValidate className="space-y-3">
            {user ? (
              <p className="text-xs text-neutral-700 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3 py-2">
                Signed in as <strong>{user.email}</strong>. Your lab snapshot is still waiting to
                be saved.
              </p>
            ) : (
              <>
                {modalMode === 'register' && (
                  <div>
                    <label htmlFor="save-modal-name" className="block text-xs font-medium mb-1">
                      Student Name
                    </label>
                    <input
                      id="save-modal-name"
                      type="text"
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      aria-describedby={authError ? 'save-modal-error' : undefined}
                      placeholder="Alex Student"
                      className="lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3 py-2 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="save-modal-email" className="block text-xs font-medium mb-1">
                    Email Address
                  </label>
                  <input
                    id="save-modal-email"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    aria-describedby={authError ? 'save-modal-error' : undefined}
                    placeholder="alex@university.edu"
                    className="lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="save-modal-password" className="block text-xs font-medium mb-1">
                    Password {modalMode === 'register' ? '(10+ chars or 8+ mixed)' : ''}
                  </label>
                  <input
                    id="save-modal-password"
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    aria-describedby={authError ? 'save-modal-error' : undefined}
                    placeholder="••••••••"
                    className="lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <div
              id="save-modal-error"
              role="status"
              aria-live="polite"
              className={
                authError
                  ? 'rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900'
                  : 'visually-hidden'
              }
            >
              {authError ?? ''}
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              {user
                ? 'Retry Save Run'
                : modalMode === 'register'
                  ? 'Create Account & Save Run'
                  : 'Sign In & Save Run'}
            </button>
          </form>
        </div>
      </ModalDialog>
    </div>
  );
};

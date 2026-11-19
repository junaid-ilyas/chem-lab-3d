import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, ChevronRight, Loader2, X } from 'lucide-react';
import { ApparatusCatalog } from '../components/ApparatusCatalog';
import { CanvasErrorBoundary } from '../components/CanvasErrorBoundary';
import { LabHeader } from '../components/LabHeader';
import { ModalDialog } from '../components/ModalDialog';
import { RigStatusBanner } from '../components/RigStatusBanner';
import { EXPERIMENT_CATALOG, isExperimentType } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import { ApparatusBuilderController, useApparatusBuilder } from '../hooks/useApparatusBuilder';
import { useCrystallizationLab } from '../experiments/crystallization/useCrystallizationLab';
import { useDistillationLab } from '../experiments/distillation/useDistillationLab';
import { useSaltAnalysisLab } from '../experiments/salt/useSaltAnalysisLab';
import { useTitrationLab } from '../experiments/titration/useTitrationLab';
import { apiClient, LabRunPayload } from '../services/apiClient';
import { audioEngine } from '../services/audioEngine';
import { createDemoCredentials } from '../services/runArchiveHelpers';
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
    Loading 3D laboratory bench...
  </main>
);

interface RouteShellProps {
  experiment: ExperimentType;
  isApparatusBuilder: boolean;
  apparatusBuilder: ApparatusBuilderController;
  isMuted: boolean;
  userName: string | null;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  onSaveSnapshot: (snapshot: LabRunPayload) => void;
  onToggleApparatusBuilder: () => void;
  onOpenApparatusDrawer: () => void;
  onCloseApparatusDrawer: () => void;
  onToggleMute: () => void;
}

function LabBreadcrumbBar({ experimentId }: { experimentId: ExperimentType }) {
  const descriptor = EXPERIMENT_CATALOG.find((e) => e.id === experimentId);
  return (
    <div className="h-9 border-b border-[#cdc7b5] px-4 flex items-center justify-between bg-[#f5f2e9] shrink-0 text-xs font-mono text-neutral-700">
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

      <Link
        to="/#experiments"
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#d94813] hover:underline whitespace-nowrap shrink-0"
      >
        Switch Practical
        <ArrowRight className="w-3 h-3" />
      </Link>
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
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useTitrationLab();

  const buildSnapshot = (): LabRunPayload => {
    const s = lab.titrationState;
    const eqVol = lab.currentEquivalenceVolume;
    const deltaMl = Math.abs(s.dispensedVolume - eqVol);
    const estimatedScore =
      s.dispensedVolume > 0 ? Math.max(0, Math.round(100 - deltaMl * 25)) : undefined;

    return {
      experiment: 'titration',
      title: `${s.acidType === 'acetic_acid' ? 'CH3COOH' : 'HCl'} (${s.indicator})`,
      mode: lab.labMode === 'unknown_challenge' ? 'unknown_challenge' : 'guided',
      score: estimatedScore,
      integrityScore: lab.integrityScore,
      summary: `Dispensed ${s.dispensedVolume.toFixed(2)} mL NaOH; live simulated pH ${lab.currentPh.toFixed(2)} (target equivalence ${eqVol.toFixed(2)} mL).`,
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
      <LabBreadcrumbBar experimentId="titration" />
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
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useSaltAnalysisLab();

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
      <LabBreadcrumbBar experimentId="salt" />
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
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useCrystallizationLab(true);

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
      <LabBreadcrumbBar experimentId="crystallization" />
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
  onSaveSnapshot,
  onToggleApparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  onToggleMute,
}) => {
  const lab = useDistillationLab(true);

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
      <LabBreadcrumbBar experimentId="distillation" />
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
    </>
  );
};

export const LabWorkbenchPage: React.FC = () => {
  const { experimentId } = useParams<{ experimentId: string }>();
  const { user, login, register } = useAuth();

  const [isApparatusBuilder, setIsApparatusBuilder] = useState<boolean>(false);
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

    setAuthBusy(true);
    try {
      if (modalMode === 'register') {
        await register(authName.trim(), authEmail.trim(), authPassword);
      } else {
        await login(authEmail.trim(), authPassword);
      }
      const snapshotToSave = pendingSnapshot;
      setPendingSnapshot(null);
      setAuthPassword('');
      if (snapshotToSave) {
        setSaveState('saving');
        await apiClient.createLabRun(snapshotToSave);
        setSaveState('saved');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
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

          <form onSubmit={handleModalAuthSubmit} noValidate className="space-y-3">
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
                Password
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
              {modalMode === 'register' ? 'Create Account & Save Run' : 'Sign In & Save Run'}
            </button>
          </form>
        </div>
      </ModalDialog>
    </div>
  );
};

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  canStageItem,
  getBaseAnchorIds,
  getNextAssemblyItem,
} from '../services/apparatusRig';
import { CopilotLaunchMode, CopilotWorkflowPlan } from '../services/apiClient';
import { ExperimentType } from '../types/lab';
import { ApparatusBuilderController } from './useApparatusBuilder';

export interface AssemblySequenceStep {
  slotId: string;
  name: string;
  category: string;
  stepIndex: number;
  totalSteps: number;
}

/**
 * Pure DAG step sequencer for the 3D Apparatus Builder.
 * Computes the exact valid mount sequence starting from base anchors (or supplied stagedIds)
 * so every placed piece satisfies `canStageItem()` prerequisites.
 */
export function computeAssemblySequence(
  experiment: ExperimentType,
  initialStagedIds?: string[]
): AssemblySequenceStep[] {
  const current = initialStagedIds ? [...initialStagedIds] : [...getBaseAnchorIds(experiment)];
  const rawSteps: Array<{ slotId: string; name: string; category: string }> = [];

  for (let guard = 0; guard < 24; guard++) {
    const next = getNextAssemblyItem(experiment, current);
    if (!next) break;
    const check = canStageItem(experiment, current, next.id);
    if (!check.allowed) break;
    current.push(next.id);
    rawSteps.push({
      slotId: next.id,
      name: next.name,
      category: next.category,
    });
  }

  return rawSteps.map((step, idx) => ({
    ...step,
    stepIndex: idx + 1,
    totalSteps: rawSteps.length,
  }));
}

const PENDING_WORKFLOW_STORAGE_KEY = 'chemlab_copilot_pending_workflow_v1';
const PENDING_WORKFLOW_TTL_MS = 15_000;

interface StoredPendingWorkflow {
  plan: CopilotWorkflowPlan;
  chosenMode: CopilotLaunchMode;
  createdAt: number;
}

export function savePendingWorkflowToSession(
  plan: CopilotWorkflowPlan,
  chosenMode: CopilotLaunchMode
): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const payload: StoredPendingWorkflow = {
      plan,
      chosenMode,
      createdAt: Date.now(),
    };
    window.sessionStorage.setItem(PENDING_WORKFLOW_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* ignore storage quota / privacy mode errors */
  }
}

export function consumePendingWorkflowFromSession(
  experiment: ExperimentType
): { plan: CopilotWorkflowPlan; chosenMode: CopilotLaunchMode } | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_WORKFLOW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPendingWorkflow>;
    if (!parsed || !parsed.plan || !parsed.chosenMode || typeof parsed.createdAt !== 'number') {
      window.sessionStorage.removeItem(PENDING_WORKFLOW_STORAGE_KEY);
      return null;
    }
    if (Date.now() - parsed.createdAt > PENDING_WORKFLOW_TTL_MS) {
      window.sessionStorage.removeItem(PENDING_WORKFLOW_STORAGE_KEY);
      return null;
    }
    if (parsed.plan.targetExperiment !== experiment) {
      return null;
    }
    window.sessionStorage.removeItem(PENDING_WORKFLOW_STORAGE_KEY);
    return { plan: parsed.plan, chosenMode: parsed.chosenMode };
  } catch {
    return null;
  }
}

/**
 * Defense-in-depth client guard mirroring server Exam Safe Lockout.
 */
export function sanitizeWorkflowForExamMode(
  plan: CopilotWorkflowPlan,
  activeExperiment: ExperimentType,
  isUnknownExam: boolean
): CopilotWorkflowPlan | null {
  if (!isUnknownExam) return plan;
  if (plan.targetExperiment !== activeExperiment) return null;
  return {
    targetExperiment: activeExperiment,
    defaultMode: 'build_and_start',
    resetFirst: false,
    examSafeAssemblyOnly: true,
    config: {},
    summary: plan.summary,
  };
}

export type OrchestratorStatus = 'idle' | 'running' | 'completed' | 'cancelled';

export interface CopilotOrchestratorController {
  status: OrchestratorStatus;
  activeStepLabel: string | null;
  progressPct: number;
  activeMode: CopilotLaunchMode | null;
  activeCardId: string | null;
  executeCopilotWorkflow: (
    plan: CopilotWorkflowPlan,
    chosenMode: CopilotLaunchMode,
    cardId?: string
  ) => void;
  cancelWorkflow: () => void;
}

export interface UseCopilotOrchestratorOptions {
  experiment: ExperimentType;
  isUnknownExam: boolean;
  apparatusBuilder: ApparatusBuilderController;
  onOpenApparatusDrawer: () => void;
  onCloseApparatusDrawer: () => void;
  resetExperiment: () => void;
  applyExperimentSetup: (plan: CopilotWorkflowPlan) => void;
  stepDelayMs?: number;
}

export function useCopilotOrchestrator({
  experiment,
  isUnknownExam,
  apparatusBuilder,
  onOpenApparatusDrawer,
  onCloseApparatusDrawer,
  resetExperiment,
  applyExperimentSetup,
  stepDelayMs = 450,
}: UseCopilotOrchestratorOptions): CopilotOrchestratorController {
  const navigate = useNavigate();
  const [status, setStatus] = useState<OrchestratorStatus>('idle');
  const [activeStepLabel, setActiveStepLabel] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [activeMode, setActiveMode] = useState<CopilotLaunchMode | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const runTokenRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  const cancelWorkflow = useCallback(() => {
    runTokenRef.current += 1;
    clearScheduledTimers();
    setStatus('cancelled');
    setActiveStepLabel('Workflow cancelled — bench left in current valid state');
  }, [clearScheduledTimers]);

  // Keep latest callbacks in refs so scheduled timers always invoke fresh handlers
  const callbacksRef = useRef({
    apparatusBuilder,
    onOpenApparatusDrawer,
    onCloseApparatusDrawer,
    resetExperiment,
    applyExperimentSetup,
  });
  callbacksRef.current = {
    apparatusBuilder,
    onOpenApparatusDrawer,
    onCloseApparatusDrawer,
    resetExperiment,
    applyExperimentSetup,
  };

  const executeCopilotWorkflow = useCallback(
    (rawPlan: CopilotWorkflowPlan, requestedMode: CopilotLaunchMode, cardId?: string) => {
      const safePlan = sanitizeWorkflowForExamMode(rawPlan, experiment, isUnknownExam);
      if (!safePlan) {
        setStatus('cancelled');
        setActiveStepLabel('Blocked in Exam Safe Mode — unknown sample is protected.');
        return;
      }

      // Cross-lab navigation: persist pending workflow and resume on target bench mount
      if (safePlan.targetExperiment !== experiment) {
        runTokenRef.current += 1;
        clearScheduledTimers();
        savePendingWorkflowToSession(safePlan, requestedMode);
        setStatus('running');
        setActiveMode(requestedMode);
        setActiveCardId(cardId ?? null);
        setProgressPct(10);
        setActiveStepLabel(`Switching to ${safePlan.targetExperiment} workbench…`);
        navigate(`/labs/${safePlan.targetExperiment}`);
        return;
      }

      const chosenMode: CopilotLaunchMode = safePlan.examSafeAssemblyOnly
        ? 'build_and_start'
        : requestedMode;

      runTokenRef.current += 1;
      const myToken = runTokenRef.current;
      clearScheduledTimers();

      setStatus('running');
      setActiveMode(chosenMode);
      setActiveCardId(cardId ?? null);

      const {
        apparatusBuilder: builder,
        onOpenApparatusDrawer: openDrawer,
        onCloseApparatusDrawer: closeDrawer,
        resetExperiment: resetLab,
        applyExperimentSetup: applySetup,
      } = callbacksRef.current;

      // Step 1: Reset experiment state cleanly back to zero when permitted
      if (safePlan.resetFirst && !safePlan.examSafeAssemblyOnly && !isUnknownExam) {
        setActiveStepLabel('Resetting bench to clean starting state…');
        setProgressPct(8);
        resetLab();
      }

      // Branch B: Just Start (Pre-Assembled)
      if (chosenMode === 'quick_start') {
        builder.setMode('pre_assembled');
        closeDrawer();
        setProgressPct(65);
        setActiveStepLabel('Applying experiment configuration & starting…');

        const finishTimer = window.setTimeout(() => {
          if (runTokenRef.current !== myToken) return;
          if (!safePlan.examSafeAssemblyOnly && !isUnknownExam) {
            callbacksRef.current.applyExperimentSetup(safePlan);
          }
          setProgressPct(100);
          setStatus('completed');
          setActiveStepLabel('Pre-assembled bench configured & started');
        }, 180);
        timersRef.current.push(finishTimer);
        return;
      }

      // Branch A: Build Apparatus & Start (step-by-step DAG assembly with 3D drop animations)
      const baseAnchors = getBaseAnchorIds(experiment);
      builder.setMode('build_rig');
      openDrawer();

      const steps = computeAssemblySequence(experiment, baseAnchors);
      const totalSteps = Math.max(1, steps.length);

      setProgressPct(12);
      setActiveStepLabel(`Anchoring base hardware (${baseAnchors.length} base piece)…`);

      steps.forEach((step, idx) => {
        const timer = window.setTimeout(() => {
          if (runTokenRef.current !== myToken) return;
          callbacksRef.current.apparatusBuilder.stageSlotAtomic(step.slotId);
          const pct = Math.min(92, Math.round(15 + ((idx + 1) / totalSteps) * 75));
          setProgressPct(pct);
          setActiveStepLabel(`Mounting ${step.name} (${step.stepIndex}/${step.totalSteps})`);
        }, (idx + 1) * stepDelayMs);
        timersRef.current.push(timer);
      });

      const finalDelay = (steps.length + 1) * stepDelayMs + 220;
      const finishTimer = window.setTimeout(() => {
        if (runTokenRef.current !== myToken) return;
        if (!safePlan.examSafeAssemblyOnly && !isUnknownExam) {
          callbacksRef.current.applyExperimentSetup(safePlan);
        }
        callbacksRef.current.onCloseApparatusDrawer();
        setProgressPct(100);
        setStatus('completed');
        setActiveStepLabel(
          safePlan.examSafeAssemblyOnly
            ? '3D apparatus rig assembled (Exam Safe Mode)'
            : 'Apparatus assembled & experiment started'
        );
      }, finalDelay);
      timersRef.current.push(finishTimer);
    },
    [experiment, isUnknownExam, clearScheduledTimers, navigate, stepDelayMs]
  );

  // Resume pending cross-lab workflow automatically on mount
  useEffect(() => {
    const pending = consumePendingWorkflowFromSession(experiment);
    if (!pending) return;
    const resumeTimer = window.setTimeout(() => {
      executeCopilotWorkflow(pending.plan, pending.chosenMode, 'cross-lab-resume');
    }, 150);
    return () => window.clearTimeout(resumeTimer);
  }, [experiment, executeCopilotWorkflow]);

  return {
    status,
    activeStepLabel,
    progressPct,
    activeMode,
    activeCardId,
    executeCopilotWorkflow,
    cancelWorkflow,
  };
}

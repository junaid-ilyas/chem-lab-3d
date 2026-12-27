import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Hammer,
  Info,
  Loader2,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  apiClient,
  BenchAlert,
  CopilotLaunchMode,
  CopilotMessage,
  CopilotWorkflowPlan,
  LabTelemetrySnapshot,
} from '../services/apiClient';
import { ExperimentType } from '../types/lab';
import { CopilotOrchestratorController } from '../hooks/useCopilotOrchestrator';

export interface LabCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  experiment: ExperimentType;
  isUnknownExam: boolean;
  telemetrySummary?: string;
  telemetrySnapshot?: LabTelemetrySnapshot;
  orchestrator?: CopilotOrchestratorController;
}

interface ChatEntry extends CopilotMessage {
  id: string;
  followUpPrompts?: string[];
  source?: 'gemini' | 'offline_socratic';
  examSafeMode?: boolean;
  detectedAlerts?: BenchAlert[];
  proposedWorkflow?: CopilotWorkflowPlan;
}

const EXPERIMENT_TITLES: Record<ExperimentType, string> = {
  titration: 'Acid-Base Titration',
  salt: 'Qualitative Salt Analysis',
  crystallization: 'Fractional Crystallization',
  distillation: 'Fractional Distillation',
};

const STARTER_CHIPS: Record<ExperimentType, string[]> = {
  titration: [
    'How do I tell if I am approaching the equivalence cliff?',
    'Why does indicator choice depend on the equivalence pH?',
    'How do I avoid overshooting with the burette stopcock?',
    'How do I set up the molarity calculation from my endpoint?',
  ],
  salt: [
    'How should I sequence preliminary and confirmatory tests?',
    'Why is a flame test not enough to confirm a cation alone?',
    'What does it mean if a precipitate dissolves in excess reagent?',
    'How do I narrow down the anion without cross-contamination?',
  ],
  crystallization: [
    'Why should I use the minimum volume of hot solvent?',
    'How does slow cooling vs. ice-bath quenching affect purity?',
    'When should I run hot gravity filtration vs. vacuum filtration?',
    'Why do we wash crystals with ice-cold solvent on the funnel?',
  ],
  distillation: [
    'How do I know when to switch receiving flasks?',
    'Why does still-head temperature differ from pot temperature?',
    'When is a fractionating column better than simple distillation?',
    'What does a flat head-temperature plateau indicate?',
  ],
};

function getHistoryStorageKey(experiment: ExperimentType): string {
  return `chemlab_copilot_history_v1_${experiment}`;
}

function loadStoredMessages(experiment: ExperimentType): ChatEntry[] {
  if (typeof window === 'undefined' || !window.sessionStorage) return [];
  try {
    const raw = window.sessionStorage.getItem(getHistoryStorageKey(experiment));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ChatEntry =>
          item &&
          typeof item.id === 'string' &&
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.content === 'string'
      )
      .slice(-24);
  } catch {
    return [];
  }
}

function saveStoredMessages(experiment: ExperimentType, entries: ChatEntry[]): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(
      getHistoryStorageKey(experiment),
      JSON.stringify(entries.slice(-24))
    );
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Lightweight, XSS-safe chemical formula & scientific symbol formatter.
 * Renders common formulas, ion charges, pKa, and V_eq with proper sub/sup tags.
 */
const CHEM_TOKEN_REGEX =
  /(\b(?:H2SO4|H3PO4|H2C2O4|CH3COOH|C6H5COOH|H2O|CO2|NH3|NH4OH|NH4Cl|KMnO4|NaOH|CuSO4|FeCl3|BaCl2|CaCl2|BaSO4|BaCO3|CaSO4|AgNO3|AgCl|Na2CO3|NaNO3|KNO3|Al2\(SO4\)3|ZnSO4|FeSO4|Cu\(OH\)2|Fe\(OH\)3|Al\(OH\)3|Zn\(OH\)2|Ca\(OH\)2|KAl\(SO4\)2|H2PO4-|HPO4\^?2-|MnO4-|C2O4\^?2-|CO3\^?2-|SO4\^?2-|NO3-|Cu2\+|Fe3\+|Fe2\+|Mn2\+|Al3\+|Zn2\+|Ba2\+|Ca2\+|NH4\+|Na\+|K\+|Cl-|H\+|OH-|I3-|pKa[123]?|V_eq|n_D\^20)\b)/g;

function renderChemToken(token: string, key: string): React.ReactNode {
  if (token === 'V_eq') {
    return (
      <span key={key} className="font-mono">
        V<sub>eq</sub>
      </span>
    );
  }
  if (token === 'n_D^20') {
    return (
      <span key={key} className="font-mono">
        n<sub>D</sub>
        <sup>20</sup>
      </span>
    );
  }
  if (/^pKa[123]?$/.test(token)) {
    const idx = token.slice(3);
    return (
      <span key={key}>
        pK<sub>a{idx}</sub>
      </span>
    );
  }

  // Extract trailing charge (e.g., 2+, 3+, ^2-, +, -)
  let body = token;
  let charge = '';
  const chargeMatch = token.match(/(?:\^?([23]?[+-]))$/);
  if (chargeMatch) {
    charge = chargeMatch[1];
    body = token.slice(0, token.length - chargeMatch[0].length);
  }

  // Split body digits into subscripts
  const parts = body.split(/(\d+)/);
  return (
    <span key={key} className="font-medium">
      {parts.map((part, idx) =>
        /^\d+$/.test(part) ? <sub key={idx}>{part}</sub> : <React.Fragment key={idx}>{part}</React.Fragment>
      )}
      {charge && <sup>{charge}</sup>}
    </span>
  );
}

function formatChemistryText(text: string): React.ReactNode {
  const segments = text.split(CHEM_TOKEN_REGEX);
  if (segments.length === 1) return text;
  return segments.map((segment, index) => {
    if (index % 2 === 1) {
      return renderChemToken(segment, `chem-${index}`);
    }
    return <React.Fragment key={`txt-${index}`}>{segment}</React.Fragment>;
  });
}

function getAlertStyles(severity: BenchAlert['severity']): {
  badgeClass: string;
  Icon: React.FC<{ className?: string }>;
  label: string;
} {
  if (severity === 'hazard') {
    return {
      badgeClass: 'bg-red-100 border-red-300 text-red-900',
      Icon: ShieldAlert,
      label: 'Hazard',
    };
  }
  if (severity === 'warning') {
    return {
      badgeClass: 'bg-amber-100 border-amber-300 text-amber-900',
      Icon: AlertTriangle,
      label: 'Check',
    };
  }
  return {
    badgeClass: 'bg-sky-50 border-sky-200 text-sky-900',
    Icon: Info,
    label: 'Tip',
  };
}

export const LabCopilotDrawer: React.FC<LabCopilotDrawerProps> = ({
  isOpen,
  onClose,
  experiment,
  isUnknownExam,
  telemetrySummary,
  telemetrySnapshot,
  orchestrator,
}) => {
  const [messages, setMessages] = useState<ChatEntry[]>(() => loadStoredMessages(experiment));
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Restore persisted session history when switching experiment bench
  useEffect(() => {
    setMessages(loadStoredMessages(experiment));
    setInputValue('');
    setErrorMessage(null);
    setIsLoading(false);
  }, [experiment]);

  // Persist messages to sessionStorage whenever updated
  useEffect(() => {
    saveStoredMessages(experiment, messages);
  }, [experiment, messages]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOpen]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, orchestrator?.status, orchestrator?.progressPct]);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim().slice(0, 600);
    if (!question || isLoading) return;

    const historyPayload: CopilotMessage[] = messages
      .slice(-8)
      .map((entry) => ({
        role: entry.role,
        content: entry.content.slice(0, 600),
      }));

    const userEntry: ChatEntry = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
    };

    setMessages((prev) => [...prev, userEntry]);
    setInputValue('');
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await apiClient.askLabCopilot({
        experiment,
        question,
        isUnknownExam,
        telemetrySummary: telemetrySummary?.slice(0, 800),
        telemetrySnapshot,
        history: historyPayload.length > 0 ? historyPayload : undefined,
      });

      const assistantEntry: ChatEntry = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        followUpPrompts: res.followUpPrompts,
        source: res.source,
        examSafeMode: res.examSafeMode,
        detectedAlerts: res.detectedAlerts,
        proposedWorkflow: res.proposedWorkflow,
      };
      setMessages((prev) => [...prev, assistantEntry]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to reach the Socratic Lab Copilot right now.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendQuestion(inputValue);
  };

  const handleClear = () => {
    setMessages([]);
    setErrorMessage(null);
    saveStoredMessages(experiment, []);
  };

  const handleRunWorkflow = (
    plan: CopilotWorkflowPlan,
    mode: CopilotLaunchMode,
    cardId: string
  ) => {
    orchestrator?.executeCopilotWorkflow(plan, mode, cardId);
  };

  if (!isOpen) {
    return null;
  }

  const starterChips = STARTER_CHIPS[experiment];
  const startFromZeroChip = isUnknownExam
    ? 'Auto-assemble the 3D apparatus rig step by step'
    : 'Build the apparatus and start this experiment from scratch';

  const isOrchestratorRunning = orchestrator?.status === 'running';

  return (
    <aside
      role="dialog"
      aria-label="Socratic AI Lab Copilot"
      aria-modal="false"
      className="fixed top-0 right-0 bottom-0 z-40 w-full max-w-[400px] bg-[#f5f2e9] text-[#141416] border-l border-[#cdc7b5] shadow-2xl flex flex-col font-sans"
    >
      {/* Header */}
      <div className="px-4 py-3.5 bg-[#141416] text-[#f5f2e9] border-b border-neutral-800 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#d94813] shrink-0" />
              <h2 className="text-sm font-bold tracking-tight truncate">
                Socratic Lab Copilot
              </h2>
            </div>
            <p className="text-[11px] font-mono text-neutral-400 mt-0.5 truncate">
              {EXPERIMENT_TITLES[experiment]}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                title="Reset conversation"
                aria-label="Reset copilot conversation"
                className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Close Copilot (Esc)"
              aria-label="Close Socratic Lab Copilot"
              className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode badge */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          {isUnknownExam ? (
            <span
              data-testid="exam-safe-mode-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#d94813]/20 border border-[#d94813]/60 text-[#ff936b] text-[11px] font-mono font-semibold"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Exam Safe Mode
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-800 border border-neutral-700 text-neutral-300 text-[11px] font-mono">
              <BookOpenCheck className="w-3.5 h-3.5 text-[#d94813] shrink-0" />
              Guided Socratic Mode
            </span>
          )}
          <span className="text-[10px] font-mono text-neutral-500">ESC to close</span>
        </div>
      </div>

      {/* Exam Safe Mode notice */}
      {isUnknownExam && (
        <div className="px-4 py-2 bg-[#eae5d8] border-b border-[#cdc7b5] text-[11px] text-neutral-700 leading-snug shrink-0">
          Unknown exam active: server-enforced guard prevents revealing concentrations,
          equivalence volumes, ions, solutes, or mixture identities.
        </div>
      )}

      {/* Active Orchestrator Progress Strip (visible across lab switches or mid-assembly) */}
      {orchestrator && orchestrator.status === 'running' && (
        <div className="px-4 py-2.5 bg-[#141416] text-[#f5f2e9] border-b border-neutral-800 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-mono text-[#ff936b] truncate">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span className="truncate">{orchestrator.activeStepLabel ?? 'Running bench workflow…'}</span>
            </span>
            <button
              type="button"
              onClick={orchestrator.cancelWorkflow}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-800 hover:bg-red-900/70 text-[10px] font-mono text-neutral-200 border border-neutral-700 shrink-0"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              Cancel
            </button>
          </div>
          <div className="h-1.5 w-full rounded-full bg-neutral-800 overflow-hidden">
            <div
              className="h-full bg-[#d94813] transition-all duration-300"
              style={{ width: `${orchestrator.progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Messages & Starter Chips */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5"
      >
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-[#cdc7b5] bg-[#eae5d8]/70 p-3.5 text-xs text-neutral-800 leading-relaxed">
              <p className="font-semibold text-[#141416] mb-1">
                Benchside Chemistry Instructor
              </p>
              <p>
                Ask about technique, equilibria, live bench alerts, or tell me to{' '}
                <span className="font-semibold text-[#141416]">
                  {isUnknownExam
                    ? 'auto-assemble your 3D apparatus rig'
                    : 'build the apparatus and start an experiment from scratch'}
                </span>
                . I guide your reasoning with targeted Socratic questions.
              </p>
            </div>

            {/* Start From Zero Quick Action Chip */}
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1.5">
                Start From Zero
              </p>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void sendQuestion(startFromZeroChip)}
                className="w-full text-left text-xs px-3 py-2.5 rounded-lg border border-[#d94813]/50 bg-[#d94813]/10 hover:bg-[#d94813]/20 text-[#141416] font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
              >
                <Hammer className="w-3.5 h-3.5 text-[#d94813] shrink-0" />
                <span>{startFromZeroChip}</span>
              </button>
            </div>

            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-2">
                Socratic Starter Prompts
              </p>
              <div className="flex flex-col gap-1.5">
                {starterChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendQuestion(chip)}
                    className="text-left text-xs px-3 py-2 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] hover:border-[#d94813] hover:bg-[#eae5d8] text-[#141416] transition-colors disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((entry, idx) => {
            const isUser = entry.role === 'user';
            const isLatestAssistant = !isUser && idx === messages.length - 1;
            const workflow = entry.proposedWorkflow;
            const isThisCardRunning =
              isOrchestratorRunning && orchestrator?.activeCardId === entry.id;
            const isThisCardCompleted =
              orchestrator?.status === 'completed' && orchestrator?.activeCardId === entry.id;

            return (
              <div
                key={entry.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                {/* Deterministic bench alert pills */}
                {!isUser && entry.detectedAlerts && entry.detectedAlerts.length > 0 && (
                  <div className="mb-1.5 flex flex-wrap gap-1 max-w-[95%]">
                    {entry.detectedAlerts.slice(0, 3).map((alert) => {
                      const { badgeClass, Icon, label } = getAlertStyles(alert.severity);
                      return (
                        <span
                          key={alert.id}
                          title={alert.socraticHint}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono ${badgeClass}`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span className="font-semibold uppercase">{label}:</span>
                          <span className="truncate max-w-[230px]">{alert.summary}</span>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-[#141416] text-[#f5f2e9] rounded-br-sm'
                      : 'bg-[#eae5d8] border border-[#cdc7b5] text-[#141416] rounded-bl-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap">
                    {isUser ? entry.content : formatChemistryText(entry.content)}
                  </p>

                  {/* Interactive 1-Click Workflow Launch Confirmation Card */}
                  {!isUser && workflow && orchestrator && (
                    <div
                      data-testid="copilot-workflow-card"
                      className="mt-2.5 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold text-[#d94813]">
                          <Hammer className="w-3 h-3" />
                          {workflow.examSafeAssemblyOnly
                            ? 'Exam-Safe Rig Assembly'
                            : `Launch Plan · ${EXPERIMENT_TITLES[workflow.targetExperiment]}`}
                        </span>
                        {workflow.targetExperiment !== experiment && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-700">
                            Switches Lab
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-neutral-700 leading-snug">
                        {formatChemistryText(workflow.summary)}
                      </p>

                      {isThisCardRunning ? (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between text-[10px] font-mono text-neutral-700">
                            <span className="truncate pr-2">
                              {orchestrator.activeStepLabel ?? 'Executing…'}
                            </span>
                            <span className="shrink-0">{orchestrator.progressPct}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#dad5c6] overflow-hidden">
                            <div
                              className="h-full bg-[#d94813] transition-all duration-300"
                              style={{ width: `${orchestrator.progressPct}%` }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={orchestrator.cancelWorkflow}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-neutral-400 bg-white hover:bg-red-50 hover:border-red-300 text-[11px] font-semibold text-neutral-800 transition-colors"
                          >
                            <Square className="w-3 h-3 fill-current text-red-600" />
                            Cancel Assembly
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-1.5 pt-0.5">
                          <button
                            type="button"
                            disabled={isOrchestratorRunning}
                            onClick={() =>
                              handleRunWorkflow(workflow, 'build_and_start', entry.id)
                            }
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                              workflow.defaultMode === 'build_and_start' ||
                              workflow.examSafeAssemblyOnly
                                ? 'bg-[#d94813] text-white hover:bg-[#b83b0e]'
                                : 'bg-[#eae5d8] text-[#141416] border border-[#cdc7b5] hover:border-[#d94813]'
                            }`}
                          >
                            <Hammer className="w-3 h-3 shrink-0" />
                            <span>
                              {workflow.examSafeAssemblyOnly
                                ? 'Assemble 3D Rig'
                                : 'Build Rig & Start'}
                            </span>
                          </button>

                          {!workflow.examSafeAssemblyOnly && (
                            <button
                              type="button"
                              disabled={isOrchestratorRunning}
                              onClick={() =>
                                handleRunWorkflow(workflow, 'quick_start', entry.id)
                              }
                              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                                workflow.defaultMode === 'quick_start'
                                  ? 'bg-[#d94813] text-white hover:bg-[#b83b0e]'
                                  : 'bg-[#141416] text-[#f5f2e9] hover:bg-neutral-800'
                              }`}
                            >
                              <Play className="w-3 h-3 shrink-0" />
                              <span>Just Start</span>
                            </button>
                          )}
                        </div>
                      )}

                      {isThisCardCompleted && (
                        <div className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-700 pt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{orchestrator.activeStepLabel}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {!isUser && entry.source && (
                    <div className="mt-2 pt-1.5 border-t border-[#cdc7b5]/80 flex items-center justify-between gap-2 text-[10px] font-mono text-neutral-500">
                      <span>
                        {entry.source === 'gemini' ? 'Gemini Socratic' : 'Offline Socratic'}
                      </span>
                      {entry.examSafeMode && (
                        <span className="text-[#d94813] font-semibold">Exam-Safe</span>
                      )}
                    </div>
                  )}
                </div>

                {isLatestAssistant &&
                  entry.followUpPrompts &&
                  entry.followUpPrompts.length > 0 &&
                  !isLoading && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                      {entry.followUpPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendQuestion(prompt)}
                          className="text-left text-[11px] px-2.5 py-1 rounded-full border border-[#cdc7b5] bg-[#f5f2e9] hover:border-[#d94813] hover:text-[#d94813] text-neutral-700 transition-colors"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            );
          })
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs font-mono text-neutral-600 px-3 py-2 rounded-lg bg-[#eae5d8] border border-[#cdc7b5] w-fit">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d94813]" />
            <span>Thinking through your bench data...</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[#cdc7b5] bg-[#eae5d8] shrink-0"
      >
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            maxLength={600}
            disabled={isLoading}
            placeholder={
              isUnknownExam
                ? 'Ask a bench question or assemble rig...'
                : 'Ask a question or "build & start acetic acid titration"...'
            }
            aria-label="Ask the Socratic Lab Copilot a question"
            className="flex-1 min-w-0 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] px-3 py-2 text-xs text-[#141416] placeholder:text-neutral-500 focus:outline-none focus:border-[#d94813] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || inputValue.trim().length === 0}
            aria-label="Send question"
            className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-[#d94813] text-white hover:bg-[#b83b0e] disabled:opacity-45 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-neutral-500">
          <span>Zero-RAG telemetry · Socratic guidance</span>
          <span>{inputValue.length}/600</span>
        </div>
      </form>
    </aside>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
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
      <span key={key} className="font-medium">
        V<sub>eq</sub>
      </span>
    );
  }
  if (token === 'n_D^20') {
    return (
      <span key={key} className="font-medium">
        n<sub>D</sub>
        <sup>20</sup>
      </span>
    );
  }
  if (/^pKa[123]?$/.test(token)) {
    const idx = token.slice(3);
    return (
      <span key={key} className="font-medium">
        pK<sub>a{idx}</sub>
      </span>
    );
  }

  let body = token;
  let charge = '';
  const chargeMatch = token.match(/(?:\^?([23]?[+-]))$/);
  if (chargeMatch) {
    charge = chargeMatch[1];
    body = token.slice(0, token.length - chargeMatch[0].length);
  }

  const parts = body.split(/(\d+)/);
  return (
    <span key={key} className="font-medium">
      {parts.map((part, idx) =>
        /^\d+$/.test(part) ? (
          <sub key={idx}>{part}</sub>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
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

function formatInlineChemistryAndBold(text: string): React.ReactNode {
  const boldSegments = text.split(/(\*\*[^*]+\*\*)/g);
  return boldSegments.map((seg, i) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={`b-${i}`} className="font-semibold text-[#141416]">
          {formatChemistryText(seg.slice(2, -2))}
        </strong>
      );
    }
    return <React.Fragment key={`r-${i}`}>{formatChemistryText(seg)}</React.Fragment>;
  });
}

function renderListItemText(text: string): React.ReactNode {
  if (!text.startsWith('**')) {
    const colonIdx = text.indexOf(':');
    if (colonIdx > 1 && colonIdx <= 34) {
      const label = text.slice(0, colonIdx + 1);
      const rest = text.slice(colonIdx + 1);
      return (
        <>
          <strong className="font-semibold text-[#141416]">{formatChemistryText(label)}</strong>
          {formatInlineChemistryAndBold(rest)}
        </>
      );
    }
  }
  return formatInlineChemistryAndBold(text);
}

/**
 * Renders assistant replies as scannable structured blocks:
 * - Bullet/numbered lists become semantic <ul>/<ol> with crisp vermilion markers
 * - Multi-sentence prose is split into scannable bullet points + a highlighted guiding question
 */
function renderStructuredAssistantReply(content: string): React.ReactNode {
  const rawLines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const hasExplicitList = rawLines.some((line) => /^(?:[-*•]\s+|\d+\.\s+)/.test(line));

  if (hasExplicitList) {
    type Block =
      | { type: 'paragraph'; text: string }
      | { type: 'ul'; items: string[] }
      | { type: 'ol'; items: string[] };

    const blocks: Block[] = [];
    for (const line of rawLines) {
      const ulMatch = line.match(/^[-*•]\s+(.+)$/);
      const olMatch = line.match(/^\d+\.\s+(.+)$/);
      if (ulMatch) {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'ul') {
          last.items.push(ulMatch[1].trim());
        } else {
          blocks.push({ type: 'ul', items: [ulMatch[1].trim()] });
        }
      } else if (olMatch) {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'ol') {
          last.items.push(olMatch[1].trim());
        } else {
          blocks.push({ type: 'ol', items: [olMatch[1].trim()] });
        }
      } else {
        blocks.push({ type: 'paragraph', text: line });
      }
    }

    let guidingQuestion: string | null = null;
    const lastBlock = blocks[blocks.length - 1];
    if (
      blocks.length > 1 &&
      lastBlock &&
      lastBlock.type === 'paragraph' &&
      lastBlock.text.endsWith('?')
    ) {
      guidingQuestion = lastBlock.text;
      blocks.pop();
    }

    return (
      <div className="space-y-2.5 text-[13.5px] leading-[1.55] text-[#141416]">
        {blocks.map((block, idx) => {
          if (block.type === 'ul') {
            return (
              <ul key={`ul-${idx}`} className="space-y-1.5 ps-0.5">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="flex items-start gap-2">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#d94813] shrink-0 mt-[7px]"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 text-neutral-800">{renderListItemText(item)}</span>
                  </li>
                ))}
              </ul>
            );
          }
          if (block.type === 'ol') {
            return (
              <ol key={`ol-${idx}`} className="space-y-1.5">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="flex items-start gap-2">
                    <span className="text-[12px] font-semibold tabular-nums text-[#b83b0e] shrink-0 mt-[1px] min-w-[16px]">
                      {itemIdx + 1}.
                    </span>
                    <span className="min-w-0 text-neutral-800">{renderListItemText(item)}</span>
                  </li>
                ))}
              </ol>
            );
          }
          return (
            <p
              key={`p-${idx}`}
              className={idx === 0 ? 'font-medium text-[#141416]' : 'text-neutral-800'}
            >
              {formatInlineChemistryAndBold(block.text)}
            </p>
          );
        })}

        {guidingQuestion && (
          <div className="rounded-xl bg-[#f1ece0] px-3 py-2 text-[13px] leading-[1.5] text-[#141416] border-l-2 border-[#d94813]">
            {formatInlineChemistryAndBold(guidingQuestion)}
          </div>
        )}
      </div>
    );
  }

  // Fallback for prose-only replies: split into scannable bullet points + highlighted final question
  const sentences = content
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    return (
      <p className="text-[13.5px] leading-[1.6] text-[#141416]">
        {formatInlineChemistryAndBold(content)}
      </p>
    );
  }

  const lastSentence = sentences[sentences.length - 1];
  const hasTrailingQuestion = lastSentence.endsWith('?');
  const bodySentences = hasTrailingQuestion ? sentences.slice(0, -1) : sentences;

  return (
    <div className="space-y-2.5 text-[13.5px] leading-[1.55] text-[#141416]">
      {bodySentences.length === 1 ? (
        <p className="text-neutral-800">{formatInlineChemistryAndBold(bodySentences[0])}</p>
      ) : (
        <ul className="space-y-1.5 ps-0.5">
          {bodySentences.map((sentence, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#d94813] shrink-0 mt-[7px]"
                aria-hidden="true"
              />
              <span className="min-w-0 text-neutral-800">
                {formatInlineChemistryAndBold(sentence)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {hasTrailingQuestion && (
        <div className="rounded-xl bg-[#f1ece0] px-3 py-2 text-[13px] leading-[1.5] text-[#141416] border-l-2 border-[#d94813]">
          {formatInlineChemistryAndBold(lastSentence)}
        </div>
      )}
    </div>
  );
}

function renderWorkflowSteps(summary: string): React.ReactNode {
  const cleaned = summary.replace(/\.$/, '');
  const parts = cleaned
    .split(/,\s*(?:and\s+)?|\s+and\s+/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 2);

  if (parts.length < 2) {
    return (
      <p className="text-[12.5px] text-neutral-800 leading-snug">
        {formatChemistryText(summary)}
      </p>
    );
  }

  return (
    <ul className="space-y-1 text-[12.5px] text-neutral-800 leading-snug">
      {parts.map((step, idx) => {
        const capitalized = step.charAt(0).toUpperCase() + step.slice(1);
        return (
          <li key={idx} className="flex items-start gap-2">
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#141416]/45 shrink-0 mt-[6px]"
              aria-hidden="true"
            />
            <span>{formatChemistryText(capitalized)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function getAlertStyles(severity: BenchAlert['severity']): {
  surfaceClass: string;
  iconClass: string;
  Icon: React.FC<{ className?: string; strokeWidth?: number; absoluteStrokeWidth?: boolean }>;
  label: string;
} {
  if (severity === 'hazard') {
    return {
      surfaceClass: 'bg-red-950/[0.06] text-red-950',
      iconClass: 'text-red-700',
      Icon: ShieldAlert,
      label: 'Hazard',
    };
  }
  if (severity === 'warning') {
    return {
      surfaceClass: 'bg-amber-950/[0.07] text-amber-950',
      iconClass: 'text-amber-700',
      Icon: AlertTriangle,
      label: 'Check',
    };
  }
  return {
    surfaceClass: 'bg-sky-950/[0.06] text-sky-950',
    iconClass: 'text-sky-700',
    Icon: Info,
    label: 'Note',
  };
}

const ELEVATED_SURFACE_SHADOW =
  '[box-shadow:0_0_0_1px_oklch(0_0_0/0.06),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)]';
const ELEVATED_SURFACE_HOVER =
  'hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.10),0_1px_2px_-1px_oklch(0_0_0/0.08),0_3px_6px_0_oklch(0_0_0/0.06)]';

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
  const [isAiOnline, setIsAiOnline] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    apiClient
      .getAiStatus()
      .then((res) => {
        if (!cancelled) {
          setIsAiOnline(Boolean(res.online));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAiOnline(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    setMessages(loadStoredMessages(experiment));
    setInputValue('');
    setErrorMessage(null);
    setIsLoading(false);
  }, [experiment]);

  useEffect(() => {
    saveStoredMessages(experiment, messages);
  }, [experiment, messages]);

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

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOpen]);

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

      setIsAiOnline(res.source === 'gemini');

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
  const remainingChars = 600 - inputValue.length;

  return (
    <aside
      role="dialog"
      aria-label="Socratic Lab Copilot"
      aria-modal="false"
      className="fixed top-0 right-0 bottom-0 z-40 w-full max-w-[420px] bg-[#f5f2e9] text-[#141416] flex flex-col font-sans [box-shadow:-1px_0_0_oklch(0_0_0/0.08),-12px_0_32px_oklch(0_0_0/0.12)]"
    >
      {/* Header */}
      <header className="px-5 pt-4 pb-3.5 bg-[#141416] text-[#f5f2e9] shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles
                className="w-4 h-4 text-[#d94813] shrink-0"
                strokeWidth={2.25}
                absoluteStrokeWidth
              />
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] leading-tight truncate">
                Socratic Lab Copilot
              </h2>
              {isAiOnline && (
                <span
                  data-testid="copilot-online-indicator"
                  className="inline-flex items-center gap-1.5 ps-2 pe-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-medium shrink-0 [box-shadow:0_0_0_1px_oklch(0.70_0.17_162/0.32)] border border-transparent"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  Online
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-neutral-400 mt-1 truncate">
              {EXPERIMENT_TITLES[experiment]}
            </p>
          </div>

          <div className="flex items-center gap-1 -me-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                title="Clear conversation"
                aria-label="Clear copilot conversation"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Close Copilot (Esc)"
              aria-label="Close Socratic Lab Copilot"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
            >
              <X className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
            </button>
          </div>
        </div>

        {/* Mode status row */}
        <div className="mt-3 flex items-center justify-between gap-2">
          {isUnknownExam ? (
            <span
              data-testid="exam-safe-mode-badge"
              className="inline-flex items-center gap-1.5 ps-2.5 pe-3 py-1 rounded-full bg-[#d94813]/20 text-[#ff9d78] text-[12px] font-medium [box-shadow:0_0_0_1px_oklch(0.62_0.19_38/0.45)] border border-transparent"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              Exam Safe Mode
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 ps-2.5 pe-3 py-1 rounded-full bg-white/[0.07] text-neutral-200 text-[12px] font-medium [box-shadow:0_0_0_1px_oklch(1_0_0/0.10)] border border-transparent">
              <BookOpenCheck
                className="w-3.5 h-3.5 text-[#e86335] shrink-0"
                strokeWidth={2}
                absoluteStrokeWidth
              />
              Guided Socratic Mode
            </span>
          )}
          <span className="text-[11.5px] text-neutral-500">Esc to close</span>
        </div>
      </header>

      {/* Exam Safe Mode notice */}
      {isUnknownExam && (
        <div className="px-5 py-2.5 bg-[#eae5d8] text-[12.5px] text-neutral-800 leading-snug shrink-0">
          Unknown exam active. Answer spoilers, preset swaps, and sample resets are locked.
        </div>
      )}

      {/* Active Orchestrator Progress Strip */}
      {orchestrator && orchestrator.status === 'running' && (
        <div className="px-5 py-3 bg-[#1d1d20] text-[#f5f2e9] shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="inline-flex items-center gap-2 font-medium text-[#ff9d78] min-w-0">
              <Loader2
                className="w-3.5 h-3.5 animate-spin shrink-0"
                strokeWidth={2}
                absoluteStrokeWidth
              />
              <span className="truncate">
                {orchestrator.activeStepLabel ?? 'Running bench workflow…'}
              </span>
            </span>
            <button
              type="button"
              onClick={orchestrator.cancelWorkflow}
              className="inline-flex items-center gap-1.5 ps-2 pe-2.5 py-1 rounded-md bg-white/10 hover:bg-red-500/25 text-[11.5px] font-medium text-neutral-100 transition-colors shrink-0 [-webkit-tap-highlight-color:transparent]"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              Cancel
            </button>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#d94813] transition-all duration-300"
              style={{ width: `${orchestrator.progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Scrollable conversation stream (overscroll contained) */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 space-y-5"
      >
        {messages.length === 0 ? (
          <div className="space-y-5">
            {/* Editorial intro block — surface tone step, no hairline box */}
            <div className="rounded-2xl bg-[#ebe6d9] p-4 space-y-1.5">
              <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#141416]">
                Benchside Chemistry Instructor
              </p>
              <p className="text-[13.5px] text-neutral-700 leading-[1.55]">
                Ask about technique, equilibria, or live bench alerts — or tell me to{' '}
                <span className="font-medium text-[#141416]">
                  {isUnknownExam
                    ? 'auto-assemble your 3D apparatus rig'
                    : 'build the apparatus and start an experiment from scratch'}
                </span>
                .
              </p>
            </div>

            {/* Start From Zero primary action */}
            <div className="space-y-2">
              <p className="text-[12px] font-medium text-neutral-600 px-0.5">
                Start from zero
              </p>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void sendQuestion(startFromZeroChip)}
                className={`group w-full text-left text-[13.5px] ps-3.5 pe-4 py-3 rounded-xl bg-[#d94813] hover:bg-[#c23e0e] text-white font-medium flex items-center justify-between gap-3 transition-all active:scale-[0.99] motion-reduce:active:scale-100 disabled:opacity-50 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5f2e9]`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Hammer
                    className="w-4 h-4 shrink-0"
                    strokeWidth={2}
                    absoluteStrokeWidth
                  />
                  <span className="leading-snug">{startFromZeroChip}</span>
                </span>
                <ArrowUpRight
                  className="w-4 h-4 shrink-0 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                  strokeWidth={2}
                  absoluteStrokeWidth
                />
              </button>
            </div>

            {/* Socratic Starter Prompts */}
            <div className="space-y-2">
              <p className="text-[12px] font-medium text-neutral-600 px-0.5">
                Suggested questions
              </p>
              <div className="flex flex-col gap-2">
                {starterChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendQuestion(chip)}
                    className={`group w-full text-left text-[13.5px] leading-snug px-3.5 py-2.5 rounded-xl bg-[#faf8f2] hover:bg-white text-[#141416] border border-transparent ${ELEVATED_SURFACE_SHADOW} ${ELEVATED_SURFACE_HOVER} flex items-center justify-between gap-3 transition-all active:scale-[0.99] motion-reduce:active:scale-100 disabled:opacity-50 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                  >
                    <span>{chip}</span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 shrink-0 text-neutral-400 group-hover:text-[#d94813] transition-colors"
                      strokeWidth={1.75}
                      absoluteStrokeWidth
                    />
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

            if (isUser) {
              return (
                <div key={entry.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-[#141416] text-[#f5f2e9] px-4 py-2.5 text-[14px] leading-[1.5]">
                    <p className="whitespace-pre-wrap">{entry.content}</p>
                  </div>
                </div>
              );
            }

            return (
              <div key={entry.id} className="flex flex-col items-start gap-2.5">
                {/* Deterministic bench alert pills */}
                {entry.detectedAlerts && entry.detectedAlerts.length > 0 && (
                  <div className="flex flex-col gap-1.5 w-full">
                    {entry.detectedAlerts.slice(0, 3).map((alert) => {
                      const { surfaceClass, iconClass, Icon, label } = getAlertStyles(
                        alert.severity
                      );
                      return (
                        <div
                          key={alert.id}
                          title={alert.socraticHint}
                          className={`flex items-start gap-2 px-3 py-2 rounded-xl text-[12.5px] leading-snug ${surfaceClass}`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 mt-0.5 ${iconClass}`}
                            strokeWidth={2}
                            absoluteStrokeWidth
                          />
                          <p className="min-w-0">
                            <span className="font-semibold">{label}: </span>
                            <span>{alert.summary}</span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Assistant response surface (outer radius 16px, p-4 -> inner card radius 12px) */}
                <div
                  className={`w-full rounded-2xl bg-[#faf8f2] text-[#141416] p-4 border border-transparent ${ELEVATED_SURFACE_SHADOW} space-y-3`}
                >
                  {renderStructuredAssistantReply(entry.content)}

                  {/* Interactive 1-Click Workflow Launch Confirmation Card (concentric radii) */}
                  {workflow && orchestrator && (
                    <div
                      data-testid="copilot-workflow-card"
                      className="rounded-xl bg-[#ebe6d9] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#b83b0e]">
                          <Hammer
                            className="w-3.5 h-3.5 shrink-0"
                            strokeWidth={2}
                            absoluteStrokeWidth
                          />
                          {workflow.examSafeAssemblyOnly
                            ? 'Exam-Safe Rig Assembly'
                            : EXPERIMENT_TITLES[workflow.targetExperiment]}
                        </span>
                        {workflow.targetExperiment !== experiment && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#141416]/10 text-[#141416]">
                            Switches lab
                          </span>
                        )}
                      </div>

                      {renderWorkflowSteps(workflow.summary)}

                      {isThisCardRunning ? (
                        <div className="space-y-2 pt-0.5">
                          <div className="flex items-center justify-between gap-2 text-[12px] text-neutral-700">
                            <span className="truncate">
                              {orchestrator.activeStepLabel ?? 'Executing…'}
                            </span>
                            <span className="shrink-0 font-medium tabular-nums">
                              {orchestrator.progressPct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#d94813] transition-all duration-300"
                              style={{ width: `${orchestrator.progressPct}%` }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={orchestrator.cancelWorkflow}
                            className={`w-full inline-flex items-center justify-center gap-1.5 ps-3 pe-3.5 py-2 rounded-lg bg-[#faf8f2] hover:bg-red-50 text-[12.5px] font-semibold text-[#141416] border border-transparent ${ELEVATED_SURFACE_SHADOW} transition-colors [-webkit-tap-highlight-color:transparent]`}
                          >
                            <Square className="w-3 h-3 fill-current text-red-600" />
                            Cancel assembly
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={isOrchestratorRunning}
                            onClick={() =>
                              handleRunWorkflow(workflow, 'build_and_start', entry.id)
                            }
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 ps-3 pe-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-all active:scale-[0.985] motion-reduce:active:scale-100 disabled:opacity-50 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                              workflow.defaultMode === 'build_and_start' ||
                              workflow.examSafeAssemblyOnly
                                ? 'bg-[#d94813] text-white hover:bg-[#b83b0e]'
                                : `bg-[#faf8f2] text-[#141416] border border-transparent ${ELEVATED_SURFACE_SHADOW} ${ELEVATED_SURFACE_HOVER}`
                            }`}
                          >
                            <Hammer
                              className="w-3.5 h-3.5 shrink-0"
                              strokeWidth={2}
                              absoluteStrokeWidth
                            />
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
                              className={`flex-1 inline-flex items-center justify-center gap-1.5 ps-3 pe-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-all active:scale-[0.985] motion-reduce:active:scale-100 disabled:opacity-50 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                                workflow.defaultMode === 'quick_start'
                                  ? 'bg-[#d94813] text-white hover:bg-[#b83b0e]'
                                  : 'bg-[#141416] text-[#f5f2e9] hover:bg-neutral-800'
                              }`}
                            >
                              <Play
                                className="w-3.5 h-3.5 shrink-0 translate-x-[1.5px]"
                                strokeWidth={2}
                                absoluteStrokeWidth
                              />
                              <span>Just Start</span>
                            </button>
                          )}
                        </div>
                      )}

                      {isThisCardCompleted && (
                        <div className="flex items-center gap-1.5 text-[12px] font-medium text-emerald-800 pt-0.5">
                          <CheckCircle2
                            className="w-3.5 h-3.5 shrink-0"
                            strokeWidth={2}
                            absoluteStrokeWidth
                          />
                          <span>{orchestrator.activeStepLabel}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quiet source attribution without hairline divider */}
                  {entry.source && (
                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-neutral-500 pt-0.5">
                      <span>
                        {entry.source === 'gemini' ? 'Gemini Socratic' : 'Offline Socratic'}
                      </span>
                      {entry.examSafeMode && (
                        <span className="text-[#c23e0e] font-medium">Exam-safe guard active</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Follow-up prompt suggestions */}
                {isLatestAssistant &&
                  entry.followUpPrompts &&
                  entry.followUpPrompts.length > 0 &&
                  !isLoading && (
                    <div className="flex flex-col gap-1.5 w-full">
                      {entry.followUpPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendQuestion(prompt)}
                          className={`group w-full text-left text-[13px] leading-snug px-3.5 py-2 rounded-xl bg-[#ebe6d9]/75 hover:bg-[#faf8f2] text-neutral-800 hover:text-[#141416] border border-transparent hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.07),0_1px_2px_0_oklch(0_0_0/0.05)] flex items-center justify-between gap-2.5 transition-all active:scale-[0.99] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                        >
                          <span>{prompt}</span>
                          <ArrowUpRight
                            className="w-3.5 h-3.5 shrink-0 text-neutral-400 group-hover:text-[#d94813] transition-colors"
                            strokeWidth={1.75}
                            absoluteStrokeWidth
                          />
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            );
          })
        )}

        {isLoading && (
          <div
            className={`inline-flex items-center gap-2 text-[13px] text-neutral-700 px-3.5 py-2.5 rounded-xl bg-[#faf8f2] border border-transparent ${ELEVATED_SURFACE_SHADOW}`}
          >
            <Loader2
              className="w-4 h-4 animate-spin text-[#d94813]"
              strokeWidth={2}
              absoluteStrokeWidth
            />
            <span>Reviewing your bench telemetry…</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl bg-red-950/[0.06] px-3.5 py-2.5 text-[13px] text-red-950"
          >
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
              strokeWidth={2}
              absoluteStrokeWidth
            />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Composer (concentric outer 14px / padding 6px -> inner button 8px) */}
      <form
        onSubmit={handleSubmit}
        className="px-4 pt-3 pb-4 bg-[#ebe6d9] shrink-0"
      >
        <div className="flex items-center gap-1.5 rounded-[14px] bg-[#faf8f2] p-1.5 border border-[#c5bea9] focus-within:border-[#d94813] focus-within:ring-2 focus-within:ring-[#d94813]/20 transition-all">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            maxLength={600}
            disabled={isLoading}
            placeholder={
              isUnknownExam
                ? 'Ask a bench question or assemble rig…'
                : 'Ask a question or "build & start titration"…'
            }
            aria-label="Ask the Socratic Lab Copilot a question"
            className="flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-[14px] text-[#141416] placeholder:text-neutral-500 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || inputValue.trim().length === 0}
            aria-label="Send question"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-[#d94813] text-white hover:bg-[#b83b0e] active:scale-[0.96] motion-reduce:active:scale-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-1"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} absoluteStrokeWidth />
            ) : (
              <Send
                className="w-4 h-4 -translate-x-[0.5px] translate-y-[0.5px] rtl:-scale-x-100"
                strokeWidth={2}
                absoluteStrokeWidth
              />
            )}
          </button>
        </div>

        <div className="mt-2 px-1 flex items-center justify-between text-[11.5px] text-neutral-600">
          <span>Enter to send</span>
          <span
            className={`tabular-nums ${
              remainingChars <= 60 ? 'text-[#c23e0e] font-medium' : 'text-neutral-500'
            }`}
          >
            {inputValue.length}/600
          </span>
        </div>
      </form>
    </aside>
  );
};

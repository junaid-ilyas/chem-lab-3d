import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { apiClient, CopilotMessage } from '../services/apiClient';
import { ExperimentType } from '../types/lab';

export interface LabCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  experiment: ExperimentType;
  isUnknownExam: boolean;
  telemetrySummary?: string;
}

interface ChatEntry extends CopilotMessage {
  id: string;
  followUpPrompts?: string[];
  source?: 'gemini' | 'offline_socratic';
  examSafeMode?: boolean;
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

export const LabCopilotDrawer: React.FC<LabCopilotDrawerProps> = ({
  isOpen,
  onClose,
  experiment,
  isUnknownExam,
  telemetrySummary,
}) => {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Reset conversation when switching to a different experiment bench
  useEffect(() => {
    setMessages([]);
    setInputValue('');
    setErrorMessage(null);
    setIsLoading(false);
  }, [experiment]);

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
  }, [messages, isLoading]);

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
        history: historyPayload.length > 0 ? historyPayload : undefined,
      });

      const assistantEntry: ChatEntry = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        followUpPrompts: res.followUpPrompts,
        source: res.source,
        examSafeMode: res.examSafeMode,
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
  };

  if (!isOpen) {
    return null;
  }

  const starterChips = STARTER_CHIPS[experiment];

  return (
    <aside
      role="dialog"
      aria-label="Socratic AI Lab Copilot"
      aria-modal="false"
      className="fixed top-0 right-0 bottom-0 z-40 w-full max-w-[390px] bg-[#f5f2e9] text-[#141416] border-l border-[#cdc7b5] shadow-2xl flex flex-col font-sans"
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
                Ask about technique, equilibria, indicator transitions, or how to interpret your
                live observations. I will guide your reasoning with targeted questions rather than
                giving away the final answer.
              </p>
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
            return (
              <div
                key={entry.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-[#141416] text-[#f5f2e9] rounded-br-sm'
                      : 'bg-[#eae5d8] border border-[#cdc7b5] text-[#141416] rounded-bl-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{entry.content}</p>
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
            placeholder="Ask a bench question..."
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
          <span>Socratic guidance · no direct exam spoilers</span>
          <span>{inputValue.length}/600</span>
        </div>
      </form>
    </aside>
  );
};

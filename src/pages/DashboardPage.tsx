import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  FileText,
  Flame,
  FlaskConical,
  Gem,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  Thermometer,
  Trash2,
  X,
} from 'lucide-react';
import { ApparatusSchematic } from '../components/ApparatusSchematic';
import { EXPERIMENT_CATALOG } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import { apiClient, LabRunRecord, SavedRigRecord } from '../services/apiClient';
import { exportRunsToCsv } from '../services/runArchiveHelpers';
import { ExperimentType } from '../types/lab';

type DashboardView = 'overview' | 'runs' | 'rigs';

const DISCIPLINE_LABEL: Record<ExperimentType, string> = {
  titration: 'Analytical',
  salt: 'Qualitative',
  crystallization: 'Crystallization',
  distillation: 'Distillation',
};

const CARD_BLURB: Record<ExperimentType, string> = {
  titration: 'Burette titration, live pH curve, and meniscus parallax.',
  salt: 'Flame tests, anion checks, and cation precipitation.',
  crystallization: 'Hot filtration, cooling curves, and seed nucleation.',
  distillation: 'Vigreux column VLE, dew-point tracking, and cuts.',
};

const EXPERIMENT_SHORT_NAME: Record<ExperimentType, string> = {
  titration: 'Titration',
  salt: 'Salt Analysis',
  crystallization: 'Crystallization',
  distillation: 'Distillation',
};

const EXPERIMENT_ICON: Record<ExperimentType, React.FC<{ className?: string; strokeWidth?: number; absoluteStrokeWidth?: boolean }>> = {
  titration: FlaskConical,
  salt: Flame,
  crystallization: Gem,
  distillation: Thermometer,
};

const PANEL_SURFACE =
  'rounded-2xl bg-[#faf8f2] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.06),0_2px_6px_-2px_oklch(0_0_0/0.04),0_12px_24px_-10px_oklch(0_0_0/0.08)]';

const WHITE_CONTROL =
  'bg-white hover:bg-[#fcfbf8] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.1),0_1px_2px_0_oklch(0_0_0/0.04)] hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.16),0_2px_4px_0_oklch(0_0_0/0.06)]';

const ACRONYM_MAP: Record<string, string> = {
  ph: 'pH',
  ml: 'mL',
  id: 'ID',
  naoh: 'NaOH',
  hcl: 'HCl',
  bacl2: 'BaCl₂',
  agno3: 'AgNO₃',
  nh4oh: 'NH₄OH',
  dp: 'dP',
  vle: 'VLE',
  uv: 'UV',
  csv: 'CSV',
};

function formatModeLabel(mode: string): string {
  const normalized = mode.trim().toLowerCase();
  if (normalized === 'guided_lab') return 'Guided Lab';
  if (normalized === 'unknown_challenge') return 'Unknown Exam';
  if (normalized === 'pre_assembled') return 'Pre-Assembled';
  if (normalized === 'build_rig') return 'Build Rig';
  if (normalized === 'sandbox') return 'Sandbox';
  return mode
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatPayloadKey(rawKey: string): string {
  const spaced = rawKey
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();

  return spaced
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase();
      if (ACRONYM_MAP[lower]) return ACRONYM_MAP[lower];
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function formatPayloadValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  if (typeof value === 'string') {
    return value.length > 64 ? `${value.slice(0, 61)}…` : value;
  }
  if (Array.isArray(value)) {
    return `${value.length} ${value.length === 1 ? 'entry' : 'entries'}`;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>);
    return `${keys.length} ${keys.length === 1 ? 'field' : 'fields'}`;
  }
  return String(value);
}

function formatPayloadEntries(payload: Record<string, unknown>): Array<{ label: string; value: string }> {
  const entries = Object.entries(payload ?? {});
  return entries.slice(0, 8).map(([key, value]) => ({
    label: formatPayloadKey(key),
    value: formatPayloadValue(value),
  }));
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getScoreTone(value: number): string {
  if (value >= 85) return 'text-[#166534]';
  if (value >= 65) return 'text-[#92400e]';
  return 'text-[#b8360b]';
}

export const DashboardPage: React.FC = () => {
  const { user, loading, logout, enterGuestMode } = useAuth();

  const [activeView, setActiveView] = useState<DashboardView>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [runs, setRuns] = useState<LabRunRecord[]>([]);
  const [rigs, setRigs] = useState<SavedRigRecord[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingRigId, setDeletingRigId] = useState<string | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [rawJsonRunId, setRawJsonRunId] = useState<string | null>(null);

  const [filterExperiment, setFilterExperiment] = useState<'all' | ExperimentType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!user) {
      setRuns([]);
      setRigs([]);
      setRunsError(null);
      setExpandedRunId(null);
      setRawJsonRunId(null);
      return;
    }

    let cancelled = false;
    setLoadingRuns(true);
    setRunsError(null);
    Promise.all([
      apiClient.listLabRuns(),
      apiClient.listSavedRigs().catch(() => ({ rigs: [] as SavedRigRecord[] })),
    ])
      .then(([runRes, rigRes]) => {
        if (!cancelled) {
          setRuns(runRes.runs);
          setRigs(rigRes.rigs);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRunsError(err instanceof Error ? err.message : 'Unable to load saved runs.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRuns(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const metrics = useMemo(() => {
    const scored = runs.filter((r) => typeof r.score === 'number');
    const integrity = runs.filter((r) => typeof r.integrityScore === 'number');
    const meanScore =
      scored.length > 0
        ? Math.round(scored.reduce((acc, r) => acc + (r.score ?? 0), 0) / scored.length)
        : null;
    const meanIntegrity =
      integrity.length > 0
        ? Math.round(
            integrity.reduce((acc, r) => acc + (r.integrityScore ?? 0), 0) / integrity.length
          )
        : null;

    const countsByExp: Record<ExperimentType, number> = {
      titration: 0,
      salt: 0,
      crystallization: 0,
      distillation: 0,
    };
    for (const run of runs) {
      countsByExp[run.experiment] += 1;
    }

    const latestExperiment: ExperimentType | null = runs.length > 0 ? runs[0].experiment : null;
    return { meanScore, meanIntegrity, countsByExp, latestExperiment };
  }, [runs]);

  const filteredRuns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return runs.filter((run) => {
      if (filterExperiment !== 'all' && run.experiment !== filterExperiment) return false;
      if (!q) return true;
      const expTitle = EXPERIMENT_CATALOG.find((e) => e.id === run.experiment)?.title ?? run.experiment;
      return (
        run.title.toLowerCase().includes(q) ||
        run.summary.toLowerCase().includes(q) ||
        formatModeLabel(run.mode).toLowerCase().includes(q) ||
        expTitle.toLowerCase().includes(q)
      );
    });
  }, [runs, filterExperiment, searchQuery]);

  const primaryBench = useMemo(() => {
    const targetId: ExperimentType = metrics.latestExperiment ?? 'titration';
    const exp = EXPERIMENT_CATALOG.find((item) => item.id === targetId) ?? EXPERIMENT_CATALOG[0];
    return {
      route: exp.route,
      label: metrics.latestExperiment
        ? `Resume ${EXPERIMENT_SHORT_NAME[exp.id]}`
        : 'Launch Titration Bench',
    };
  }, [metrics.latestExperiment]);

  const handleSelectView = (view: DashboardView) => {
    setActiveView(view);
    setMobileNavOpen(false);
  };

  const handleBenchNavigate = () => {
    if (!user) enterGuestMode();
    setMobileNavOpen(false);
  };

  const handleDeleteRun = async (runId: string) => {
    setDeletingId(runId);
    setRunsError(null);
    try {
      await apiClient.deleteLabRun(runId);
      setRuns((prev) => prev.filter((r) => r.id !== runId));
      if (expandedRunId === runId) setExpandedRunId(null);
      if (rawJsonRunId === runId) setRawJsonRunId(null);
    } catch (err) {
      setRunsError(err instanceof Error ? err.message : 'Could not delete saved run.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteRig = async (rigId: string) => {
    setDeletingRigId(rigId);
    setRunsError(null);
    try {
      await apiClient.deleteSavedRig(rigId);
      setRigs((prev) => prev.filter((r) => r.id !== rigId));
    } catch (err) {
      setRunsError(err instanceof Error ? err.message : 'Could not delete saved rig.');
    } finally {
      setDeletingRigId(null);
    }
  };

  const toggleRunDetails = (runId: string) => {
    setExpandedRunId((prev) => {
      if (prev === runId) {
        if (rawJsonRunId === runId) setRawJsonRunId(null);
        return null;
      }
      return runId;
    });
  };

  const clearArchiveFilters = () => {
    setFilterExperiment('all');
    setSearchQuery('');
  };

  const userInitial = user?.name?.trim().charAt(0).toUpperCase() || 'U';

  const renderSidebarContent = (isDrawer = false) => {
    const viewItems: Array<{
      id: DashboardView;
      label: string;
      icon: React.FC<{ className?: string; strokeWidth?: number; absoluteStrokeWidth?: boolean }>;
      count?: number;
    }> = [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'runs', label: 'Run Archive', icon: ClipboardList, count: user ? runs.length : undefined },
      { id: 'rigs', label: 'Saved Rigs', icon: Bookmark, count: user ? rigs.length : undefined },
    ];

    return (
      <div className="flex flex-col h-full">
        {/* Brand header */}
        <div className="h-16 px-4 flex items-center justify-between gap-2 shrink-0">
          <Link
            to="/"
            onClick={() => setMobileNavOpen(false)}
            className="inline-flex items-center gap-2.5 rounded-lg pe-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
          >
            <span className="w-8 h-8 rounded-full bg-white border border-[#d6cfbe] flex items-center justify-center text-[#d94813] shrink-0">
              <FlaskConical className="w-4 h-4" strokeWidth={2.25} absoluteStrokeWidth />
            </span>
            <span className="font-bold text-[15.5px] tracking-[-0.015em] text-[#141416]">
              ChemLab <span className="text-[#a83208]">3D</span>
            </span>
          </Link>

          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close workspace navigation"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
            >
              <X className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
            </button>
          )}
        </div>

        {/* Navigation sections */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-2 space-y-6">
          <nav aria-label="Dashboard views" className="space-y-1">
            <p className="px-2.5 pb-1 text-[12.5px] font-medium text-neutral-600">Workspace</p>
            {viewItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectView(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative w-full h-9 px-2.5 rounded-[9px] flex items-center justify-between gap-2 text-[13.5px] transition-[background-color,color,box-shadow] [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                    isActive
                      ? 'bg-white text-[#141416] font-semibold border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.07),0_1px_2px_0_oklch(0_0_0/0.05)]'
                      : 'text-neutral-700 hover:text-[#141416] hover:bg-black/[0.045] font-medium border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute start-0 top-2 bottom-2 w-[3px] rounded-full bg-[#d94813]"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#d94813]' : 'text-neutral-500'}`}
                      strokeWidth={isActive ? 2 : 1.75}
                      absoluteStrokeWidth
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-[12px] tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive ? 'bg-[#f2ede1] text-[#141416]' : 'text-neutral-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <nav aria-label="3D Workbenches" className="space-y-1">
            <p className="px-2.5 pb-1 text-[12.5px] font-medium text-neutral-600">Workbenches</p>
            {EXPERIMENT_CATALOG.map((exp) => {
              const Icon = EXPERIMENT_ICON[exp.id];
              return (
                <Link
                  key={exp.id}
                  to={exp.route}
                  onClick={handleBenchNavigate}
                  className="w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-[13.5px] font-medium text-neutral-700 hover:text-[#141416] hover:bg-black/[0.045] transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                >
                  <Icon
                    className="w-4 h-4 text-neutral-500 shrink-0"
                    strokeWidth={1.75}
                    absoluteStrokeWidth
                  />
                  <span className="truncate">{EXPERIMENT_SHORT_NAME[exp.id]}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Account footer */}
        <div className="mt-auto border-t border-[#ddd6c6] p-3 space-y-2 shrink-0">
          {user ? (
            <>
              <Link
                to="/account"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5 p-2 rounded-[10px] hover:bg-black/[0.045] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
              >
                <span className="w-8 h-8 rounded-full bg-[#141416] text-[#faf8f2] text-[13px] font-semibold flex items-center justify-center shrink-0">
                  {userInitial}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold text-[#141416] truncate leading-tight">
                    {user.name}
                  </span>
                  <span className="block text-[12px] text-neutral-600 truncate leading-tight mt-0.5">
                    {user.email}
                  </span>
                </span>
              </Link>

              <div className="flex items-center justify-between gap-2 px-1">
                <Link
                  to="/"
                  onClick={() => setMobileNavOpen(false)}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-neutral-600 hover:text-[#141416] py-1 px-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                >
                  <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" strokeWidth={1.75} absoluteStrokeWidth />
                  <span>Home</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    void logout();
                  }}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#a83208] hover:text-[#8a2705] hover:bg-[#d94813]/[0.08] py-1 px-2 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
                >
                  <LogOut className="w-3.5 h-3.5 rtl:-scale-x-100" strokeWidth={1.75} absoluteStrokeWidth />
                  <span>Sign out</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <div className="px-1.5">
                <p className="text-[13px] font-semibold text-[#141416]">Guest session</p>
                <p className="text-[12px] text-neutral-600 leading-snug mt-0.5">
                  Sign in to save runs and rigs.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  to="/login"
                  className={`h-8 rounded-[8px] ${WHITE_CONTROL} text-[12.5px] font-semibold text-[#141416] flex items-center justify-center transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="h-8 rounded-[8px] bg-[#141416] hover:bg-[#242428] text-[12.5px] font-semibold text-[#faf8f2] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                >
                  Register
                </Link>
              </div>
              <Link
                to="/"
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-neutral-600 hover:text-[#141416] py-1 px-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
              >
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" strokeWidth={1.75} absoluteStrokeWidth />
                <span>Back to home</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderRunLedger = (items: LabRunRecord[]) => (
    <div className={`${PANEL_SURFACE} overflow-hidden`}>
      {/* Desktop header row */}
      <div className="hidden md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_82px_86px_118px_auto] items-center gap-4 px-5 py-2.5 bg-[#f2ede1] border-b border-[#e5dfd0] text-[12.5px] font-medium text-neutral-600">
        <span>Experiment &amp; Run</span>
        <span>Mode</span>
        <span className="text-right">Score</span>
        <span className="text-right">Integrity</span>
        <span>Recorded</span>
        <span className="w-[104px] text-right">Actions</span>
      </div>

      <div>
        {items.map((run) => {
          const isExpanded = expandedRunId === run.id;
          const showRaw = rawJsonRunId === run.id;
          const expShort = EXPERIMENT_SHORT_NAME[run.experiment] ?? run.experiment;
          const formattedEntries = formatPayloadEntries(run.payload);

          return (
            <div key={run.id} className="border-b border-[#ece7da] last:border-b-0 bg-white">
              {/* Desktop row */}
              <div className="hidden md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_82px_86px_118px_auto] items-center gap-4 px-5 py-3.5 hover:bg-[#fcfbf8] transition-colors">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex shrink-0 px-2 py-0.5 rounded-md bg-[#f2ede1] text-[#141416] text-[11.5px] font-medium">
                      {expShort}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRunDetails(run.id)}
                      className="text-[14px] font-semibold text-[#141416] hover:text-[#a83208] truncate text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
                    >
                      {run.title}
                    </button>
                  </div>
                </div>

                <span className="text-[13px] text-neutral-600 truncate">
                  {formatModeLabel(run.mode)}
                </span>

                <span
                  className={`text-[13.5px] font-semibold text-right tabular-nums ${
                    typeof run.score === 'number' ? getScoreTone(run.score) : 'text-neutral-400'
                  }`}
                >
                  {typeof run.score === 'number' ? `${run.score.toFixed(0)}%` : '—'}
                </span>

                <span className="text-[13.5px] font-medium text-neutral-800 text-right tabular-nums">
                  {typeof run.integrityScore === 'number' ? `${run.integrityScore}%` : '—'}
                </span>

                <span className="text-[13px] text-neutral-600 tabular-nums">
                  {formatShortDate(run.createdAt)}
                </span>

                <div className="w-[104px] flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleRunDetails(run.id)}
                    aria-expanded={isExpanded}
                    className={`h-8 ps-2.5 pe-2 rounded-[8px] ${WHITE_CONTROL} text-[12.5px] font-medium text-[#141416] inline-flex items-center gap-1 transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
                  >
                    <span>Details</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.75} absoluteStrokeWidth />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.75} absoluteStrokeWidth />
                    )}
                  </button>

                  <Link
                    to={`/labs/${run.experiment}`}
                    aria-label={`Reopen ${expShort} bench`}
                    title={`Reopen ${expShort}`}
                    className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                  >
                    <ArrowRight className="w-3.5 h-3.5 rtl:-scale-x-100" strokeWidth={1.75} absoluteStrokeWidth />
                  </Link>
                </div>
              </div>

              {/* Mobile card row */}
              <div className="md:hidden p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                      <span className="px-2 py-0.5 rounded-md bg-[#f2ede1] text-[#141416] font-medium">
                        {expShort}
                      </span>
                      <span className="text-neutral-600">{formatModeLabel(run.mode)}</span>
                    </div>
                    <h3 className="text-[14.5px] font-semibold text-[#141416] leading-snug">
                      {run.title}
                    </h3>
                    <p className="text-[12.5px] text-neutral-600 tabular-nums">
                      {formatShortDate(run.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 text-right">
                    {typeof run.score === 'number' && (
                      <div>
                        <div className="text-[11px] text-neutral-500">Score</div>
                        <div className={`text-[14px] font-bold tabular-nums ${getScoreTone(run.score)}`}>
                          {run.score.toFixed(0)}%
                        </div>
                      </div>
                    )}
                    {typeof run.integrityScore === 'number' && (
                      <div>
                        <div className="text-[11px] text-neutral-500">Integrity</div>
                        <div className="text-[14px] font-semibold text-[#141416] tabular-nums">
                          {run.integrityScore}%
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleRunDetails(run.id)}
                    aria-expanded={isExpanded}
                    className={`h-8 ps-3 pe-2.5 rounded-[8px] ${WHITE_CONTROL} text-[12.5px] font-medium text-[#141416] inline-flex items-center gap-1 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                  >
                    <span>{isExpanded ? 'Hide details' : 'Details'}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.75} absoluteStrokeWidth />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.75} absoluteStrokeWidth />
                    )}
                  </button>

                  <Link
                    to={`/labs/${run.experiment}`}
                    className="h-8 px-3 rounded-[8px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                  >
                    <span>Reopen</span>
                  </Link>
                </div>
              </div>

              {/* Inline formatted inspection panel */}
              {isExpanded && (
                <div className="bg-[#faf8f2] border-t border-[#ece7da] px-4 sm:px-5 py-4 space-y-4">
                  <p className="text-[13.5px] leading-relaxed text-neutral-700 max-w-3xl">
                    {run.summary}
                  </p>

                  {formattedEntries.length > 0 && (
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {formattedEntries.map((entry) => (
                        <div
                          key={entry.label}
                          className="rounded-[10px] bg-white border border-[#e6e0d2] px-3 py-2"
                        >
                          <dt className="text-[11.5px] text-neutral-500 truncate">{entry.label}</dt>
                          <dd className="text-[13.5px] font-semibold text-[#141416] tabular-nums truncate mt-0.5">
                            {entry.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={apiClient.getRunCertificateUrl(run.id)}
                        download
                        className={`h-8 ps-2.5 pe-3 rounded-[8px] ${WHITE_CONTROL} text-[12.5px] font-medium text-[#141416] inline-flex items-center gap-1.5 transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                      >
                        <FileText className="w-3.5 h-3.5 text-[#d94813]" strokeWidth={1.75} absoluteStrokeWidth />
                        <span>Certificate</span>
                      </a>

                      <Link
                        to={`/labs/${run.experiment}`}
                        className="h-8 ps-3 pe-2.5 rounded-[8px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                      >
                        <span>Reopen bench</span>
                        <ArrowRight className="w-3.5 h-3.5 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
                      </Link>

                      <button
                        type="button"
                        disabled={deletingId === run.id}
                        onClick={() => void handleDeleteRun(run.id)}
                        aria-label={`Delete run ${run.title}`}
                        className="h-8 ps-2.5 pe-3 rounded-[8px] text-[12.5px] font-medium text-[#a83208] hover:text-[#8a2705] hover:bg-[#d94813]/[0.08] disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} absoluteStrokeWidth />
                        <span>{deletingId === run.id ? 'Deleting…' : 'Delete'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setRawJsonRunId(showRaw ? null : run.id)}
                      className="text-[12.5px] font-medium text-neutral-600 hover:text-[#141416] underline decoration-neutral-400/70 underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
                    >
                      {showRaw ? 'Hide raw data' : 'Show raw data'}
                    </button>
                  </div>

                  {showRaw && (
                    <pre className="rounded-[10px] bg-[#141416] text-[#f5f2e9] p-3.5 text-xs font-mono overflow-x-auto">
                      <code>{JSON.stringify(run.payload, null, 2)}</code>
                    </pre>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderRigCard = (rig: SavedRigRecord) => {
    const expShort = EXPERIMENT_SHORT_NAME[rig.experiment] ?? rig.experiment;
    const modeText = rig.mode === 'build_rig' ? 'Build Rig' : 'Pre-Assembled';
    return (
      <article
        key={rig.id}
        className={`${PANEL_SURFACE} p-4 flex flex-col justify-between gap-4`}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="px-2 py-0.5 rounded-md bg-[#efe9da] text-[#141416] font-medium">
              {expShort}
            </span>
            <span className="text-neutral-500 tabular-nums">{formatShortDate(rig.updatedAt)}</span>
          </div>
          <div>
            <h3 className="text-[14.5px] font-semibold text-[#141416] truncate">{rig.name}</h3>
            <p className="text-[12.5px] text-neutral-600 mt-0.5 tabular-nums">
              {rig.stagedIds.length} {rig.stagedIds.length === 1 ? 'component' : 'components'} · {modeText}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Link
            to={`/labs/${rig.experiment}?rig=${encodeURIComponent(rig.id)}`}
            className="flex-1 h-9 ps-3.5 pe-3 rounded-[9px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
          >
            <span>Load in workbench</span>
            <ArrowRight className="w-3.5 h-3.5 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
          </Link>
          <button
            type="button"
            disabled={deletingRigId === rig.id}
            onClick={() => void handleDeleteRig(rig.id)}
            aria-label={`Delete rig ${rig.name}`}
            className={`w-9 h-9 rounded-[9px] ${WHITE_CONTROL} inline-flex items-center justify-center text-neutral-600 hover:text-[#a83208] disabled:opacity-50 transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="lab-editorial-shell min-h-dvh bg-[#e8e2d4] text-[#141416] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar Rail */}
      <aside className="hidden lg:flex w-[248px] shrink-0 sticky top-0 h-dvh bg-[#f5f2e9] border-r border-[#d5cebc] flex-col">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile / Tablet Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#f5f2e9]/95 backdrop-blur-sm border-b border-[#d5cebc] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open workspace navigation"
            aria-expanded={mobileNavOpen}
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#141416] hover:bg-black/[0.06] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} absoluteStrokeWidth />
          </button>

          <Link
            to="/"
            className="inline-flex items-center gap-2 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-md"
          >
            <span className="w-7 h-7 rounded-full bg-white border border-[#d6cfbe] flex items-center justify-center text-[#d94813] shrink-0">
              <FlaskConical className="w-3.5 h-3.5" strokeWidth={2.25} absoluteStrokeWidth />
            </span>
            <span className="font-bold text-[15px] tracking-[-0.015em] text-[#141416] truncate">
              ChemLab <span className="text-[#a83208]">3D</span>
            </span>
          </Link>
        </div>

        {user ? (
          <Link
            to={primaryBench.route}
            className="h-8 px-3 rounded-[8px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[12.5px] font-semibold inline-flex items-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
          >
            Open bench
          </Link>
        ) : (
          <Link
            to="/login"
            className={`h-8 px-3 rounded-[8px] ${WHITE_CONTROL} text-[12.5px] font-semibold text-[#141416] inline-flex items-center shrink-0 transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
          >
            Sign in
          </Link>
        )}
      </header>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-black/45"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full bg-[#f5f2e9] border-r border-[#d5cebc] shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace Stage */}
      <main className="flex-1 min-w-0 px-5 sm:px-8 lg:px-10 py-7 sm:py-9 max-w-[1200px] w-full mx-auto space-y-7">
        {runsError && (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-xl border border-[#c23e0e]/35 bg-[#fdf6f3] px-4 py-3 text-[13.5px] text-[#9e2c07]"
          >
            {runsError}
          </div>
        )}

        {activeView === 'overview' && (
          <>
            {/* Greeting & primary launch */}
            <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-tight text-[#141416]">
                  {user ? `Welcome back, ${user.name}` : 'Laboratory Workspace'}
                </h1>
                <p className="text-[14px] text-neutral-600 text-balance">
                  Launch a 3D station, inspect saved runs, or reload an apparatus rig.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {user && runs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => exportRunsToCsv(runs)}
                    className={`h-10 ps-3.5 pe-4 rounded-[10px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] inline-flex items-center gap-2 transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
                  >
                    <Download className="w-4 h-4 text-[#d94813]" strokeWidth={1.75} absoluteStrokeWidth />
                    <span>Export CSV</span>
                  </button>
                )}

                <Link
                  to={primaryBench.route}
                  onClick={handleBenchNavigate}
                  className="h-10 ps-4 pe-3.5 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#e8e2d4]"
                >
                  <span>{primaryBench.label}</span>
                  <ArrowRight className="w-4 h-4 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
                </Link>
              </div>
            </header>

            {/* Guest Workspace Notice */}
            {!loading && !user && (
              <section className={`${PANEL_SURFACE} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                <div className="space-y-1 max-w-2xl">
                  <h2 className="text-[15px] font-semibold text-[#141416]">
                    Working in guest mode
                  </h2>
                  <p className="text-[13.5px] leading-relaxed text-neutral-600">
                    All four 3D stations are open. Sign in to save runs, certificates, and rigs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to="/login"
                    className={`h-9 px-4 rounded-[9px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] inline-flex items-center justify-center transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className="h-9 px-4 rounded-[9px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13.5px] font-semibold inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                  >
                    Create account
                  </Link>
                </div>
              </section>
            )}

            {/* 4-Metric Summary Strip */}
            {user && (
              <section
                aria-label="Laboratory summary metrics"
                className={`${PANEL_SURFACE} overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#e5dfd0]`}
              >
                <div className="p-5 space-y-1">
                  <p className="text-[12.5px] font-medium text-neutral-600">Saved runs</p>
                  <p className="text-[26px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums leading-none pt-0.5">
                    {runs.length}
                  </p>
                </div>

                <div className="p-5 space-y-2">
                  <div className="space-y-1">
                    <p className="text-[12.5px] font-medium text-neutral-600">Mean score</p>
                    <p className="text-[26px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums leading-none pt-0.5">
                      {metrics.meanScore !== null ? `${metrics.meanScore}%` : '—'}
                    </p>
                  </div>
                  {metrics.meanScore !== null && (
                    <div className="h-[3px] w-full rounded-full bg-[#e6dfd0] overflow-hidden" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-[#d94813]"
                        style={{ width: `${Math.min(100, Math.max(0, metrics.meanScore))}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-2">
                  <div className="space-y-1">
                    <p className="text-[12.5px] font-medium text-neutral-600">Technique integrity</p>
                    <p className="text-[26px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums leading-none pt-0.5">
                      {metrics.meanIntegrity !== null ? `${metrics.meanIntegrity}%` : '—'}
                    </p>
                  </div>
                  {metrics.meanIntegrity !== null && (
                    <div className="h-[3px] w-full rounded-full bg-[#e6dfd0] overflow-hidden" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-[#15803d]"
                        style={{ width: `${Math.min(100, Math.max(0, metrics.meanIntegrity))}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-1">
                  <p className="text-[12.5px] font-medium text-neutral-600">Saved rigs</p>
                  <p className="text-[26px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums leading-none pt-0.5">
                    {rigs.length}
                  </p>
                </div>
              </section>
            )}

            {/* 3D Workbenches Grid */}
            <section className="space-y-3.5">
              <div className="space-y-0.5">
                <h2 className="text-[18px] font-bold tracking-[-0.015em] text-[#141416]">
                  3D Workbenches
                </h2>
                <p className="text-[13.5px] text-neutral-600">
                  Select a station to start a live experiment.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {EXPERIMENT_CATALOG.map((exp) => {
                  const count = metrics.countsByExp[exp.id];
                  return (
                    <article
                      key={exp.id}
                      className={`${PANEL_SURFACE} overflow-hidden flex flex-col justify-between transition-[transform,box-shadow] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0`}
                    >
                      <div>
                        <div className="bg-[#f2ede1] border-b border-[#e5dfd0] p-3">
                          <ApparatusSchematic experiment={exp.id} className="w-full h-28" />
                        </div>
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-medium text-neutral-600">
                              {DISCIPLINE_LABEL[exp.id]}
                            </span>
                            {user && (
                              <span className="text-[#141416] font-semibold tabular-nums">
                                {count} {count === 1 ? 'run' : 'runs'}
                              </span>
                            )}
                          </div>
                          <h3 className="text-[14.5px] font-bold text-[#141416] leading-snug">
                            {exp.title}
                          </h3>
                          <p className="text-[13px] leading-snug text-neutral-600">
                            {CARD_BLURB[exp.id]}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-1">
                        <Link
                          to={exp.route}
                          onClick={handleBenchNavigate}
                          className={`w-full h-9 ps-3.5 pe-3 rounded-[9px] ${WHITE_CONTROL} text-[13px] font-semibold text-[#141416] hover:text-[#a83208] inline-flex items-center justify-between transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                        >
                          <span>Launch bench</span>
                          <ArrowRight className="w-3.5 h-3.5 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Recent Runs Preview */}
            {user && (
              <section className="space-y-3.5">
                <div className="flex items-end justify-between gap-4">
                  <div className="space-y-0.5">
                    <h2 className="text-[18px] font-bold tracking-[-0.015em] text-[#141416]">
                      Recent Runs
                    </h2>
                    <p className="text-[13.5px] text-neutral-600">
                      Latest snapshots recorded from your practicals.
                    </p>
                  </div>

                  {runs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSelectView('runs')}
                      className="text-[13px] font-semibold text-[#a83208] hover:text-[#8a2705] underline decoration-[#a83208]/40 underline-offset-4 hover:decoration-[#8a2705] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
                    >
                      View all runs
                    </button>
                  )}
                </div>

                {loadingRuns ? (
                  <div className={`${PANEL_SURFACE} p-6 text-[13.5px] text-neutral-600`}>
                    Loading saved runs…
                  </div>
                ) : runs.length === 0 ? (
                  <div className={`${PANEL_SURFACE} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                    <div className="space-y-1">
                      <h3 className="text-[14.5px] font-semibold text-[#141416]">
                        No saved runs recorded yet
                      </h3>
                      <p className="text-[13px] text-neutral-600">
                        Open any workbench above and use Save Run in its header to record your results here.
                      </p>
                    </div>
                    <Link
                      to="/labs/titration"
                      className="h-9 px-4 rounded-[9px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13px] font-semibold inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                    >
                      Start Titration
                    </Link>
                  </div>
                ) : (
                  renderRunLedger(runs.slice(0, 5))
                )}
              </section>
            )}

            {/* Saved Rigs Preview */}
            {user && rigs.length > 0 && (
              <section className="space-y-3.5">
                <div className="flex items-end justify-between gap-4">
                  <div className="space-y-0.5">
                    <h2 className="text-[18px] font-bold tracking-[-0.015em] text-[#141416]">
                      Saved Rigs
                    </h2>
                    <p className="text-[13.5px] text-neutral-600">
                      Reusable apparatus presets ready to load back onto the bench.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectView('rigs')}
                    className="text-[13px] font-semibold text-[#a83208] hover:text-[#8a2705] underline decoration-[#a83208]/40 underline-offset-4 hover:decoration-[#8a2705] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
                  >
                    View all rigs
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {rigs.slice(0, 3).map(renderRigCard)}
                </div>
              </section>
            )}
          </>
        )}

        {activeView === 'runs' && (
          <>
            <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-tight text-[#141416]">
                  Run Archive
                </h1>
                <p className="text-[14px] text-neutral-600">
                  Search, inspect readings, download certificates, or reopen any past experiment.
                </p>
              </div>

              {user && runs.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportRunsToCsv(runs)}
                  className={`h-10 ps-3.5 pe-4 rounded-[10px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] inline-flex items-center gap-2 transition-[background-color,box-shadow] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
                >
                  <Download className="w-4 h-4 text-[#d94813]" strokeWidth={1.75} absoluteStrokeWidth />
                  <span>Export CSV</span>
                </button>
              )}
            </header>

            {!loading && !user ? (
              <div className={`${PANEL_SURFACE} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                <div className="space-y-1">
                  <h2 className="text-[15px] font-semibold text-[#141416]">
                    Sign in to access your Run Archive
                  </h2>
                  <p className="text-[13.5px] text-neutral-600">
                    Recorded experiments and completion certificates are saved to your account.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to="/login"
                    className={`h-9 px-4 rounded-[9px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className="h-9 px-4 rounded-[9px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13.5px] font-semibold inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                  >
                    Create account
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterExperiment('all')}
                      className={`h-8 px-3 rounded-[8px] text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent] ${
                        filterExperiment === 'all'
                          ? 'bg-[#141416] text-[#faf8f2]'
                          : `${WHITE_CONTROL} text-neutral-800`
                      }`}
                    >
                      All ({runs.length})
                    </button>
                    {EXPERIMENT_CATALOG.map((exp) => (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => setFilterExperiment(exp.id)}
                        className={`h-8 px-3 rounded-[8px] text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent] ${
                          filterExperiment === exp.id
                            ? 'bg-[#141416] text-[#faf8f2]'
                            : `${WHITE_CONTROL} text-neutral-800`
                        }`}
                      >
                        {EXPERIMENT_SHORT_NAME[exp.id]}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search
                      className="w-4 h-4 text-neutral-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                      absoluteStrokeWidth
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search runs by title, summary, or mode…"
                      aria-label="Search saved runs"
                      className="w-full h-9 rounded-[9px] bg-white ps-9 pe-8 text-[13px] text-[#141416] placeholder:text-neutral-500 border border-[#b5ae9c] hover:border-[#8f8876] focus:border-[#d94813] focus:outline-none focus:ring-2 focus:ring-[#d94813]/20 transition-[border-color,box-shadow]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute end-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md inline-flex items-center justify-center text-neutral-500 hover:text-[#141416] hover:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.75} absoluteStrokeWidth />
                      </button>
                    )}
                  </div>
                </div>

                {loadingRuns ? (
                  <div className={`${PANEL_SURFACE} p-6 text-[13.5px] text-neutral-600`}>
                    Loading saved runs…
                  </div>
                ) : filteredRuns.length === 0 ? (
                  <div className={`${PANEL_SURFACE} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                    <div className="space-y-1">
                      <h2 className="text-[14.5px] font-semibold text-[#141416]">
                        {runs.length === 0
                          ? 'No saved runs recorded yet'
                          : 'No runs match your filters'}
                      </h2>
                      <p className="text-[13px] text-neutral-600">
                        {runs.length === 0
                          ? 'Open any 3D bench and click Save Run in the top bar to build your archive.'
                          : 'Try clearing the search query or switching to another experiment filter.'}
                      </p>
                    </div>
                    {runs.length === 0 ? (
                      <Link
                        to="/labs/titration"
                        className="h-9 px-4 rounded-[9px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13px] font-semibold inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                      >
                        Start Titration
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={clearArchiveFilters}
                        className={`h-9 px-4 rounded-[9px] ${WHITE_CONTROL} text-[13px] font-semibold text-[#141416] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  renderRunLedger(filteredRuns)
                )}
              </>
            )}
          </>
        )}

        {activeView === 'rigs' && (
          <>
            <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-tight text-[#141416]">
                  Saved Apparatus Rigs
                </h1>
                <p className="text-[14px] text-neutral-600">
                  Reload custom assembled setups directly into their corresponding 3D workbench.
                </p>
              </div>

              {user && (
                <Link
                  to="/account"
                  className={`h-10 px-4 rounded-[10px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] inline-flex items-center justify-center shrink-0 transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                >
                  Account settings
                </Link>
              )}
            </header>

            {!loading && !user ? (
              <div className={`${PANEL_SURFACE} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                <div className="space-y-1">
                  <h2 className="text-[15px] font-semibold text-[#141416]">
                    Sign in to access saved rigs
                  </h2>
                  <p className="text-[13.5px] text-neutral-600">
                    Save custom glassware builds from any workbench to reload them later.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to="/login"
                    className={`h-9 px-4 rounded-[9px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className="h-9 px-4 rounded-[9px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13.5px] font-semibold inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                  >
                    Create account
                  </Link>
                </div>
              </div>
            ) : loadingRuns ? (
              <div className={`${PANEL_SURFACE} p-6 text-[13.5px] text-neutral-600`}>
                Loading saved rigs…
              </div>
            ) : rigs.length === 0 ? (
              <div className={`${PANEL_SURFACE} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                <div className="space-y-1">
                  <h2 className="text-[14.5px] font-semibold text-[#141416]">
                    No saved apparatus rigs yet
                  </h2>
                  <p className="text-[13px] text-neutral-600">
                    Assemble glassware in Build Rig mode and click Save Rig to store a preset here.
                  </p>
                </div>
                <Link
                  to="/labs/titration"
                  className="h-9 px-4 rounded-[9px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13px] font-semibold inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                >
                  Open Titration Bench
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {rigs.map(renderRigCard)}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

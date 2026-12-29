import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  FileText,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { ApparatusSchematic } from '../components/ApparatusSchematic';
import { SiteFooter } from '../components/SiteFooter';
import { SiteNavbar } from '../components/SiteNavbar';
import { EXPERIMENT_CATALOG } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import { apiClient, LabRunRecord, SavedRigRecord } from '../services/apiClient';
import { createDemoCredentials, exportRunsToCsv } from '../services/runArchiveHelpers';
import { ExperimentType } from '../types/lab';

const CARD_CATEGORY: Record<ExperimentType, string> = {
  titration: '01 · Analytical',
  salt: '02 · Qualitative',
  crystallization: '03 · Separation',
  distillation: '04 · Separation',
};

export const DashboardPage: React.FC = () => {
  const { user, storageMode, loading, login, register, enterGuestMode } = useAuth();

  const [runs, setRuns] = useState<LabRunRecord[]>([]);
  const [rigs, setRigs] = useState<SavedRigRecord[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingRigId, setDeletingRigId] = useState<string | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [filterExperiment, setFilterExperiment] = useState<'all' | ExperimentType>('all');

  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authSubmitted, setAuthSubmitted] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      setRuns([]);
      setRigs([]);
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
    const latestRunTitle =
      runs.length > 0
        ? EXPERIMENT_CATALOG.find((e) => e.id === runs[0].experiment)?.title ?? runs[0].experiment
        : 'None yet';
    return { meanScore, meanIntegrity, countsByExp, latestRunTitle };
  }, [runs]);

  const filteredRuns = useMemo(() => {
    if (filterExperiment === 'all') return runs;
    return runs.filter((r) => r.experiment === filterExperiment);
  }, [runs, filterExperiment]);

  const handleDeleteRun = async (runId: string) => {
    setDeletingId(runId);
    try {
      await apiClient.deleteLabRun(runId);
      setRuns((prev) => prev.filter((r) => r.id !== runId));
    } catch (err) {
      setRunsError(err instanceof Error ? err.message : 'Could not delete saved run.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteRig = async (rigId: string) => {
    setDeletingRigId(rigId);
    try {
      await apiClient.deleteSavedRig(rigId);
      setRigs((prev) => prev.filter((r) => r.id !== rigId));
    } catch (err) {
      setRunsError(err instanceof Error ? err.message : 'Could not delete saved rig.');
    } finally {
      setDeletingRigId(null);
    }
  };

  const handleInlineAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthSubmitted(true);
    setAuthError(null);

    if (authMode === 'register' && authName.trim().length < 2) {
      setAuthError('Enter a name of at least 2 characters.');
      return;
    }
    if (!authEmail.includes('@')) {
      setAuthError('Enter a valid email address.');
      return;
    }
    if (authPassword.length < (authMode === 'register' ? 8 : 1)) {
      setAuthError(
        authMode === 'register' ? 'Password must be at least 8 characters.' : 'Enter your password.'
      );
      return;
    }

    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        await register(authName.trim(), authEmail.trim(), authPassword);
      } else {
        await login(authEmail.trim(), authPassword);
      }
      setAuthPassword('');
      setAuthSubmitted(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFillDemoAccount = () => {
    const demo = createDemoCredentials();
    setAuthMode('register');
    setAuthName(demo.name);
    setAuthEmail(demo.email);
    setAuthPassword(demo.password);
    setAuthError(null);
    setAuthSubmitted(false);
  };

  return (
    <div className="lab-editorial-shell min-h-dvh bg-[#eae5d8] text-[#141416] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        {/* Top workspace overview & session card */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 pb-10 space-y-8">
          {user ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#d94813]">
                    <Database className="w-3.5 h-3.5" />
                    <span>
                      {storageMode === 'mongodb'
                        ? 'MongoDB Persistence Active'
                        : 'In-Memory Dev Session Store'}
                    </span>
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141416]">
                    Welcome back, {user.name}
                  </h1>
                  <p className="text-sm text-neutral-700">{user.email}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/account"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] text-sm font-medium text-[#141416] hover:bg-[#ded8c7] transition-colors"
                  >
                    <UserIcon className="w-4 h-4 text-[#d94813]" />
                    Account Details
                  </Link>
                  {runs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => exportRunsToCsv(runs)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] text-sm font-medium text-[#141416] hover:bg-[#ded8c7] transition-colors"
                    >
                      <Download className="w-4 h-4 text-[#d94813]" />
                      Export Archive CSV
                    </button>
                  )}
                  <Link
                    to="/labs/titration"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 transition-colors"
                  >
                    Open Titration Bench
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#cdc7b5]">
                <div className="p-5 sm:p-6 space-y-1">
                  <div className="text-2xl font-bold text-[#141416] tabular-nums">{runs.length}</div>
                  <div className="text-xs text-neutral-700">Saved laboratory runs</div>
                </div>
                <div className="p-5 sm:p-6 space-y-1">
                  <div className="text-2xl font-bold text-[#141416] tabular-nums">
                    {metrics.meanScore !== null ? `${metrics.meanScore}%` : '—'}
                  </div>
                  <div className="text-xs text-neutral-700">Mean quantitative score</div>
                </div>
                <div className="p-5 sm:p-6 space-y-1">
                  <div className="text-2xl font-bold text-[#141416] tabular-nums">
                    {metrics.meanIntegrity !== null ? `${metrics.meanIntegrity}%` : '—'}
                  </div>
                  <div className="text-xs text-neutral-700">Mean technique integrity</div>
                </div>
                <div className="p-5 sm:p-6 space-y-1">
                  <div className="text-lg font-bold text-[#141416] truncate">
                    {metrics.latestRunTitle}
                  </div>
                  <div className="text-xs text-neutral-700">Most recent module saved</div>
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-4 pt-2">
                <p className="text-sm font-semibold text-[#d94813]">Student Dashboard</p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.1] text-[#141416]">
                  Track your laboratory runs and launch any 3D station.
                </h1>
                <p className="text-base text-neutral-700 leading-relaxed max-w-xl">
                  You can open all four 3D practicals immediately as a guest, or create a student
                  account on the right to persist runs, endpoints, and scores across sessions.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    to="/labs/titration"
                    onClick={() => enterGuestMode()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 transition-colors"
                  >
                    Open Guest Bench
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <span className="text-xs font-mono text-neutral-600">
                    Store: {storageMode === 'mongodb' ? 'MongoDB' : 'In-Memory Dev'}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#cdc7b5] pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#141416]">
                        {authMode === 'register' ? 'Create Student Account' : 'Sign In to Archive'}
                      </h2>
                      <p className="text-xs text-neutral-600">
                        Test session persistence via{' '}
                        {storageMode === 'mongodb' ? 'MongoDB' : 'In-memory store'}
                      </p>
                    </div>

                    <div className="inline-flex rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-1 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('register');
                          setAuthError(null);
                        }}
                        className={`px-3 py-1.5 rounded-md transition-colors ${
                          authMode === 'register'
                            ? 'bg-[#141416] text-white'
                            : 'text-neutral-800 hover:text-[#141416]'
                        }`}
                      >
                        Register
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setAuthError(null);
                        }}
                        className={`px-3 py-1.5 rounded-md transition-colors ${
                          authMode === 'login'
                            ? 'bg-[#141416] text-white'
                            : 'text-neutral-800 hover:text-[#141416]'
                        }`}
                      >
                        Sign in
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleInlineAuth} noValidate className="space-y-3.5">
                    {authMode === 'register' && (
                      <div>
                        <label htmlFor="dash-name" className="block text-xs font-medium text-neutral-800 mb-1">
                          Student Name
                        </label>
                        <input
                          id="dash-name"
                          type="text"
                          required
                          minLength={2}
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          aria-invalid={authSubmitted && authName.trim().length < 2}
                          aria-describedby={authError ? 'dash-auth-error' : undefined}
                          placeholder="Alex Student"
                          className={`lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416] ${
                            authSubmitted && authName.trim().length < 2 ? 'user-invalid-fallback' : ''
                          }`}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="dash-email" className="block text-xs font-medium text-neutral-800 mb-1">
                          Email Address
                        </label>
                        <input
                          id="dash-email"
                          type="email"
                          required
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          aria-invalid={authSubmitted && !authEmail.includes('@')}
                          aria-describedby={authError ? 'dash-auth-error' : undefined}
                          placeholder="alex@university.edu"
                          className={`lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416] ${
                            authSubmitted && !authEmail.includes('@') ? 'user-invalid-fallback' : ''
                          }`}
                        />
                      </div>

                      <div>
                        <label htmlFor="dash-password" className="block text-xs font-medium text-neutral-800 mb-1">
                          Password {authMode === 'register' ? '(10+ chars or 8+ mixed)' : ''}
                        </label>
                        <input
                          id="dash-password"
                          type="password"
                          required
                          minLength={authMode === 'register' ? 8 : 1}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          aria-invalid={
                            authSubmitted && authPassword.length < (authMode === 'register' ? 8 : 1)
                          }
                          aria-describedby={authError ? 'dash-auth-error' : undefined}
                          placeholder="••••••••"
                          className={`lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416] ${
                            authSubmitted && authPassword.length < (authMode === 'register' ? 8 : 1)
                              ? 'user-invalid-fallback'
                              : ''
                          }`}
                        />
                      </div>
                    </div>

                    <div
                      id="dash-auth-error"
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

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="px-5 py-2.5 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-60 transition-colors"
                      >
                        {authBusy
                          ? 'Authenticating...'
                          : authMode === 'register'
                            ? 'Create Account'
                            : 'Sign In'}
                      </button>

                      <button
                        type="button"
                        onClick={handleFillDemoAccount}
                        className="text-xs font-semibold text-[#d94813] hover:underline"
                      >
                        Fill demo credentials
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Quick-Launch Experiment Benches */}
        <section className="border-t border-[#cdc7b5] bg-[#f5f2e9] py-12">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#141416]">
                Available Workbenches
              </h2>
              <p className="text-sm text-neutral-700">
                Launch a dedicated station to capture live readings and save snapshots.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {EXPERIMENT_CATALOG.map((exp) => {
                const count = metrics.countsByExp[exp.id];
                return (
                  <article
                    key={exp.id}
                    className="rounded-xl border border-[#cdc7b5] bg-[#eae5d8] overflow-hidden flex flex-col justify-between hover:border-[#141416] transition-colors"
                  >
                    <div>
                      <div className="lab-graph-grid border-b border-[#cdc7b5] p-3">
                        <ApparatusSchematic experiment={exp.id} className="w-full h-32" />
                      </div>
                      <div className="p-4 space-y-1">
                        <div className="flex items-center justify-between text-xs font-mono text-neutral-600">
                          <span>{CARD_CATEGORY[exp.id]}</span>
                          {user && (
                            <span className="text-[#141416] font-semibold">
                              {count} {count === 1 ? 'run' : 'runs'}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-[#141416] leading-snug">
                          {exp.title}
                        </h3>
                      </div>
                    </div>

                    <div className="px-4 pb-4">
                      <Link
                        to={exp.route}
                        onClick={() => {
                          if (!user) enterGuestMode();
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#d94813] hover:text-[#b8380b]"
                      >
                        Open workbench
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Saved Laboratory Runs Archive */}
        <section className="border-t border-[#cdc7b5] bg-[#ded8c7] py-12">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-[#141416]">
                  Saved Run Archive
                </h2>
                <p className="text-sm text-neutral-700">
                  Snapshots saved from the Save Run button inside any laboratory header.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterExperiment('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    filterExperiment === 'all'
                      ? 'bg-[#141416] text-white border-[#141416]'
                      : 'bg-[#f5f2e9] text-neutral-800 border-[#cdc7b5] hover:border-[#141416]'
                  }`}
                >
                  All ({runs.length})
                </button>
                {EXPERIMENT_CATALOG.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => setFilterExperiment(exp.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      filterExperiment === exp.id
                        ? 'bg-[#141416] text-white border-[#141416]'
                        : 'bg-[#f5f2e9] text-neutral-800 border-[#cdc7b5] hover:border-[#141416]'
                    }`}
                  >
                    {exp.title}
                  </button>
                ))}
              </div>
            </div>

            {runsError && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900"
              >
                {runsError}
              </div>
            )}

            {!loading && !user && (
              <div className="rounded-xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#141416]">
                    Sign in required to save runs
                  </h3>
                  <p className="text-xs text-neutral-700">
                    Use the sign-in form above or open the account page to archive runs to your
                    profile.
                  </p>
                </div>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800"
                >
                  Go to Sign In
                </Link>
              </div>
            )}

            {user && loadingRuns && (
              <div className="rounded-xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 text-sm text-neutral-700">
                Loading saved runs...
              </div>
            )}

            {user && !loadingRuns && filteredRuns.length === 0 && (
              <div className="rounded-xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#141416]">
                    {runs.length === 0 ? 'No saved runs recorded yet' : 'No runs match this filter'}
                  </h3>
                  <p className="text-xs text-neutral-700">
                    Open a practical above and click Save Run in the workbench top bar to record
                    results here.
                  </p>
                </div>
                <Link
                  to="/labs/titration"
                  className="px-4 py-2 rounded-lg bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800"
                >
                  Start Titration Run
                </Link>
              </div>
            )}

            {user && filteredRuns.length > 0 && (
              <div className="space-y-3">
                {filteredRuns.map((run) => {
                  const isExpanded = expandedRunId === run.id;
                  const expLabel =
                    EXPERIMENT_CATALOG.find((e) => e.id === run.experiment)?.title ?? run.experiment;

                  return (
                    <article
                      key={run.id}
                      className="rounded-xl border border-[#cdc7b5] bg-[#f5f2e9] p-5 space-y-3"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                            <span className="px-2 py-0.5 rounded bg-[#eae5d8] border border-[#cdc7b5] text-[#141416] font-semibold">
                              {expLabel}
                            </span>
                            <span className="text-neutral-600">{run.mode.replace(/_/g, ' ')}</span>
                            <span className="text-neutral-500">&middot;</span>
                            <span className="text-neutral-600">
                              {new Date(run.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#141416]">{run.title}</h3>
                          <p className="text-sm text-neutral-700">{run.summary}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 shrink-0">
                          {typeof run.score === 'number' && (
                            <div className="text-right">
                              <div className="text-[11px] font-mono text-neutral-600">Score</div>
                              <div className="text-lg font-bold text-[#141416] tabular-nums">
                                {run.score.toFixed(0)}%
                              </div>
                            </div>
                          )}

                          {typeof run.integrityScore === 'number' && (
                            <div className="text-right">
                              <div className="text-[11px] font-mono text-neutral-600">Integrity</div>
                              <div className="text-lg font-bold text-[#141416] tabular-nums">
                                {run.integrityScore}%
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-xs font-medium text-[#141416] hover:bg-[#ded8c7]"
                            >
                              Snapshot
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <a
                              href={apiClient.getRunCertificateUrl(run.id)}
                              download
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-xs font-medium text-[#141416] hover:bg-[#ded8c7]"
                              title="Download simulated lab completion certificate (.txt)"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#d94813]" />
                              Certificate
                            </a>

                            <Link
                              to={`/labs/${run.experiment}`}
                              className="px-3 py-1.5 rounded-lg bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800"
                            >
                              Reopen
                            </Link>

                            <button
                              type="button"
                              disabled={deletingId === run.id}
                              onClick={() => handleDeleteRun(run.id)}
                              aria-label={`Delete run ${run.title}`}
                              className="p-1.5 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-neutral-700 hover:text-red-800 hover:border-red-300 disabled:opacity-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <pre className="rounded-lg bg-[#141416] text-[#f5f2e9] p-3.5 text-xs font-mono overflow-x-auto">
                          <code>{JSON.stringify(run.payload, null, 2)}</code>
                        </pre>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
            {user && rigs.length > 0 && (
              <div className="pt-4 border-t border-[#cdc7b5] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-[#d94813]" />
                    <h3 className="text-base font-bold text-[#141416]">
                      Saved Apparatus Rigs ({rigs.length})
                    </h3>
                  </div>
                  <Link to="/account" className="text-xs font-semibold text-[#d94813] hover:underline">
                    Manage on Account
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {rigs.map((rig) => {
                    const expLabel =
                      EXPERIMENT_CATALOG.find((e) => e.id === rig.experiment)?.title ?? rig.experiment;
                    return (
                      <article
                        key={rig.id}
                        className="rounded-xl border border-[#cdc7b5] bg-[#f5f2e9] p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="text-sm font-bold text-[#141416] truncate">{rig.name}</h4>
                          <p className="text-[11px] font-mono text-neutral-700">
                            {expLabel} &middot; {rig.stagedIds.length} pcs
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            to={`/labs/${rig.experiment}?rig=${encodeURIComponent(rig.id)}`}
                            className="px-2.5 py-1.5 rounded-lg bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800"
                          >
                            Load Rig
                          </Link>
                          <button
                            type="button"
                            disabled={deletingRigId === rig.id}
                            onClick={() => void handleDeleteRig(rig.id)}
                            aria-label={`Delete rig ${rig.name}`}
                            className="p-1.5 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-neutral-700 hover:text-red-800 hover:border-red-300 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

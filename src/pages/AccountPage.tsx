import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Database, Download, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteNavbar } from '../components/SiteNavbar';
import { EXPERIMENT_CATALOG } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import { apiClient, LabRunRecord } from '../services/apiClient';
import { exportRunsToCsv } from '../services/runArchiveHelpers';
import { ExperimentType } from '../types/lab';

export const AccountPage: React.FC = () => {
  const { user, storageMode, loading, logout, enterGuestMode } = useAuth();
  const navigate = useNavigate();

  const [runs, setRuns] = useState<LabRunRecord[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(false);

  useEffect(() => {
    if (!user) {
      setRuns([]);
      return;
    }
    let cancelled = false;
    setLoadingRuns(true);
    apiClient
      .listLabRuns()
      .then((res) => {
        if (!cancelled) setRuns(res.runs);
      })
      .catch(() => {
        if (!cancelled) setRuns([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingRuns(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const countsByExp = useMemo(() => {
    const counts: Record<ExperimentType, number> = {
      titration: 0,
      salt: 0,
      crystallization: 0,
      distillation: 0,
    };
    for (const r of runs) {
      counts[r.experiment] += 1;
    }
    return counts;
  }, [runs]);

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="lab-editorial-shell min-h-dvh bg-[#eae5d8] text-[#141416] flex flex-col">
      <SiteNavbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#cdc7b5] pb-5">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-wide text-[#d94813] font-semibold">
              Student Identity &amp; Session
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-[#141416]">
              Account Details
            </h1>
          </div>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#141416] hover:text-[#d94813] transition-colors"
          >
            Back to Dashboard
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {!loading && !user ? (
          <section className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-7 sm:p-9 space-y-5">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-xl font-bold text-[#141416]">Guest Session Active</h2>
              <p className="text-sm text-neutral-700 leading-relaxed">
                You are browsing ChemLab 3D without a student account. You can launch any experiment
                workbench as a guest, or sign in / create an account to persist lab runs in{' '}
                <strong>{storageMode === 'mongodb' ? 'MongoDB' : 'the session store'}</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/login"
                className="px-5 py-2.5 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-sm font-semibold text-[#141416] hover:bg-[#ded8c7] transition-colors"
              >
                Create Account
              </Link>
              <Link
                to="/labs/titration"
                onClick={() => enterGuestMode()}
                className="text-sm font-semibold text-[#d94813] hover:underline ml-2"
              >
                Continue as Guest to Titration
              </Link>
            </div>
          </section>
        ) : user ? (
          <>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Profile fields */}
              <div className="lg:col-span-7 rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 space-y-5">
                <div className="flex items-center justify-between gap-3 border-b border-[#cdc7b5] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#eae5d8] border border-[#cdc7b5] text-[#d94813] flex items-center justify-center">
                      <UserIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#141416]">{user.name}</h2>
                      <p className="text-xs text-neutral-600">{user.email}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[#ded8c7] border border-[#cdc7b5] text-xs font-mono uppercase font-semibold">
                    {user.role}
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3.5">
                    <dt className="text-xs font-mono text-neutral-600">Full Name</dt>
                    <dd className="font-semibold text-[#141416] mt-1">{user.name}</dd>
                  </div>

                  <div className="rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3.5">
                    <dt className="text-xs font-mono text-neutral-600">Email Address</dt>
                    <dd className="font-semibold text-xs sm:text-sm text-[#141416] mt-1 break-words">{user.email}</dd>
                  </div>

                  <div className="rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3.5">
                    <dt className="text-xs font-mono text-neutral-600">Account ID</dt>
                    <dd className="font-mono text-xs text-[#141416] mt-1 break-all">{user.id}</dd>
                  </div>

                  <div className="rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3.5">
                    <dt className="text-xs font-mono text-neutral-600">Member Since</dt>
                    <dd className="font-semibold text-[#141416] mt-1">
                      {new Date(user.createdAt).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Security & Session card */}
              <div className="lg:col-span-5 rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <h2 className="text-base font-bold text-[#141416]">Session &amp; Storage</h2>

                  <div className="space-y-3 text-xs text-neutral-700">
                    <div className="flex items-start gap-2.5 rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3">
                      <Database className="w-4 h-4 text-[#d94813] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#141416] block">
                          {storageMode === 'mongodb' ? 'MongoDB Persistence Active' : 'In-Memory Dev Store'}
                        </strong>
                        {storageMode === 'mongodb'
                          ? 'Your account and saved lab runs persist in MongoDB.'
                          : 'Set MONGODB_URI in .env to persist accounts across server restarts.'}
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#141416] block">HTTP-Only Cookie Session</strong>
                        Signed-in session uses a 7-day HTTP-only cookie with scrypt password hashing.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#cdc7b5]">
                  {runs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => exportRunsToCsv(runs)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-xs font-semibold text-[#141416] hover:bg-[#ded8c7] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-[#d94813]" />
                      Export Runs CSV
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            </section>

            {/* Saved Run Activity Summary */}
            <section className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#141416]">
                  Saved Runs by Practical ({loadingRuns ? '...' : runs.length})
                </h2>
                <Link to="/dashboard" className="text-xs font-semibold text-[#d94813] hover:underline">
                  Manage archive on Dashboard
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {EXPERIMENT_CATALOG.map((exp) => (
                  <Link
                    key={exp.id}
                    to={exp.route}
                    className="rounded-xl border border-[#cdc7b5] bg-[#eae5d8] p-4 hover:border-[#141416] transition-colors space-y-1"
                  >
                    <div className="text-2xl font-bold text-[#141416] tabular-nums">
                      {countsByExp[exp.id]}
                    </div>
                    <div className="text-xs font-semibold text-neutral-700">{exp.title}</div>
                  </Link>
                ))}
              </div>
            </section>
          </>
        ) : (
          <div className="rounded-xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 text-sm text-neutral-700">
            Loading account details...
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
};

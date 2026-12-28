import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  Database,
  Download,
  KeyRound,
  Laptop,
  LogOut,
  Pencil,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ModalDialog } from '../components/ModalDialog';
import { SiteFooter } from '../components/SiteFooter';
import { SiteNavbar } from '../components/SiteNavbar';
import { EXPERIMENT_CATALOG } from '../constants/experiments';
import { useAuth } from '../context/AuthContext';
import {
  apiClient,
  AuthAuditEventType,
  AuthAuditLogRecord,
  LabRunRecord,
  SavedRigRecord,
  SessionPublic,
} from '../services/apiClient';
import { exportRunsToCsv } from '../services/runArchiveHelpers';
import { ExperimentType } from '../types/lab';

function formatDeviceLabel(userAgent: string): string {
  if (!userAgent || userAgent === 'Unknown client') return 'Browser Session';
  let browser = 'Browser';
  if (/Edg\//i.test(userAgent)) browser = 'Edge';
  else if (/Chrome\//i.test(userAgent)) browser = 'Chrome';
  else if (/Firefox\//i.test(userAgent)) browser = 'Firefox';
  else if (/Safari\//i.test(userAgent) && !/Chrome\//i.test(userAgent)) browser = 'Safari';
  else if (/node|undici/i.test(userAgent)) return 'API Client';

  let os = '';
  if (/Windows/i.test(userAgent)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(userAgent)) os = 'macOS';
  else if (/Android/i.test(userAgent)) os = 'Android';
  else if (/iPhone|iPad/i.test(userAgent)) os = 'iOS';
  else if (/Linux/i.test(userAgent)) os = 'Linux';

  return os ? `${browser} on ${os}` : browser;
}

const AUDIT_EVENT_LABELS: Record<AuthAuditEventType, { label: string; tone: 'ok' | 'warn' | 'err' }> = {
  register: { label: 'Account registered', tone: 'ok' },
  login_success: { label: 'Signed in', tone: 'ok' },
  login_failed: { label: 'Failed sign-in attempt', tone: 'warn' },
  account_locked: { label: 'Account temporarily locked', tone: 'err' },
  password_changed: { label: 'Password changed', tone: 'ok' },
  password_reset: { label: 'Password reset', tone: 'ok' },
  session_revoked: { label: 'Device session revoked', tone: 'warn' },
  logout_all: { label: 'Signed out all devices', tone: 'warn' },
  email_verified: { label: 'Email verified', tone: 'ok' },
  role_updated: { label: 'Account role updated', tone: 'ok' },
  account_deleted: { label: 'Account deleted', tone: 'err' },
};

export const AccountPage: React.FC = () => {
  const {
    user,
    storageMode,
    loading,
    logout,
    logoutAll,
    enterGuestMode,
    updateProfile,
    changePassword,
    deleteAccount,
  } = useAuth();
  const navigate = useNavigate();

  const [runs, setRuns] = useState<LabRunRecord[]>([]);
  const [rigs, setRigs] = useState<SavedRigRecord[]>([]);
  const [sessions, setSessions] = useState<SessionPublic[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuthAuditLogRecord[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [deletingRigId, setDeletingRigId] = useState<string | null>(null);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [logoutAllBusy, setLogoutAllBusy] = useState(false);

  // Edit Display Name state
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Delete Account modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setRuns([]);
      setRigs([]);
      setSessions([]);
      setAuditLogs([]);
      setNameInput('');
      return;
    }
    setNameInput(user.name);
    let cancelled = false;
    setLoadingRuns(true);
    Promise.all([
      apiClient.listLabRuns().catch(() => ({ runs: [] as LabRunRecord[] })),
      apiClient.listSavedRigs().catch(() => ({ rigs: [] as SavedRigRecord[] })),
      apiClient.listSessions().catch(() => ({ sessions: [] as SessionPublic[] })),
      apiClient.listAuditLogs().catch(() => ({ logs: [] as AuthAuditLogRecord[] })),
    ])
      .then(([runRes, rigRes, sessionRes, auditRes]) => {
        if (!cancelled) {
          setRuns(runRes.runs);
          setRigs(rigRes.rigs);
          setSessions(sessionRes.sessions);
          setAuditLogs(auditRes.logs);
        }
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

  const refreshSecurityData = async () => {
    const [sessionRes, auditRes] = await Promise.all([
      apiClient.listSessions().catch(() => ({ sessions: [] as SessionPublic[] })),
      apiClient.listAuditLogs().catch(() => ({ logs: [] as AuthAuditLogRecord[] })),
    ]);
    setSessions(sessionRes.sessions);
    setAuditLogs(auditRes.logs);
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const handleSignOutAll = async () => {
    setLogoutAllBusy(true);
    try {
      await logoutAll();
      navigate('/');
    } finally {
      setLogoutAllBusy(false);
    }
  };

  const handleRevokeSession = async (session: SessionPublic) => {
    setRevokingSessionId(session.id);
    try {
      await apiClient.revokeSession(session.id);
      if (session.isCurrent) {
        await logout();
        navigate('/');
        return;
      }
      await refreshSecurityData();
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleUpdateName = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNameFeedback(null);
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setNameFeedback({ type: 'err', text: 'Display name must be at least 2 characters.' });
      return;
    }
    setNameBusy(true);
    try {
      await updateProfile(trimmed);
      setEditingName(false);
      setNameFeedback({ type: 'ok', text: 'Display name updated.' });
    } catch (err) {
      setNameFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update display name.',
      });
    } finally {
      setNameBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPwFeedback(null);
    if (!currentPassword) {
      setPwFeedback({ type: 'err', text: 'Enter your current password.' });
      return;
    }
    if (newPassword.length < 8) {
      setPwFeedback({ type: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({ type: 'err', text: 'New password and confirmation do not match.' });
      return;
    }
    setPwBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwFeedback({
        type: 'ok',
        text: 'Password updated. Active session rotated and other sessions signed out.',
      });
      await refreshSecurityData();
    } catch (err) {
      setPwFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to change password.',
      });
    } finally {
      setPwBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setDeleteError(null);
    if (!deletePassword) {
      setDeleteError('Enter your current password to confirm deletion.');
      return;
    }
    setDeleteBusy(true);
    try {
      await deleteAccount(deletePassword);
      setDeleteModalOpen(false);
      setDeletePassword('');
      navigate('/');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleDeleteRig = async (rigId: string) => {
    setDeletingRigId(rigId);
    try {
      await apiClient.deleteSavedRig(rigId);
      setRigs((prev) => prev.filter((r) => r.id !== rigId));
    } finally {
      setDeletingRigId(null);
    }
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
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-xs font-mono text-neutral-600">Full Name</dt>
                      {!editingName && (
                        <button
                          type="button"
                          onClick={() => {
                            setNameInput(user.name);
                            setNameFeedback(null);
                            setEditingName(true);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#d94813] hover:underline"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                      )}
                    </div>
                    {editingName ? (
                      <form onSubmit={handleUpdateName} noValidate className="mt-2 space-y-2">
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          aria-label="Full Name"
                          aria-describedby={nameFeedback ? 'account-name-status' : undefined}
                          minLength={2}
                          maxLength={80}
                          required
                          className="lab-input w-full rounded-md border border-[#cdc7b5] bg-[#f5f2e9] px-2.5 py-1.5 text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={nameBusy}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-60"
                          >
                            <Check className="w-3 h-3" />
                            {nameBusy ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingName(false);
                              setNameInput(user.name);
                              setNameFeedback(null);
                            }}
                            className="px-2.5 py-1 rounded-md border border-[#cdc7b5] bg-[#f5f2e9] text-xs font-medium text-neutral-700 hover:bg-[#ded8c7]"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <dd className="font-semibold text-[#141416] mt-1">{user.name}</dd>
                    )}
                    <div
                      id="account-name-status"
                      role="status"
                      aria-live="polite"
                      className={
                        nameFeedback
                          ? `mt-2 text-xs font-medium ${
                              nameFeedback.type === 'ok' ? 'text-emerald-800' : 'text-red-800'
                            }`
                          : 'visually-hidden'
                      }
                    >
                      {nameFeedback?.text ?? ''}
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3.5">
                    <dt className="text-xs font-mono text-neutral-600">Email Address</dt>
                    <dd className="font-semibold text-xs sm:text-sm text-[#141416] mt-1 break-words">
                      {user.email}
                    </dd>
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
                          ? 'Your account, sessions, and saved lab runs persist in MongoDB.'
                          : 'Set MONGODB_URI in .env to persist accounts across server restarts.'}
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-lg bg-[#eae5d8] border border-[#cdc7b5] p-3">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#141416] block">Hardened Cookie &amp; CSRF Defense</strong>
                        Sliding 7-day / 30-day max HTTP-only session with scrypt (N=32768) hashing,
                        automatic token rotation, and double-submit CSRF protection.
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

            {/* Active Sessions / Devices */}
            <section className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-[#d94813]" />
                  <h2 className="text-base font-bold text-[#141416]">
                    Active Sessions &amp; Devices ({loadingRuns ? '...' : sessions.length})
                  </h2>
                </div>
                {sessions.length > 1 && (
                  <button
                    type="button"
                    disabled={logoutAllBusy}
                    onClick={() => void handleSignOutAll()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 bg-red-50 text-xs font-semibold text-red-900 hover:bg-red-100 disabled:opacity-50 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {logoutAllBusy ? 'Signing out...' : 'Sign Out All Devices'}
                  </button>
                )}
              </div>

              {sessions.length === 0 ? (
                <p className="text-xs text-neutral-700 rounded-xl border border-[#cdc7b5] bg-[#eae5d8] p-4">
                  No active device sessions found.
                </p>
              ) : (
                <div className="divide-y divide-[#cdc7b5] rounded-xl border border-[#cdc7b5] bg-[#eae5d8] overflow-hidden">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#141416]">
                            {formatDeviceLabel(session.userAgent)}
                          </span>
                          {session.isCurrent && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-[11px] font-semibold text-emerald-900">
                              Current device
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-neutral-600">
                          IP {session.ipPrefix} &middot; Last active{' '}
                          {new Date(session.lastActiveAt).toLocaleString()}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={revokingSessionId === session.id}
                        onClick={() => void handleRevokeSession(session)}
                        className="px-3 py-1.5 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] text-xs font-semibold text-neutral-800 hover:border-red-300 hover:text-red-900 disabled:opacity-50 transition-colors shrink-0"
                      >
                        {revokingSessionId === session.id
                          ? 'Revoking...'
                          : session.isCurrent
                            ? 'Sign Out'
                            : 'Revoke'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Change Password */}
            <section className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#d94813]" />
                <h2 className="text-base font-bold text-[#141416]">Change Password</h2>
              </div>
              <p className="text-xs text-neutral-700">
                Use 10+ characters (letter + number/symbol) or 8+ with upper, lower, and a number or
                symbol. Updating rotates this session token and signs out all other devices.
              </p>

              <form onSubmit={handleChangePassword} noValidate className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="acct-current-pw" className="block text-xs font-medium text-neutral-800 mb-1">
                      Current Password
                    </label>
                    <input
                      id="acct-current-pw"
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      aria-describedby={pwFeedback ? 'account-pw-status' : undefined}
                      placeholder="••••••••"
                      className="lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
                    />
                  </div>
                  <div>
                    <label htmlFor="acct-new-pw" className="block text-xs font-medium text-neutral-800 mb-1">
                      New Password
                    </label>
                    <input
                      id="acct-new-pw"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      aria-describedby={pwFeedback ? 'account-pw-status' : undefined}
                      placeholder="••••••••"
                      className="lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
                    />
                  </div>
                  <div>
                    <label htmlFor="acct-confirm-pw" className="block text-xs font-medium text-neutral-800 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      id="acct-confirm-pw"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      aria-describedby={pwFeedback ? 'account-pw-status' : undefined}
                      placeholder="••••••••"
                      className="lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
                    />
                  </div>
                </div>

                <div
                  id="account-pw-status"
                  role="status"
                  aria-live="polite"
                  className={
                    pwFeedback
                      ? `rounded-lg border px-3 py-2 text-xs ${
                          pwFeedback.type === 'ok'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            : 'border-red-300 bg-red-50 text-red-900'
                        }`
                      : 'visually-hidden'
                  }
                >
                  {pwFeedback?.text ?? ''}
                </div>

                <button
                  type="submit"
                  disabled={pwBusy}
                  className="px-4 py-2 rounded-lg bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-60 transition-colors"
                >
                  {pwBusy ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            </section>

            {/* Recent Security Activity */}
            <section className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#d94813]" />
                <h2 className="text-base font-bold text-[#141416]">
                  Recent Security Activity ({loadingRuns ? '...' : auditLogs.length})
                </h2>
              </div>

              {auditLogs.length === 0 ? (
                <p className="text-xs text-neutral-700 rounded-xl border border-[#cdc7b5] bg-[#eae5d8] p-4">
                  No security events logged yet.
                </p>
              ) : (
                <div className="divide-y divide-[#cdc7b5] rounded-xl border border-[#cdc7b5] bg-[#eae5d8] overflow-hidden max-h-72 overflow-y-auto overscroll-contain">
                  {auditLogs.slice(0, 15).map((entry) => {
                    const meta = AUDIT_EVENT_LABELS[entry.event] ?? {
                      label: entry.event,
                      tone: 'ok' as const,
                    };
                    const badgeClass =
                      meta.tone === 'err'
                        ? 'bg-red-100 text-red-900 border-red-300'
                        : meta.tone === 'warn'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-emerald-100 text-emerald-900 border-emerald-300';
                    return (
                      <div
                        key={entry.id}
                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 ${badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {entry.detail && (
                            <span className="text-neutral-700 truncate">{entry.detail}</span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-neutral-600 shrink-0 tabular-nums">
                          {entry.ipPrefix} &middot; {new Date(entry.timestamp).toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Saved Apparatus Rigs */}
            <section className="rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-[#d94813]" />
                  <h2 className="text-base font-bold text-[#141416]">
                    Saved Apparatus Rigs ({loadingRuns ? '...' : rigs.length})
                  </h2>
                </div>
                <span className="text-xs font-mono text-neutral-600">
                  Save custom bench setups from the Apparatus Builder drawer
                </span>
              </div>

              {rigs.length === 0 ? (
                <p className="text-xs text-neutral-700 rounded-xl border border-[#cdc7b5] bg-[#eae5d8] p-4">
                  No custom rigs saved yet. Open any laboratory bench, toggle Apparatus Builder, and
                  save a rig layout to reload it anytime.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {rigs.map((rig) => {
                    const expLabel =
                      EXPERIMENT_CATALOG.find((e) => e.id === rig.experiment)?.title ?? rig.experiment;
                    return (
                      <div
                        key={rig.id}
                        className="rounded-xl border border-[#cdc7b5] bg-[#eae5d8] p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-bold text-[#141416] truncate">{rig.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-neutral-700">
                            <span>{expLabel}</span>
                            <span>&middot;</span>
                            <span>{rig.stagedIds.length} pcs</span>
                            <span>&middot;</span>
                            <span>{rig.mode === 'build_rig' ? 'Build Rig' : 'Pre-Assembled'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            to={`/labs/${rig.experiment}?rig=${encodeURIComponent(rig.id)}`}
                            className="px-3 py-1.5 rounded-lg bg-[#141416] text-white text-xs font-semibold hover:bg-neutral-800"
                          >
                            Open Rig
                          </Link>
                          <button
                            type="button"
                            disabled={deletingRigId === rig.id}
                            onClick={() => void handleDeleteRig(rig.id)}
                            aria-label={`Delete saved rig ${rig.name}`}
                            className="p-1.5 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] text-neutral-700 hover:text-red-800 hover:border-red-300 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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

            {/* Danger Zone — Self-Service Account Deletion */}
            <section className="rounded-2xl border border-red-300 bg-red-50/70 p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <div className="flex items-center gap-2 text-red-900">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <h2 className="text-base font-bold">Delete Account</h2>
                </div>
                <p className="text-xs text-red-900/90 leading-relaxed">
                  Permanently removes your account, active device sessions, saved lab runs, and
                  saved apparatus rigs. This action cannot be undone.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeletePassword('');
                  setDeleteError(null);
                  setDeleteModalOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold transition-colors shrink-0"
              >
                Delete Account
              </button>
            </section>

            <ModalDialog
              isOpen={deleteModalOpen}
              onClose={() => setDeleteModalOpen(false)}
              ariaLabelledBy="delete-account-modal-title"
              className="w-[calc(100vw-2rem)] max-w-md"
            >
              <div className="bg-[#f5f2e9] border border-[#cdc7b5] rounded-2xl p-6 space-y-4 text-[#141416]">
                <div className="flex items-start justify-between gap-3 border-b border-[#cdc7b5] pb-3">
                  <div>
                    <h2 id="delete-account-modal-title" className="text-base font-bold text-red-900">
                      Confirm Account Deletion
                    </h2>
                    <p className="text-xs text-neutral-700 mt-0.5">
                      Enter your current password to permanently delete {user.email}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteModalOpen(false)}
                    aria-label="Close delete account dialog"
                    className="p-1 text-neutral-600 hover:text-neutral-950"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleDeleteAccount} noValidate className="space-y-3">
                  <div>
                    <label
                      htmlFor="delete-account-password"
                      className="block text-xs font-medium text-neutral-800 mb-1"
                    >
                      Current Password
                    </label>
                    <input
                      id="delete-account-password"
                      type="password"
                      required
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="••••••••"
                      className="lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3 py-2 text-sm text-[#141416] focus:outline-none focus:border-red-700"
                    />
                  </div>

                  {deleteError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
                    >
                      {deleteError}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDeleteModalOpen(false)}
                      className="px-3.5 py-2 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-xs font-semibold text-neutral-800 hover:bg-[#ded8c7]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deleteBusy}
                      className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {deleteBusy ? 'Deleting...' : 'Permanently Delete'}
                    </button>
                  </div>
                </form>
              </div>
            </ModalDialog>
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

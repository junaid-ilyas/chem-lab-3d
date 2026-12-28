import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FlaskConical, Loader2, LogOut, UserCheck } from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteNavbar } from '../components/SiteNavbar';
import { useAuth } from '../context/AuthContext';
import { createDemoCredentials } from '../services/runArchiveHelpers';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const { user, login, register, logout, enterGuestMode, storageMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  useEffect(() => {
    const state = location.state as
      | { demoCredentials?: { name: string; email: string; password: string } }
      | null;
    if (isRegister && state?.demoCredentials) {
      setName(state.demoCredentials.name);
      setEmail(state.demoCredentials.email);
      setPassword(state.demoCredentials.password);
      setErrorMessage(null);
      setSubmittedOnce(false);
    }
  }, [isRegister, location.state]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmittedOnce(true);
    setErrorMessage(null);

    if (isRegister && name.trim().length < 2) {
      setErrorMessage('Enter a display name of at least 2 characters.');
      return;
    }
    if (!email.includes('@')) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    if (password.length < (isRegister ? 8 : 1)) {
      setErrorMessage(
        isRegister ? 'Password must be at least 8 characters.' : 'Enter your password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate('/dashboard');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestEntry = () => {
    enterGuestMode();
    navigate('/labs/titration');
  };

  const handleFillDemo = () => {
    const demo = createDemoCredentials();
    setName(demo.name);
    setEmail(demo.email);
    setPassword(demo.password);
    setErrorMessage(null);
    setSubmittedOnce(false);
    if (!isRegister) {
      navigate('/register', { state: { demoCredentials: demo } });
    }
  };

  return (
    <div className="lab-editorial-shell min-h-dvh bg-[#eae5d8] text-[#141416] flex flex-col">
      <SiteNavbar />

      <main className="flex-1 flex items-center justify-center p-6">
        {user ? (
          <section className="w-full max-w-md rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#eae5d8] border border-[#cdc7b5] text-[#d94813] flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#141416]">Signed in as {user.name}</h1>
                <p className="text-xs text-neutral-600">{user.email}</p>
              </div>
            </div>

            <p className="text-sm text-neutral-700 leading-relaxed">
              Your session is active on the{' '}
              <strong>{storageMode === 'mongodb' ? 'MongoDB' : 'In-Memory Dev'}</strong> store.
            </p>

            <div className="space-y-2.5 pt-1">
              <Link
                to="/dashboard"
                className="block w-full text-center py-2.5 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 transition-colors"
              >
                Open Student Dashboard
              </Link>
              <Link
                to="/account"
                className="block w-full text-center py-2.5 rounded-lg border border-[#cdc7b5] bg-[#eae5d8] text-sm font-semibold text-[#141416] hover:bg-[#ded8c7] transition-colors"
              >
                View Account Details
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full py-2 rounded-lg text-xs font-semibold text-[#d94813] hover:underline flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </section>
        ) : (
          <section className="w-full max-w-md rounded-2xl border border-[#cdc7b5] bg-[#f5f2e9] p-7 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#eae5d8] border border-[#cdc7b5] text-[#d94813] flex items-center justify-center">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-[#141416]">
                    {isRegister ? 'Create Student Account' : 'Sign In to ChemLab 3D'}
                  </h1>
                  <p className="text-xs text-neutral-600">
                    {storageMode === 'mongodb' ? 'MongoDB persistence' : 'In-memory dev store'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleFillDemo}
                className="text-xs font-semibold text-[#d94813] hover:underline shrink-0"
              >
                Fill demo
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {isRegister && (
                <div className="space-y-1">
                  <label htmlFor="auth-name" className="block text-xs font-medium text-neutral-800">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={submittedOnce && name.trim().length < 2}
                    aria-describedby={errorMessage ? 'auth-form-error' : undefined}
                    placeholder="Alex Student"
                    className={`lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416] focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                      submittedOnce && name.trim().length < 2 ? 'user-invalid-fallback' : ''
                    }`}
                  />
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="auth-email" className="block text-xs font-medium text-neutral-800">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={submittedOnce && !email.includes('@')}
                  aria-describedby={errorMessage ? 'auth-form-error' : undefined}
                  placeholder="alex.student@chemlab.test"
                  className={`lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416] focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                    submittedOnce && !email.includes('@') ? 'user-invalid-fallback' : ''
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="auth-password" className="block text-xs font-medium text-neutral-800">
                  Password {isRegister ? '(10+ chars or 8+ mixed)' : ''}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                  minLength={isRegister ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={submittedOnce && password.length < (isRegister ? 8 : 1)}
                  aria-describedby={errorMessage ? 'auth-form-error' : undefined}
                  placeholder="••••••••"
                  className={`lab-input w-full rounded-lg border border-[#cdc7b5] bg-[#eae5d8] px-3.5 py-2 text-sm text-[#141416] focus:outline-none focus:border-[#141416] focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                    submittedOnce && password.length < (isRegister ? 8 : 1)
                      ? 'user-invalid-fallback'
                      : ''
                  }`}
                />
              </div>

              <div
                id="auth-form-error"
                role="status"
                aria-live="polite"
                className={
                  errorMessage
                    ? 'rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900'
                    : 'visually-hidden'
                }
              >
                {errorMessage ?? ''}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isRegister ? 'Create Account & Open Dashboard' : 'Sign In & Open Dashboard'}
              </button>
            </form>

            <div className="pt-4 border-t border-[#cdc7b5] space-y-3 text-center">
              <button
                type="button"
                onClick={handleGuestEntry}
                className="w-full py-2 rounded-lg border border-[#cdc7b5] bg-[#ded8c7] hover:bg-[#d3ccba] text-xs font-semibold text-[#141416] transition-colors"
              >
                Continue as Guest (No Save Persistence)
              </button>

              <p className="text-xs text-neutral-700">
                {isRegister ? (
                  <>
                    Already registered?{' '}
                    <Link to="/login" className="underline font-semibold text-[#141416]">
                      Sign in
                    </Link>
                  </>
                ) : (
                  <>
                    Need an account?{' '}
                    <Link to="/register" className="underline font-semibold text-[#141416]">
                      Create an account
                    </Link>
                  </>
                )}
              </p>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
};

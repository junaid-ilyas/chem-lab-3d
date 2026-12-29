import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteNavbar } from '../components/SiteNavbar';
import { useAuth } from '../context/AuthContext';
import { createDemoCredentials } from '../services/runArchiveHelpers';

interface AuthPageProps {
  mode: 'login' | 'register';
}

const CARD_SHADOW =
  '[box-shadow:0_0_0_1px_oklch(0_0_0/0.07),0_2px_6px_-2px_oklch(0_0_0/0.06),0_12px_28px_-8px_oklch(0_0_0/0.09)]';
const CONTROL_SHADOW =
  '[box-shadow:0_0_0_1px_oklch(0_0_0/0.08),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)]';
const CONTROL_SHADOW_HOVER =
  'hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.12),0_1px_3px_-1px_oklch(0_0_0/0.08),0_3px_6px_0_oklch(0_0_0/0.06)]';

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const { user, login, register, logout, enterGuestMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  useEffect(() => {
    setErrorMessage(null);
    setSubmittedOnce(false);
    setShowPassword(false);
  }, [mode]);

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

      <main className="flex-1 flex items-center justify-center px-5 py-10 sm:py-12">
        {user ? (
          <section
            className={`w-full max-w-md rounded-2xl bg-[#f5f2e9] border border-transparent ${CARD_SHADOW} p-6 sm:p-7 space-y-6`}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#141416] text-amber-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" strokeWidth={2} absoluteStrokeWidth />
              </div>
              <div className="min-w-0">
                <h1 className="text-[18px] font-bold tracking-[-0.015em] text-[#141416] leading-snug truncate">
                  {user.name}
                </h1>
                <p className="text-[13px] text-neutral-600 truncate mt-0.5">{user.email}</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#ebe6d9] p-3.5 flex items-center gap-2.5 text-[13px] leading-snug text-neutral-800">
              <ShieldCheck
                className="w-4 h-4 text-emerald-700 shrink-0"
                strokeWidth={2}
                absoluteStrokeWidth
              />
              <p className="font-medium text-[#141416]">Signed in with HttpOnly JWT cookies</p>
            </div>

            <div className="space-y-2.5">
              <Link
                to="/dashboard"
                className="w-full ps-4 pe-3.5 py-2.5 rounded-xl bg-[#141416] hover:bg-neutral-800 text-[#f5f2e9] text-[14px] font-semibold transition-all flex items-center justify-center gap-2 active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5f2e9]"
              >
                <span>Open Student Dashboard</span>
                <ArrowRight className="w-4 h-4 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
              </Link>
              <Link
                to="/account"
                className={`w-full px-4 py-2.5 rounded-xl bg-[#faf8f2] hover:bg-white border border-transparent ${CONTROL_SHADOW} ${CONTROL_SHADOW_HOVER} text-[14px] font-semibold text-[#141416] transition-all flex items-center justify-center active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
              >
                View Account Details
              </Link>
            </div>

            <div className="pt-4 border-t border-[#d8d2c3]">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full ps-3.5 pe-4 py-2 rounded-lg text-[13px] font-semibold text-[#c23e0e] hover:bg-[#d94813]/[0.08] transition-colors flex items-center justify-center gap-2 active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
              >
                <LogOut className="w-4 h-4 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
                <span>Sign Out</span>
              </button>
            </div>
          </section>
        ) : (
          <section
            className={`w-full max-w-md rounded-2xl bg-[#f5f2e9] border border-transparent ${CARD_SHADOW} p-6 sm:p-7 space-y-6`}
          >
            {/* Header & Mark */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#141416] text-amber-400 flex items-center justify-center shrink-0">
                  <FlaskConical className="w-5 h-5" strokeWidth={2} absoluteStrokeWidth />
                </div>
                <h1 className="text-[19px] font-bold tracking-[-0.02em] text-[#141416] leading-tight truncate">
                  {isRegister ? 'Create Account' : 'Sign In to ChemLab 3D'}
                </h1>
              </div>

              <button
                type="button"
                onClick={handleFillDemo}
                className="px-2.5 py-1 rounded-lg text-[12.5px] font-semibold text-[#c23e0e] hover:bg-[#d94813]/[0.09] transition-colors shrink-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
              >
                Fill demo
              </button>
            </div>

            {/* Concentric Segmented Mode Switcher: outer 10px, p-1 (4px) -> inner 6px */}
            <nav
              aria-label="Authentication mode"
              className="grid grid-cols-2 bg-[#e3ddd0] p-1 rounded-[10px] border border-transparent [box-shadow:inset_0_0_0_1px_oklch(0_0_0/0.06)]"
            >
              <Link
                to="/login"
                aria-current={!isRegister ? 'page' : undefined}
                className={`py-1.5 px-3 rounded-[6px] text-center text-[13px] font-semibold transition-all [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                  !isRegister
                    ? 'bg-[#141416] text-[#f5f2e9] [box-shadow:0_1px_2px_oklch(0_0_0/0.18)]'
                    : 'text-neutral-700 hover:text-[#141416]'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                aria-current={isRegister ? 'page' : undefined}
                className={`py-1.5 px-3 rounded-[6px] text-center text-[13px] font-semibold transition-all [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                  isRegister
                    ? 'bg-[#141416] text-[#f5f2e9] [box-shadow:0_1px_2px_oklch(0_0_0/0.18)]'
                    : 'text-neutral-700 hover:text-[#141416]'
                }`}
              >
                Create Account
              </Link>
            </nav>

            {/* Auth Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {isRegister && (
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-[13px] font-medium text-[#141416]">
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
                    className={`lab-input w-full rounded-xl border border-[#c5bea9] bg-[#faf8f2] px-3.5 py-2.5 text-[14px] text-[#141416] placeholder:text-neutral-500 transition-colors focus:outline-none focus:border-[#141416] focus:ring-2 focus:ring-[#d94813]/20 ${
                      submittedOnce && name.trim().length < 2 ? 'user-invalid-fallback' : ''
                    }`}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-[13px] font-medium text-[#141416]">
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
                  className={`lab-input w-full rounded-xl border border-[#c5bea9] bg-[#faf8f2] px-3.5 py-2.5 text-[14px] text-[#141416] placeholder:text-neutral-500 transition-colors focus:outline-none focus:border-[#141416] focus:ring-2 focus:ring-[#d94813]/20 ${
                    submittedOnce && !email.includes('@') ? 'user-invalid-fallback' : ''
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="auth-password" className="block text-[13px] font-medium text-[#141416]">
                    Password
                  </label>
                  {isRegister && (
                    <span className="text-[11.5px] text-neutral-600">
                      10+ chars or 8+ mixed
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    required
                    minLength={isRegister ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={submittedOnce && password.length < (isRegister ? 8 : 1)}
                    aria-describedby={errorMessage ? 'auth-form-error' : undefined}
                    placeholder="••••••••"
                    className={`lab-input w-full rounded-xl border border-[#c5bea9] bg-[#faf8f2] ps-3.5 pe-11 py-2.5 text-[14px] text-[#141416] placeholder:text-neutral-500 transition-colors focus:outline-none focus:border-[#141416] focus:ring-2 focus:ring-[#d94813]/20 ${
                      submittedOnce && password.length < (isRegister ? 8 : 1)
                        ? 'user-invalid-fallback'
                        : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute top-1/2 end-1.5 -translate-y-1/2 w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
                    )}
                  </button>
                </div>
              </div>

              <div
                id="auth-form-error"
                role="status"
                aria-live="polite"
                className={
                  errorMessage
                    ? 'rounded-xl bg-red-950/[0.06] px-3.5 py-2.5 text-[13px] leading-snug text-red-950'
                    : 'visually-hidden'
                }
              >
                {errorMessage ?? ''}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-2.5 rounded-xl bg-[#141416] hover:bg-neutral-800 text-[#f5f2e9] text-[14px] font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5f2e9] ${
                  submitting ? 'ps-3.5 pe-4' : 'px-4'
                }`}
              >
                {submitting && (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} absoluteStrokeWidth />
                )}
                <span>
                  {isRegister ? 'Create Account & Open Dashboard' : 'Sign In & Open Dashboard'}
                </span>
              </button>
            </form>

            {/* Secondary Actions */}
            <div className="pt-5 border-t border-[#d8d2c3] space-y-3 text-center">
              <button
                type="button"
                onClick={handleGuestEntry}
                className={`w-full ps-4 pe-3.5 py-2.5 rounded-xl bg-[#faf8f2] hover:bg-white border border-transparent ${CONTROL_SHADOW} ${CONTROL_SHADOW_HOVER} text-[13px] font-semibold text-[#141416] transition-all flex items-center justify-center gap-1.5 active:scale-[0.985] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
              >
                <span>Continue as Guest</span>
                <ArrowRight
                  className="w-3.5 h-3.5 text-neutral-500 rtl:-scale-x-100"
                  strokeWidth={2}
                  absoluteStrokeWidth
                />
              </button>

              <p className="text-[12px] text-neutral-600">
                Guest sessions work offline without saving lab runs.
              </p>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
};

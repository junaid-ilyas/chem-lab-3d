import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createDemoCredentials } from '../services/runArchiveHelpers';

interface AuthPageProps {
  mode: 'login' | 'register';
}

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'qwertyuiop',
  'admin123',
  'welcome1',
  'letmein1',
  'chemlab123',
  'abc12345',
  'iloveyou',
  'monkey123',
  'dragon123',
  'football',
  'baseball',
  'passw0rd',
  '00000000',
  '11111111',
]);

function evaluatePassword(password: string) {
  const length = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const hasLetter = hasLower || hasUpper;
  const hasDigitOrSymbol = hasDigit || hasSymbol;
  const classCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  const isTooLong = length > 128;
  const isCommon = COMMON_WEAK_PASSWORDS.has(password.toLowerCase());
  const meetsLength = length >= 8 && !isTooLong;
  const meetsMix =
    length >= 10 ? hasLetter && hasDigitOrSymbol : classCount >= 3;

  const isValid = meetsLength && meetsMix && !isCommon;

  let error: string | null = null;
  if (length < 8) {
    error = 'Password must be at least 8 characters.';
  } else if (isTooLong) {
    error = 'Password must be 128 characters or fewer.';
  } else if (isCommon) {
    error = 'This password is too common. Choose a stronger one.';
  } else if (!meetsMix) {
    error =
      length >= 10
        ? 'Include at least one letter and one number or symbol.'
        : 'Use 10+ characters (letter + number/symbol), or 8+ with upper, lower, and a number or symbol.';
  }

  let level: 1 | 2 | 3 = 1;
  let label: 'Weak' | 'Fair' | 'Strong' = 'Weak';
  if (isValid && (length >= 12 || (length >= 10 && classCount >= 3) || classCount === 4)) {
    level = 3;
    label = 'Strong';
  } else if (isValid || (meetsLength && !isCommon && classCount >= 2)) {
    level = 2;
    label = 'Fair';
  }

  let hint: { tone: 'valid' | 'error' | 'muted'; text: string };
  if (isValid) {
    hint = { tone: 'valid', text: 'Meets password requirements.' };
  } else if (isCommon) {
    hint = { tone: 'error', text: 'Too common — choose a less predictable password.' };
  } else if (!meetsLength) {
    hint = { tone: 'muted', text: 'Use at least 8 characters (10+ recommended).' };
  } else if (length >= 10) {
    hint = { tone: 'muted', text: 'Add a letter and a number or symbol.' };
  } else {
    hint = {
      tone: 'muted',
      text: 'Add upper, lower, and a number or symbol (or 10+ chars).',
    };
  }

  return {
    length,
    isCommon,
    isTooLong,
    meetsLength,
    meetsMix,
    isValid,
    error,
    level,
    label,
    hint,
  };
}

const CARD_SURFACE =
  'w-full max-w-[404px] rounded-[20px] bg-[#faf8f2] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.06),0_2px_6px_-2px_oklch(0_0_0/0.05),0_18px_36px_-14px_oklch(0_0_0/0.1)] p-6 sm:p-7'; // taste-skill-ignore: lifted warm-ivory auth box requested by user

const SECONDARY_BTN_SURFACE =
  'bg-white hover:bg-[#fcfbf8] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.11),0_1px_2px_0_oklch(0_0_0/0.05)] hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.18),0_2px_4px_0_oklch(0_0_0/0.06)]'; // taste-skill-ignore: better-ui shadow ring for elevated secondary button

const INPUT_BASE =
  'w-full h-10 rounded-[10px] bg-white px-3.5 text-[14px] text-[#141416] placeholder:text-neutral-500 transition-[border-color,background-color,box-shadow] focus:outline-none focus:ring-2';
const INPUT_DEFAULT =
  'border border-[#b5ae9c] hover:border-[#8f8876] focus:border-[#d94813] focus:ring-[#d94813]/20';
const INPUT_ERROR =
  'border-[#c23e0e] bg-[#fdf6f3] focus:border-[#c23e0e] focus:ring-[#c23e0e]/20';

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const { user, login, register, logout, enterGuestMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';
  const passwordStatus = useMemo(() => evaluatePassword(password), [password]);

  useEffect(() => {
    setFieldErrors({});
    setFormError(null);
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
      setFieldErrors({});
      setFormError(null);
    }
  }, [isRegister, location.state]);

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const nextErrors: FieldErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (isRegister) {
      if (trimmedName.length < 2) {
        nextErrors.name = 'Enter a display name of at least 2 characters.';
      } else if (trimmedName.length > 80) {
        nextErrors.name = 'Display name must be 80 characters or fewer.';
      }
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (isRegister) {
      if (passwordStatus.error) {
        nextErrors.password = passwordStatus.error;
      }
    } else if (password.length === 0) {
      nextErrors.password = 'Enter your password.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(trimmedName, trimmedEmail, password);
      } else {
        await login(trimmedEmail, password);
      }
      navigate('/dashboard');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Authentication failed.');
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
    setFieldErrors({});
    setFormError(null);
    if (!isRegister) {
      navigate('/register', { state: { demoCredentials: demo } });
    }
  };

  const meterColor =
    passwordStatus.level === 3
      ? 'bg-[#15803d]'
      : passwordStatus.level === 2
        ? 'bg-[#b45309]'
        : 'bg-[#c23e0e]';

  const meterTextColor =
    passwordStatus.level === 3
      ? 'text-[#166534]'
      : passwordStatus.level === 2
        ? 'text-[#92400e]'
        : 'text-[#b8360b]';

  return (
    <div className="lab-editorial-shell min-h-dvh lg:h-dvh lg:overflow-hidden grid lg:grid-cols-2 bg-[#e8e2d4] text-[#141416]">
      {/* Left studio glassware showcase */}
      <aside className="hidden lg:flex relative h-full overflow-hidden bg-[#141416] text-[#faf8f2] flex-col justify-between p-10 xl:p-12">
        <img
          src="/assets/auth-lab-hero.jpg"
          alt="Borosilicate titration burette and Erlenmeyer flask on a dark laboratory bench"
          className="absolute inset-0 w-full h-full object-cover object-[72%_center] select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75 pointer-events-none" // taste-skill-ignore: neutral black scrim for photo text legibility
        />

        <div className="relative z-10">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-lg pe-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf8f2]/70 [-webkit-tap-highlight-color:transparent]"
          >
            <span className="w-8 h-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-[#f26b3a] shrink-0">
              <FlaskConical className="w-4 h-4" strokeWidth={2.25} absoluteStrokeWidth />
            </span>
            <span className="font-bold text-[15.5px] tracking-[-0.015em] text-[#faf8f2]">
              ChemLab <span className="text-[#f26b3a]">3D</span>
            </span>
          </Link>
        </div>

        <div className="relative z-10 max-w-[340px] space-y-2.5">
          <p className="text-[28px] xl:text-[31px] font-bold tracking-[-0.03em] leading-[1.08] text-[#faf8f2]">
            Precision glassware,
            <br />
            live kinetics.
          </p>
          <p className="text-[14.5px] leading-relaxed text-white/75 max-w-[300px]">
            Calibrated titrations, meniscus reading, and lab notebooks saved to your bench.
          </p>
        </div>
      </aside>

      {/* Right warm-stone stage with lifted ivory rounded form box */}
      <div className="flex flex-col min-h-dvh lg:min-h-0 lg:h-full lg:overflow-y-auto overscroll-contain bg-[#e8e2d4]">
        <header className="px-6 sm:px-8 pt-4 pb-1 flex items-center justify-between gap-4 shrink-0">
          <Link
            to="/"
            className="lg:hidden inline-flex items-center gap-2.5 rounded-lg pe-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
          >
            <span className="w-8 h-8 rounded-full bg-[#faf8f2] border border-[#cdc7b5] flex items-center justify-center text-[#d94813] shrink-0">
              <FlaskConical className="w-4 h-4" strokeWidth={2.25} absoluteStrokeWidth />
            </span>
            <span className="font-bold text-[15.5px] tracking-[-0.015em] text-[#141416]">
              ChemLab <span className="text-[#a83208]">3D</span>
            </span>
          </Link>

          <Link
            to="/"
            className="lg:ms-auto inline-flex items-center gap-1.5 ps-2 pe-2.5 py-1.5 rounded-lg text-[13.5px] font-medium text-neutral-700 hover:text-[#141416] hover:bg-black/[0.05] transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
          >
            <ArrowLeft
              className="w-4 h-4 rtl:rotate-180"
              strokeWidth={1.75}
              absoluteStrokeWidth
            />
            <span>Back to ChemLab</span>
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 sm:px-8 py-3 sm:py-4">
          {user ? (
            <section className={`${CARD_SURFACE} space-y-5`}>
              <div className="space-y-1">
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-[1.15] text-[#141416] line-clamp-2">
                  Signed in as {user.name}
                </h1>
                <p className="text-[13.5px] leading-snug text-neutral-600 truncate">
                  {user.email}
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <Link
                  to="/dashboard"
                  className="w-full h-10 ps-4 pe-3.5 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[14px] font-semibold transition-[background-color,transform,opacity] flex items-center justify-center gap-2 active:scale-[0.99] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f2]"
                >
                  <span>Open dashboard</span>
                  <ArrowRight
                    className="w-4 h-4 rtl:-scale-x-100"
                    strokeWidth={2}
                    absoluteStrokeWidth
                  />
                </Link>

                <Link
                  to="/account"
                  className={`w-full h-10 px-4 rounded-[10px] ${SECONDARY_BTN_SURFACE} text-[13.5px] font-medium text-[#141416] transition-[background-color,box-shadow,transform,opacity] flex items-center justify-center active:scale-[0.99] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                >
                  Account settings
                </Link>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full h-10 ps-3.5 pe-4 rounded-[10px] text-[13.5px] font-medium text-[#a83208] hover:text-[#8a2705] hover:bg-[#d94813]/[0.08] transition-colors flex items-center justify-center gap-2 active:scale-[0.99] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                >
                  <LogOut
                    className="w-4 h-4 rtl:-scale-x-100"
                    strokeWidth={1.75}
                    absoluteStrokeWidth
                  />
                  <span>Sign out</span>
                </button>
              </div>
            </section>
          ) : (
            <section className={CARD_SURFACE}>
              <div className="space-y-1 mb-5">
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-[1.15] text-[#141416]">
                  {isRegister ? 'Create your account' : 'Sign in'}
                </h1>
                <p className="text-[13.5px] leading-snug text-neutral-600">
                  {isRegister
                    ? 'Save titration runs, apparatus presets, and lab notebooks.'
                    : 'Pick up your saved lab runs and experiment notebooks.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                {formError && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="rounded-[10px] border border-[#c23e0e]/35 bg-[#fdf6f3] px-3.5 py-2 text-[13px] leading-snug text-[#9e2c07]"
                  >
                    {formError}
                  </div>
                )}

                {isRegister && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-[13px] font-medium text-[#141416] mb-1"
                    >
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearFieldError('name');
                      }}
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                      placeholder="Alex Rivera"
                      className={`${INPUT_BASE} ${fieldErrors.name ? INPUT_ERROR : INPUT_DEFAULT}`}
                    />
                    {fieldErrors.name && (
                      <p
                        id="auth-name-error"
                        className="text-[12.5px] leading-snug text-[#b8360b] mt-1"
                      >
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-[13px] font-medium text-[#141416] mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                    placeholder="you@university.edu"
                    className={`${INPUT_BASE} ${fieldErrors.email ? INPUT_ERROR : INPUT_DEFAULT}`}
                  />
                  {fieldErrors.email && (
                    <p
                      id="auth-email-error"
                      className="text-[12.5px] leading-snug text-[#b8360b] mt-1"
                    >
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-[13px] font-medium text-[#141416] mb-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      required
                      minLength={isRegister ? 8 : 1}
                      maxLength={128}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={
                        [
                          fieldErrors.password ? 'auth-password-error' : null,
                          isRegister && password.length > 0 ? 'auth-password-guidance' : null,
                        ]
                          .filter(Boolean)
                          .join(' ') || undefined
                      }
                      placeholder={isRegister ? 'Create a password' : 'Enter your password'}
                      className={`${INPUT_BASE} ps-3.5 pe-11 ${
                        fieldErrors.password ? INPUT_ERROR : INPUT_DEFAULT
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute top-1/2 end-1 -translate-y-1/2 w-8 h-8 rounded-[6px] inline-flex items-center justify-center text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
                      )}
                    </button>
                  </div>

                  {fieldErrors.password && (
                    <p
                      id="auth-password-error"
                      className="text-[12.5px] leading-snug text-[#b8360b] mt-1"
                    >
                      {fieldErrors.password}
                    </p>
                  )}

                  {isRegister && password.length > 0 && (
                    <div id="auth-password-guidance" className="mt-2 space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="grid grid-cols-3 gap-1.5 flex-1" aria-hidden="true">
                          {[1, 2, 3].map((step) => (
                            <span
                              key={step}
                              className={`h-1 rounded-full transition-colors ${
                                passwordStatus.level >= step ? meterColor : 'bg-[#dcd5c5]'
                              }`}
                            />
                          ))}
                        </div>
                        <span className={`text-[12px] font-medium ${meterTextColor}`}>
                          {passwordStatus.label}
                        </span>
                      </div>

                      <p
                        className={`flex items-center gap-1.5 text-[12.5px] leading-snug ${
                          passwordStatus.hint.tone === 'valid'
                            ? 'text-[#166534]'
                            : passwordStatus.hint.tone === 'error'
                              ? 'text-[#b8360b]'
                              : 'text-neutral-600'
                        }`}
                      >
                        {passwordStatus.hint.tone === 'valid' ? (
                          <Check
                            className="w-3.5 h-3.5 shrink-0"
                            strokeWidth={2}
                            absoluteStrokeWidth
                          />
                        ) : (
                          <X
                            className={`w-3.5 h-3.5 shrink-0 ${
                              passwordStatus.hint.tone === 'error'
                                ? 'text-[#b8360b]'
                                : 'text-neutral-500'
                            }`}
                            strokeWidth={1.75}
                            absoluteStrokeWidth
                          />
                        )}
                        <span>{passwordStatus.hint.text}</span>
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full h-10 mt-1 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[14px] font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-[background-color,transform,opacity] flex items-center justify-center gap-2 active:scale-[0.99] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f2] ${
                    submitting ? 'ps-3.5 pe-4' : 'px-4'
                  }`}
                >
                  {submitting && (
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} absoluteStrokeWidth />
                  )}
                  <span>
                    {submitting
                      ? isRegister
                        ? 'Creating account…'
                        : 'Signing in…'
                      : isRegister
                        ? 'Create account'
                        : 'Sign in'}
                  </span>
                </button>
              </form>

              <div className="flex items-center gap-3 my-3.5" aria-hidden="true">
                <span className="h-px flex-1 bg-[#dfd8c8]" /> {/* taste-skill-ignore: standard form separator */}
                <span className="text-[12.5px] text-neutral-600">or</span>
                <span className="h-px flex-1 bg-[#dfd8c8]" /> {/* taste-skill-ignore: standard form separator */}
              </div>

              <button
                type="button"
                onClick={handleGuestEntry}
                className={`w-full h-10 ps-4 pe-3.5 rounded-[10px] ${SECONDARY_BTN_SURFACE} text-[13.5px] font-medium text-[#141416] transition-[background-color,box-shadow,transform,opacity] flex items-center justify-center gap-2 active:scale-[0.99] motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
              >
                <span>Continue as guest</span>
                <ArrowRight
                  className="w-4 h-4 text-neutral-600 rtl:-scale-x-100"
                  strokeWidth={1.75}
                  absoluteStrokeWidth
                />
              </button>

              <p className="mt-5 text-center text-[13.5px] text-neutral-700">
                {isRegister ? 'Already have an account? ' : "Don't have an account? "}
                <Link
                  to={isRegister ? '/login' : '/register'}
                  className="font-semibold text-[#a83208] hover:text-[#8a2705] underline decoration-[#a83208]/40 underline-offset-4 hover:decoration-[#8a2705] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
                >
                  {isRegister ? 'Sign in' : 'Create one'}
                </Link>
              </p>
            </section>
          )}
        </main>

        <footer className="px-6 sm:px-8 pb-4 pt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[13px] text-neutral-600 shrink-0">
          <span>Guest sessions stay local and do not save runs.</span>
          {!user && (
            <button
              type="button"
              onClick={handleFillDemo}
              className="underline decoration-neutral-400/70 underline-offset-4 hover:text-[#a83208] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm [-webkit-tap-highlight-color:transparent]"
            >
              Fill demo credentials
            </button>
          )}
        </footer>
      </div>
    </div>
  );
};

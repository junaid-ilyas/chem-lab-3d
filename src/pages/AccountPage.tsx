import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ModalDialog } from '../components/ModalDialog';
import { useAuth } from '../context/AuthContext';
import { apiClient, LabRunRecord, SavedRigRecord } from '../services/apiClient';
import { exportRunsToCsv } from '../services/runArchiveHelpers';

type SettingsSection = 'profile' | 'security' | 'data';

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
  const meetsMix = length >= 10 ? hasLetter && hasDigitOrSymbol : classCount >= 3;
  const isValid = meetsLength && meetsMix && !isCommon;

  let error: string | null = null;
  if (length < 8) {
    error = 'New password must be at least 8 characters.';
  } else if (isTooLong) {
    error = 'New password must be 128 characters or fewer.';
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

  return { length, isCommon, meetsLength, meetsMix, isValid, error, level, label, hint };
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

const CARD_SURFACE =
  'rounded-[20px] bg-[#faf8f2] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.06),0_2px_6px_-2px_oklch(0_0_0/0.04),0_12px_24px_-10px_oklch(0_0_0/0.08)]';

const WHITE_CONTROL =
  'bg-white hover:bg-[#fcfbf8] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.1),0_1px_2px_0_oklch(0_0_0/0.04)] hover:[box-shadow:0_0_0_1px_oklch(0_0_0/0.16),0_2px_4px_0_oklch(0_0_0/0.06)]';

const INPUT_BASE =
  'w-full h-10 rounded-[10px] bg-white px-3.5 text-[14px] text-[#141416] placeholder:text-neutral-500 transition-[border-color,background-color,box-shadow] focus:outline-none focus:ring-2';
const INPUT_DEFAULT =
  'border border-[#b5ae9c] hover:border-[#8f8876] focus:border-[#d94813] focus:ring-[#d94813]/20';
const INPUT_ERROR =
  'border-[#c23e0e] bg-[#fdf6f3] focus:border-[#c23e0e] focus:ring-[#c23e0e]/20';

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  placeholder: string;
  minLength?: number;
  maxLength?: number;
  hasError?: boolean;
  describedBy?: string;
}

const PasswordInput: React.FC<PasswordInputProps> = ({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  minLength,
  maxLength = 128,
  hasError = false,
  describedBy,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-medium text-[#141416] mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          maxLength={maxLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          placeholder={placeholder}
          className={`${INPUT_BASE} ps-3.5 pe-11 ${hasError ? INPUT_ERROR : INPUT_DEFAULT}`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute top-1/2 end-1 -translate-y-1/2 w-8 h-8 rounded-[6px] inline-flex items-center justify-center text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
        >
          {visible ? (
            <EyeOff className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
          ) : (
            <Eye className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
          )}
        </button>
      </div>
    </div>
  );
};

export const AccountPage: React.FC = () => {
  const {
    user,
    loading,
    logout,
    enterGuestMode,
    updateProfile,
    changePassword,
    deleteAccount,
  } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState<SettingsSection>('profile');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [runs, setRuns] = useState<LabRunRecord[]>([]);
  const [rigs, setRigs] = useState<SavedRigRecord[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(false);

  // Profile Display Name state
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

  const passwordStatus = useMemo(() => evaluatePassword(newPassword), [newPassword]);
  const isNameDirty = user ? nameInput.trim() !== user.name : false;

  useEffect(() => {
    if (!user) {
      setRuns([]);
      setRigs([]);
      setNameInput('');
      return;
    }

    setNameInput(user.name);
    let cancelled = false;
    setLoadingArchive(true);
    Promise.all([
      apiClient.listLabRuns().catch(() => ({ runs: [] as LabRunRecord[] })),
      apiClient.listSavedRigs().catch(() => ({ rigs: [] as SavedRigRecord[] })),
    ])
      .then(([runRes, rigRes]) => {
        if (!cancelled) {
          setRuns(runRes.runs);
          setRigs(rigRes.rigs);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingArchive(false);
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

  const handleSelectSection = (section: SettingsSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  const handleSignOut = async () => {
    setMobileNavOpen(false);
    await logout();
    navigate('/');
  };

  const handleUpdateName = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNameFeedback(null);
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setNameFeedback({ type: 'err', text: 'Display name must be at least 2 characters.' });
      return;
    }
    if (trimmed.length > 80) {
      setNameFeedback({ type: 'err', text: 'Display name must be 80 characters or fewer.' });
      return;
    }
    setNameBusy(true);
    try {
      await updateProfile(trimmed);
      setNameFeedback({ type: 'ok', text: 'Display name saved.' });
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
    if (passwordStatus.error) {
      setPwFeedback({ type: 'err', text: passwordStatus.error });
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
        text: 'Password updated. All other active devices have been signed out.',
      });
    } catch (err) {
      setPwFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to change password.',
      });
    } finally {
      setPwBusy(false);
    }
  };

  const openDeleteModal = () => {
    setDeletePassword('');
    setDeleteError(null);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setDeletePassword('');
    setDeleteError(null);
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
      closeDeleteModal();
      navigate('/');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const userInitial = user?.name?.trim().charAt(0).toUpperCase() || 'U';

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

  const renderSidebarContent = (isDrawer = false) => {
    const navItems: Array<{
      id: SettingsSection;
      label: string;
      icon: React.FC<{ className?: string; strokeWidth?: number; absoluteStrokeWidth?: boolean }>;
    }> = [
      { id: 'profile', label: 'Profile', icon: UserIcon },
      { id: 'security', label: 'Security', icon: KeyRound },
      { id: 'data', label: 'Data & Privacy', icon: Download },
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
              aria-label="Close account navigation"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
            >
              <X className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
            </button>
          )}
        </div>

        {/* Navigation sections */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-2 space-y-5">
          <Link
            to="/dashboard"
            onClick={() => setMobileNavOpen(false)}
            className="w-full h-9 px-2.5 rounded-[9px] inline-flex items-center gap-2 text-[13.5px] font-medium text-neutral-700 hover:text-[#141416] hover:bg-black/[0.045] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
          >
            <ArrowLeft className="w-4 h-4 text-neutral-600 rtl:rotate-180" strokeWidth={1.75} absoluteStrokeWidth />
            <span>Back to Dashboard</span>
          </Link>

          <nav aria-label="Account settings" className="space-y-1">
            <p className="px-2.5 pb-1 text-[12.5px] font-medium text-neutral-600">Settings</p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative w-full h-9 px-2.5 rounded-[9px] flex items-center gap-2.5 text-[13.5px] transition-[background-color,color,box-shadow] [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] ${
                    isActive
                      ? 'bg-white text-[#141416] font-semibold border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.07),0_1px_2px_0_oklch(0_0_0/0.05)]'
                      : 'text-neutral-700 hover:text-[#141416] hover:bg-black/[0.045] font-medium border border-transparent'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute start-0 top-2 bottom-2 w-[3px] rounded-full bg-[#d94813]"
                    />
                  )}
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#d94813]' : 'text-neutral-600'}`}
                    strokeWidth={isActive ? 2 : 1.75}
                    absoluteStrokeWidth
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account footer */}
        <div className="mt-auto border-t border-[#ddd6c6] p-3 space-y-2 shrink-0">
          {user ? (
            <>
              <div className="flex items-center gap-2.5 p-2">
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
              </div>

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
                  onClick={() => void handleSignOut()}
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
                  Sign in to manage account settings.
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
            aria-label="Open account navigation"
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
            to="/dashboard"
            className={`h-8 px-3 rounded-[8px] ${WHITE_CONTROL} text-[12.5px] font-semibold text-[#141416] inline-flex items-center shrink-0 transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
          >
            Dashboard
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

      {/* Main Settings Column */}
      <main className="flex-1 min-w-0 px-5 sm:px-8 lg:px-10 py-7 sm:py-9 max-w-[820px] w-full mx-auto space-y-6">
        {!loading && !user ? (
          <>
            <header className="space-y-1">
              <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-tight text-[#141416]">
                Account Settings
              </h1>
              <p className="text-[14px] text-neutral-600 text-balance">
                Manage your profile, password, and saved lab data.
              </p>
            </header>

            <section className={`${CARD_SURFACE} p-6 sm:p-7 space-y-5`}>
              <div className="space-y-1.5 max-w-2xl">
                <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#141416]">
                  Sign in to manage your account
                </h2>
                <p className="text-[14px] leading-relaxed text-neutral-600">
                  Update your profile, change your password, and export saved lab runs.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/login"
                  className="h-10 px-5 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[14px] font-semibold inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f2]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className={`h-10 px-5 rounded-[10px] ${WHITE_CONTROL} text-[14px] font-medium text-[#141416] inline-flex items-center justify-center transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                >
                  Create account
                </Link>
                <Link
                  to="/labs/titration"
                  onClick={() => enterGuestMode()}
                  className="sm:ms-1 text-[13.5px] font-semibold text-[#a83208] hover:text-[#8a2705] underline decoration-[#a83208]/40 underline-offset-4 hover:decoration-[#8a2705] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] rounded-sm"
                >
                  Continue as guest
                </Link>
              </div>
            </section>
          </>
        ) : user ? (
          <>
            {activeSection === 'profile' && (
              <>
                <header className="space-y-1">
                  <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-tight text-[#141416]">
                    Profile
                  </h1>
                  <p className="text-[14px] text-neutral-600">
                    Manage how your name appears across saved runs and certificates.
                  </p>
                </header>

                <section className={`${CARD_SURFACE} p-6 sm:p-7 space-y-6`}>
                  <div className="flex items-center gap-3.5 pb-5 border-b border-[#e5dfd0]">
                    <span className="w-12 h-12 rounded-full bg-[#141416] text-[#faf8f2] text-[17px] font-bold flex items-center justify-center shrink-0">
                      {userInitial}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[16px] font-bold text-[#141416] truncate">
                        {user.name}
                      </h2>
                      <p className="text-[13.5px] text-neutral-600 truncate">{user.email}</p>
                    </div>
                  </div>

                  <form onSubmit={handleUpdateName} noValidate className="space-y-4">
                    <div className="max-w-md">
                      <label
                        htmlFor="account-name"
                        className="block text-[13px] font-medium text-[#141416] mb-1"
                      >
                        Full name
                      </label>
                      <input
                        id="account-name"
                        type="text"
                        autoComplete="name"
                        required
                        minLength={2}
                        maxLength={80}
                        value={nameInput}
                        onChange={(e) => {
                          setNameInput(e.target.value);
                          if (nameFeedback) setNameFeedback(null);
                        }}
                        aria-invalid={nameFeedback?.type === 'err'}
                        aria-describedby={nameFeedback ? 'account-name-status' : undefined}
                        className={`${INPUT_BASE} ${
                          nameFeedback?.type === 'err' ? INPUT_ERROR : INPUT_DEFAULT
                        }`}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div className="rounded-[12px] bg-[#f2ede1] px-3.5 py-2.5">
                        <p className="text-[12px] font-medium text-neutral-600">Email address</p>
                        <p className="text-[14px] font-medium text-[#141416] truncate mt-0.5">
                          {user.email}
                        </p>
                      </div>
                      <div className="rounded-[12px] bg-[#f2ede1] px-3.5 py-2.5">
                        <p className="text-[12px] font-medium text-neutral-600">Member since</p>
                        <p className="text-[14px] font-medium text-[#141416] tabular-nums mt-0.5">
                          {formatShortDate(user.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div
                      id="account-name-status"
                      role="status"
                      aria-live="polite"
                      className={
                        nameFeedback
                          ? `text-[13px] font-medium ${
                              nameFeedback.type === 'ok' ? 'text-[#166534]' : 'text-[#b8360b]'
                            }`
                          : 'visually-hidden'
                      }
                    >
                      {nameFeedback?.text ?? ''}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={nameBusy || !isNameDirty}
                        className="h-10 px-4 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13.5px] font-semibold disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-2 transition-[background-color,opacity,transform] active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f2] [-webkit-tap-highlight-color:transparent]"
                      >
                        {nameBusy && (
                          <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} absoluteStrokeWidth />
                        )}
                        <span>{nameBusy ? 'Saving…' : 'Save changes'}</span>
                      </button>

                      {isNameDirty && (
                        <button
                          type="button"
                          onClick={() => {
                            setNameInput(user.name);
                            setNameFeedback(null);
                          }}
                          className={`h-10 px-4 rounded-[10px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </form>
                </section>
              </>
            )}

            {activeSection === 'security' && (
              <>
                <header className="space-y-1">
                  <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-tight text-[#141416]">
                    Security
                  </h1>
                  <p className="text-[14px] text-neutral-600">
                    Update your password and manage your current session.
                  </p>
                </header>

                <section className={`${CARD_SURFACE} p-6 sm:p-7 space-y-5`}>
                  <div className="space-y-1">
                    <h2 className="text-[16px] font-bold text-[#141416]">Change password</h2>
                    <p className="text-[13.5px] text-neutral-600">
                      Updating your password signs out all other active devices.
                    </p>
                  </div>

                  <form onSubmit={handleChangePassword} noValidate className="space-y-4">
                    <div className="max-w-md">
                      <PasswordInput
                        id="acct-current-pw"
                        label="Current password"
                        value={currentPassword}
                        onChange={(v) => {
                          setCurrentPassword(v);
                          if (pwFeedback) setPwFeedback(null);
                        }}
                        autoComplete="current-password"
                        placeholder="Enter current password"
                        describedBy={pwFeedback ? 'account-pw-status' : undefined}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <PasswordInput
                          id="acct-new-pw"
                          label="New password"
                          value={newPassword}
                          onChange={(v) => {
                            setNewPassword(v);
                            if (pwFeedback) setPwFeedback(null);
                          }}
                          autoComplete="new-password"
                          minLength={8}
                          placeholder="Create new password"
                          describedBy={
                            [
                              pwFeedback ? 'account-pw-status' : null,
                              newPassword.length > 0 ? 'acct-pw-guidance' : null,
                            ]
                              .filter(Boolean)
                              .join(' ') || undefined
                          }
                        />
                        {newPassword.length > 0 && (
                          <div id="acct-pw-guidance" className="mt-2 space-y-1">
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
                                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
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

                      <PasswordInput
                        id="acct-confirm-pw"
                        label="Confirm new password"
                        value={confirmPassword}
                        onChange={(v) => {
                          setConfirmPassword(v);
                          if (pwFeedback) setPwFeedback(null);
                        }}
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="Re-enter new password"
                        hasError={confirmPassword.length > 0 && confirmPassword !== newPassword}
                        describedBy={pwFeedback ? 'account-pw-status' : undefined}
                      />
                    </div>

                    <div
                      id="account-pw-status"
                      role="status"
                      aria-live="polite"
                      className={
                        pwFeedback
                          ? `rounded-[10px] border px-3.5 py-2.5 text-[13px] leading-snug ${
                              pwFeedback.type === 'ok'
                                ? 'border-[#15803d]/30 bg-[#f0fdf4] text-[#166534]'
                                : 'border-[#c23e0e]/35 bg-[#fdf6f3] text-[#9e2c07]'
                            }`
                          : 'visually-hidden'
                      }
                    >
                      {pwFeedback?.text ?? ''}
                    </div>

                    <button
                      type="submit"
                      disabled={pwBusy}
                      className="h-10 px-4 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13.5px] font-semibold disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2 transition-[background-color,opacity,transform] active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f2] [-webkit-tap-highlight-color:transparent]"
                    >
                      {pwBusy && (
                        <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} absoluteStrokeWidth />
                      )}
                      <span>{pwBusy ? 'Updating…' : 'Update password'}</span>
                    </button>
                  </form>
                </section>

                <section className={`${CARD_SURFACE} p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                  <div className="space-y-0.5">
                    <h2 className="text-[15.5px] font-bold text-[#141416]">Active session</h2>
                    <p className="text-[13.5px] text-neutral-600">
                      Sign out of ChemLab 3D on this browser.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className={`h-10 ps-3.5 pe-4 rounded-[10px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] hover:text-[#a83208] inline-flex items-center justify-center gap-2 shrink-0 transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
                  >
                    <LogOut className="w-4 h-4 rtl:-scale-x-100" strokeWidth={1.75} absoluteStrokeWidth />
                    <span>Sign out</span>
                  </button>
                </section>
              </>
            )}

            {activeSection === 'data' && (
              <>
                <header className="space-y-1">
                  <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.025em] leading-tight text-[#141416]">
                    Data &amp; Privacy
                  </h1>
                  <p className="text-[14px] text-neutral-600">
                    Export your laboratory archive or permanently remove your account.
                  </p>
                </header>

                <section className={`${CARD_SURFACE} p-6 sm:p-7 space-y-5`}>
                  <div className="space-y-1">
                    <h2 className="text-[16px] font-bold text-[#141416]">Lab archive</h2>
                    <p className="text-[13.5px] text-neutral-600">
                      Your recorded experiments and saved apparatus presets.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[12px] bg-[#f2ede1] px-4 py-3.5">
                      <p className="text-[12.5px] font-medium text-neutral-600">Saved runs</p>
                      <p className="text-[24px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums mt-0.5 leading-none">
                        {loadingArchive ? '…' : runs.length}
                      </p>
                    </div>
                    <div className="rounded-[12px] bg-[#f2ede1] px-4 py-3.5">
                      <p className="text-[12.5px] font-medium text-neutral-600">
                        Saved apparatus rigs
                      </p>
                      <p className="text-[24px] font-bold tracking-[-0.02em] text-[#141416] tabular-nums mt-0.5 leading-none">
                        {loadingArchive ? '…' : rigs.length}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={loadingArchive || runs.length === 0}
                      onClick={() => exportRunsToCsv(runs)}
                      className={`h-10 ps-3.5 pe-4 rounded-[10px] ${WHITE_CONTROL} text-[13.5px] font-medium text-[#141416] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-2 transition-[background-color,box-shadow,opacity] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]`}
                    >
                      <Download className="w-4 h-4 text-[#d94813]" strokeWidth={1.75} absoluteStrokeWidth />
                      <span>Export runs CSV</span>
                    </button>

                    <Link
                      to="/dashboard"
                      className="h-10 ps-4 pe-3.5 rounded-[10px] bg-[#141416] hover:bg-[#242428] text-[#faf8f2] text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f2]"
                    >
                      <span>Open Dashboard</span>
                      <ArrowRight className="w-4 h-4 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
                    </Link>
                  </div>
                </section>

                <section className="rounded-[20px] bg-[#fdf6f3] border border-[#c23e0e]/25 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 max-w-lg">
                    <div className="flex items-center gap-2 text-[#9e2c07]">
                      <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                      <h2 className="text-[15.5px] font-bold">Delete account</h2>
                    </div>
                    <p className="text-[13.5px] leading-relaxed text-[#7c2d12]">
                      Permanently deletes your profile, active sessions, saved runs, and apparatus
                      rigs. This cannot be undone.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openDeleteModal}
                    className="h-10 px-4 rounded-[10px] bg-[#b8360b] hover:bg-[#9a2b07] text-[#faf8f2] text-[13.5px] font-semibold shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8360b] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fdf6f3] [-webkit-tap-highlight-color:transparent]"
                  >
                    Delete account
                  </button>
                </section>
              </>
            )}

            <ModalDialog
              isOpen={deleteModalOpen}
              onClose={closeDeleteModal}
              ariaLabelledBy="delete-account-modal-title"
              className="w-[calc(100vw-2rem)] max-w-md"
            >
              <div className="rounded-[20px] bg-[#faf8f2] border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.08),0_20px_48px_-12px_oklch(0_0_0/0.25)] p-6 space-y-5 text-[#141416]">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2
                      id="delete-account-modal-title"
                      className="text-[17px] font-bold text-[#9e2c07]"
                    >
                      Confirm account deletion
                    </h2>
                    <p className="text-[13.5px] leading-snug text-neutral-600">
                      Enter your current password to permanently delete{' '}
                      <span className="font-medium text-[#141416]">{user.email}</span>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    aria-label="Close delete account dialog"
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 hover:text-[#141416] hover:bg-black/[0.06] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} absoluteStrokeWidth />
                  </button>
                </div>

                <form onSubmit={handleDeleteAccount} noValidate className="space-y-4">
                  <PasswordInput
                    id="delete-account-password"
                    label="Current password"
                    value={deletePassword}
                    onChange={(v) => {
                      setDeletePassword(v);
                      if (deleteError) setDeleteError(null);
                    }}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    hasError={Boolean(deleteError)}
                  />

                  {deleteError && (
                    <div
                      role="alert"
                      className="rounded-[10px] border border-[#c23e0e]/35 bg-[#fdf6f3] px-3.5 py-2 text-[13px] text-[#9e2c07]"
                    >
                      {deleteError}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={closeDeleteModal}
                      className={`h-9 px-4 rounded-[9px] ${WHITE_CONTROL} text-[13px] font-medium text-[#141416] transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]`}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deleteBusy}
                      className="h-9 px-4 rounded-[9px] bg-[#b8360b] hover:bg-[#9a2b07] text-[#faf8f2] text-[13px] font-semibold disabled:opacity-60 inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8360b]"
                    >
                      {deleteBusy && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} absoluteStrokeWidth />
                      )}
                      <span>{deleteBusy ? 'Deleting…' : 'Permanently delete'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </ModalDialog>
          </>
        ) : (
          <div className={`${CARD_SURFACE} p-6 text-[14px] text-neutral-600`}>
            Loading account settings…
          </div>
        )}
      </main>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FlaskConical, LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SiteNavbarProps {
  onQuickGuestLaunch?: () => void;
}

export const SiteNavbar: React.FC<SiteNavbarProps> = ({ onQuickGuestLaunch }) => {
  const { user, logout, enterGuestMode } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  const isHome = location.pathname === '/' && !location.hash;
  const isExperiments = location.pathname === '/' && location.hash === '#experiments';
  const isMethodology = location.pathname === '/' && location.hash === '#methodology';
  const isDashboard = location.pathname === '/dashboard';
  const isAccount =
    location.pathname === '/account' ||
    location.pathname === '/login' ||
    location.pathname === '/register';

  const navLinkClass = (active: boolean) =>
    `relative py-5 text-sm font-medium transition-colors ${
      active
        ? 'text-[#141416] after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[2px] after:bg-[#d94813]'
        : 'text-neutral-700 hover:text-[#141416]'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#cdc7b5] bg-[#eae5d8]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-full bg-[#f5f2e9] border border-[#cdc7b5] flex items-center justify-center text-[#d94813]">
            <FlaskConical className="w-4 h-4" />
          </div>
          <span className="font-bold text-base tracking-tight text-[#141416]">
            ChemLab <span className="text-[#d94813]">3D</span>
          </span>
        </Link>

        <nav aria-label="Primary site navigation" className="hidden md:flex items-center gap-7">
          <Link to="/" aria-current={isHome ? 'page' : undefined} className={navLinkClass(isHome)}>
            Home
          </Link>
          <Link
            to="/#experiments"
            aria-current={isExperiments ? 'page' : undefined}
            className={navLinkClass(isExperiments)}
          >
            Experiments
          </Link>
          <Link
            to="/#methodology"
            aria-current={isMethodology ? 'page' : undefined}
            className={navLinkClass(isMethodology)}
          >
            Methodology
          </Link>
          <Link
            to="/dashboard"
            aria-current={isDashboard ? 'page' : undefined}
            className={navLinkClass(isDashboard)}
          >
            Dashboard
          </Link>
          <Link
            to="/account"
            aria-current={isAccount ? 'page' : undefined}
            className={navLinkClass(isAccount)}
          >
            Account
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              <Link
                to="/account"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f5f2e9] border border-[#cdc7b5] text-xs font-semibold text-[#141416] hover:bg-[#ded8c7] transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#d94813]" />
                <span>{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="hidden sm:inline-flex p-2 rounded-lg text-neutral-700 hover:text-[#141416] hover:bg-[#ded8c7] transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-block px-3 py-1.5 text-sm font-medium text-neutral-800 hover:text-[#141416]"
            >
              Sign in
            </Link>
          )}

          <Link
            to="/labs/titration"
            onClick={() => {
              if (!user) enterGuestMode();
              onQuickGuestLaunch?.();
            }}
            className="px-4 py-2 rounded-lg bg-[#141416] text-white text-sm font-semibold hover:bg-neutral-800 transition-colors"
          >
            Explore Labs
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-site-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-lg border border-[#cdc7b5] bg-[#f5f2e9] text-[#141416] hover:bg-[#ded8c7] transition-colors"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-site-menu"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#cdc7b5] bg-[#f5f2e9] px-5 py-4 space-y-2 text-sm font-medium"
        >
          <Link
            to="/"
            aria-current={isHome ? 'page' : undefined}
            className={`block py-2 hover:text-[#d94813] ${isHome ? 'text-[#d94813] font-semibold' : 'text-[#141416]'}`}
          >
            Home
          </Link>
          <Link
            to="/#experiments"
            aria-current={isExperiments ? 'page' : undefined}
            className={`block py-2 hover:text-[#d94813] ${isExperiments ? 'text-[#d94813] font-semibold' : 'text-[#141416]'}`}
          >
            Experiments
          </Link>
          <Link
            to="/#methodology"
            aria-current={isMethodology ? 'page' : undefined}
            className={`block py-2 hover:text-[#d94813] ${isMethodology ? 'text-[#d94813] font-semibold' : 'text-[#141416]'}`}
          >
            Methodology
          </Link>
          <Link
            to="/dashboard"
            aria-current={isDashboard ? 'page' : undefined}
            className={`block py-2 hover:text-[#d94813] ${isDashboard ? 'text-[#d94813] font-semibold' : 'text-[#141416]'}`}
          >
            Dashboard
          </Link>
          <Link
            to="/account"
            aria-current={isAccount ? 'page' : undefined}
            className={`block py-2 hover:text-[#d94813] ${isAccount ? 'text-[#d94813] font-semibold' : 'text-[#141416]'}`}
          >
            Account {user ? `(${user.name})` : ''}
          </Link>
          <div className="pt-2 border-t border-[#cdc7b5]">
            {user ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-2 py-1.5 text-sm font-semibold text-[#d94813]"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            ) : (
              <Link to="/login" className="block py-1.5 font-semibold text-[#d94813]">
                Sign in or Register
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
};

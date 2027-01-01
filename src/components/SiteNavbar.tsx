import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FlaskConical, LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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
    <header className="sticky top-0 z-30 border-b border-[#d5cebc] bg-[#e8e2d4]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <Link
          to="/"
          className="flex items-center gap-2.5 shrink-0 rounded-lg pe-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
        >
          <div className="w-8 h-8 shrink-0 rounded-full bg-white border border-[#d6cfbe] flex items-center justify-center text-[#d94813]">
            <FlaskConical className="w-4 h-4" strokeWidth={2.25} absoluteStrokeWidth />
          </div>
          <span className="font-bold text-base tracking-tight text-[#141416]">
            ChemLab <span className="text-[#a83208]">3D</span>
          </span>
        </Link>

        <nav aria-label="Primary site navigation" className="hidden lg:flex items-center gap-7">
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

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user ? (
            <>
              <Link
                to="/account"
                className="hidden sm:inline-flex items-center gap-1.5 ps-2.5 pe-3 py-1.5 rounded-[10px] bg-white border border-transparent [box-shadow:0_0_0_1px_oklch(0_0_0/0.09),0_1px_2px_0_oklch(0_0_0/0.04)] text-xs font-semibold text-[#141416] hover:bg-[#fcfbf8] active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] [-webkit-tap-highlight-color:transparent]"
              >
                <UserIcon className="w-3.5 h-3.5 shrink-0 text-[#d94813]" strokeWidth={2} absoluteStrokeWidth />
                <span>{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="relative hidden sm:inline-flex p-2 rounded-[10px] text-neutral-700 hover:text-[#141416] hover:bg-black/[0.06] active:scale-[0.97] transition-[background-color,color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 [-webkit-tap-highlight-color:transparent]"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4 shrink-0 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-block px-3 py-2 rounded-[10px] text-sm font-medium text-neutral-800 hover:text-[#141416] hover:bg-black/[0.04] transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813]"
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
            className="px-3.5 sm:px-4 py-2 rounded-[10px] bg-[#141416] text-[#faf8f2] text-sm font-semibold hover:bg-[#242428] active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] focus-visible:ring-offset-2 focus-visible:ring-offset-[#e8e2d4] [-webkit-tap-highlight-color:transparent]"
          >
            Explore labs
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-site-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="relative lg:hidden p-2 rounded-[10px] border border-transparent bg-white [box-shadow:0_0_0_1px_oklch(0_0_0/0.09),0_1px_2px_0_oklch(0_0_0/0.04)] text-[#141416] hover:bg-[#fcfbf8] active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d94813] after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 [-webkit-tap-highlight-color:transparent]"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {mobileOpen ? (
                <motion.span
                  key="close"
                  className="flex items-center justify-center"
                  initial={{ opacity: 0, scale: 0.25, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.25, filter: 'blur(4px)' }}
                  transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                >
                  <X className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
                </motion.span>
              ) : (
                <motion.span
                  key="menu"
                  className="flex items-center justify-center"
                  initial={{ opacity: 0, scale: 0.25, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.25, filter: 'blur(4px)' }}
                  transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                >
                  <Menu className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.nav
            id="mobile-site-menu"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: 'easeOut' } }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.14, ease: 'easeOut' } }}
            className="lg:hidden border-t border-[#d5cebc] bg-[#faf8f2] px-5 py-4 space-y-2 text-sm font-medium"
          >
          <Link
            to="/"
            aria-current={isHome ? 'page' : undefined}
            className={`block py-2 hover:text-[#a83208] ${isHome ? 'text-[#a83208] font-semibold' : 'text-[#141416]'}`}
          >
            Home
          </Link>
          <Link
            to="/#experiments"
            aria-current={isExperiments ? 'page' : undefined}
            className={`block py-2 hover:text-[#a83208] ${isExperiments ? 'text-[#a83208] font-semibold' : 'text-[#141416]'}`}
          >
            Experiments
          </Link>
          <Link
            to="/#methodology"
            aria-current={isMethodology ? 'page' : undefined}
            className={`block py-2 hover:text-[#a83208] ${isMethodology ? 'text-[#a83208] font-semibold' : 'text-[#141416]'}`}
          >
            Methodology
          </Link>
          <Link
            to="/dashboard"
            aria-current={isDashboard ? 'page' : undefined}
            className={`block py-2 hover:text-[#a83208] ${isDashboard ? 'text-[#a83208] font-semibold' : 'text-[#141416]'}`}
          >
            Dashboard
          </Link>
          <Link
            to="/account"
            aria-current={isAccount ? 'page' : undefined}
            className={`block py-2 hover:text-[#a83208] ${isAccount ? 'text-[#a83208] font-semibold' : 'text-[#141416]'}`}
          >
            Account {user ? `(${user.name})` : ''}
          </Link>
          <div className="pt-2 border-t border-[#cdc7b5]">
            {user ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 py-1.5 text-sm font-semibold text-[#a83208] hover:text-[#8a2705]"
              >
                <LogOut className="w-4 h-4 shrink-0 rtl:-scale-x-100" strokeWidth={2} absoluteStrokeWidth />
                Sign out
              </button>
            ) : (
              <Link to="/login" className="block py-1.5 font-semibold text-[#a83208] hover:text-[#8a2705]">
                Sign in or register
              </Link>
            )}
          </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};

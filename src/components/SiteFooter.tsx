import React from 'react';
import { Link } from 'react-router-dom';
import { FlaskConical } from 'lucide-react';

export const SiteFooter: React.FC = () => {
  return (
    <footer className="border-t border-[#d5cebc] bg-[#e8e2d4] py-8">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 font-bold text-[14.5px] text-[#141416]">
            <FlaskConical
              className="w-4 h-4 shrink-0 text-[#d94813]"
              strokeWidth={2.25}
              absoluteStrokeWidth
            />
            <span>ChemLab 3D</span>
          </div>
          <p className="text-[13px] text-neutral-600 text-pretty">
            Interactive 3D virtual chemistry laboratory for quantitative, qualitative, and
            separation science.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-medium text-neutral-700"
        >
          <Link to="/" className="hover:text-[#a83208] transition-colors">
            Home
          </Link>
          <Link to="/#experiments" className="hover:text-[#a83208] transition-colors">
            Experiments
          </Link>
          <Link to="/#methodology" className="hover:text-[#a83208] transition-colors">
            Capabilities
          </Link>
          <Link to="/dashboard" className="hover:text-[#a83208] transition-colors">
            Dashboard
          </Link>
          <Link to="/account" className="hover:text-[#a83208] transition-colors">
            Account
          </Link>
        </nav>
      </div>
    </footer>
  );
};

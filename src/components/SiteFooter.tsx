import React from 'react';
import { Link } from 'react-router-dom';
import { FlaskConical } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const SiteFooter: React.FC = () => {
  const { storageMode } = useAuth();

  return (
    <footer className="border-t border-[#cdc7b5] bg-[#eae5d8] py-8">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 font-bold text-sm text-[#141416]">
            <FlaskConical className="w-4 h-4 shrink-0 text-[#d94813]" strokeWidth={2.5} absoluteStrokeWidth />
            <span>ChemLab 3D</span>
          </div>
          <p className="text-xs text-neutral-700 text-pretty">
            Interactive 3D Virtual Chemistry Laboratory &middot; Quantitative, Qualitative &amp;
            Separation Science ({storageMode === 'mongodb' ? 'MongoDB Connected' : 'In-Memory Dev Store'})
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-neutral-800">
          <Link to="/" className="hover:text-[#d94813] transition-colors">
            Home
          </Link>
          <Link to="/#experiments" className="hover:text-[#d94813] transition-colors">
            Experiments
          </Link>
          <Link to="/dashboard" className="hover:text-[#d94813] transition-colors">
            Dashboard
          </Link>
          <Link to="/account" className="hover:text-[#d94813] transition-colors">
            Account
          </Link>
        </nav>
      </div>
    </footer>
  );
};

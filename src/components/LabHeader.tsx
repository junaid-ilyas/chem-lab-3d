import React from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookmarkCheck,
  BookmarkPlus,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  Layers,
  Sparkles,
  User as UserIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LabMode } from '../types/lab';
import { UNKNOWN_SAMPLES, UnknownSampleId } from '../services/unknownSamples';

interface LabHeaderProps {
  showTitrationControls: boolean;
  labMode: LabMode;
  activeUnknownId: UnknownSampleId;
  isApparatusBuilder: boolean;
  rigProgressLabel?: string;
  isMuted: boolean;
  integrityScore?: number;
  userName: string | null;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  onSaveRun: () => void;
  onToggleLabMode: (mode: LabMode) => void;
  onOpenUnknownModal: () => void;
  onToggleApparatusBuilder: () => void;
  onToggleMute: () => void;
  onOpenNotebook: () => void;
  onOpenDossier: () => void;
}

export const LabHeader: React.FC<LabHeaderProps> = ({
  showTitrationControls,
  labMode,
  activeUnknownId,
  isApparatusBuilder,
  rigProgressLabel,
  isMuted,
  integrityScore,
  userName,
  saveState,
  onSaveRun,
  onToggleLabMode,
  onOpenUnknownModal,
  onToggleApparatusBuilder,
  onToggleMute,
  onOpenNotebook,
  onOpenDossier,
}) => {
  return (
    <header className="h-12 border-b border-[#cdc7b5] px-3 flex items-center justify-between bg-[#eae5d8] shrink-0 overflow-x-auto gap-2">
      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/"
          title="Back to ChemLab Overview"
          className="font-mono font-bold tracking-tight text-xs text-neutral-900 hover:underline whitespace-nowrap"
        >
          ChemLab <span className="text-[#d94813]">3D</span>
        </Link>

        <Link
          to="/dashboard"
          className="ps-1.5 pe-2 py-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] font-mono text-[11px] text-neutral-800 flex items-center gap-1 whitespace-nowrap transition-colors"
          title="Open student dashboard"
        >
          <LayoutDashboard className="w-3 h-3 shrink-0" strokeWidth={1.5} absoluteStrokeWidth />
          <span className="hidden lg:inline">Dashboard</span>
        </Link>

        <Link
          to={userName ? '/account' : '/login'}
          className="ps-1.5 pe-2 py-1 rounded border border-[#cdc7b5] bg-[#f5f2e9] hover:bg-[#ded8c7] font-mono text-[11px] text-neutral-800 flex items-center gap-1 whitespace-nowrap transition-colors"
          title={userName ? `Account (${userName})` : 'Sign in to save lab runs'}
        >
          <UserIcon className="w-3 h-3 shrink-0 text-[#d94813]" strokeWidth={1.5} absoluteStrokeWidth />
          <span className="hidden sm:inline">{userName ?? 'Sign in'}</span>
        </Link>

        {showTitrationControls && (
          <>
            <div className="flex items-center gap-0.5 text-xs font-mono bg-[#ded8c7] p-0.5 rounded-lg border border-[#cdc7b5]">
              <button
                type="button"
                onClick={() => onToggleLabMode('guided')}
                className={`px-2 py-1 rounded transition-colors font-semibold text-[11px] ${
                  labMode === 'guided'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'text-neutral-700 hover:text-neutral-950 hover:bg-[#d5cebd]'
                }`}
              >
                Guided
              </button>
              <button
                type="button"
                onClick={() => {
                  if (labMode !== 'unknown_challenge') {
                    onToggleLabMode('unknown_challenge');
                  }
                  onOpenUnknownModal();
                }}
                className={`ps-1.5 pe-2 py-1 rounded transition-colors font-bold text-[11px] flex items-center gap-1 ${
                  labMode === 'unknown_challenge'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 hover:text-amber-950 hover:bg-[#d5cebd]'
                }`}
              >
                <FlaskConical
                  className={`w-3 h-3 shrink-0 ${
                    labMode === 'unknown_challenge' ? 'text-amber-200' : 'text-amber-800'
                  }`}
                  strokeWidth={2}
                  absoluteStrokeWidth
                />
                <span>Unknown</span>
                {labMode === 'unknown_challenge' && (
                  <span className="text-[9px] bg-amber-950/70 text-amber-200 px-1 py-0.5 rounded font-mono uppercase">
                    {UNKNOWN_SAMPLES[activeUnknownId].name}
                  </span>
                )}
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onToggleApparatusBuilder}
          aria-label="Toggle apparatus builder catalog"
          aria-expanded={isApparatusBuilder}
          aria-controls="apparatus-catalog-drawer"
          className={`ps-1.5 pe-2 py-1 rounded-lg text-[11px] font-mono font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap ${
            isApparatusBuilder
              ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
              : 'bg-[#ded8c7] text-neutral-800 border-[#cdc7b5] hover:bg-[#d5cebd]'
          }`}
          title="Open apparatus catalog to inspect and assemble glassware"
        >
          <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
          <span>Apparatus</span>
          {rigProgressLabel && (
            <span className="text-[10px] px-1 rounded bg-[#d94813] text-white font-mono">
              {rigProgressLabel}
            </span>
          )}
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isApparatusBuilder ? 'bg-emerald-400' : 'bg-neutral-500'
            }`}
          />
        </button>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleMute}
          className="w-9 h-9 flex items-center justify-center rounded-md text-neutral-600 hover:text-neutral-900 hover:bg-[#ded8c7] transition-colors"
          title={isMuted ? 'Unmute audio' : 'Mute audio'}
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
          ) : (
            <Volume2 className="w-4 h-4" strokeWidth={2} absoluteStrokeWidth />
          )}
        </button>

        {typeof integrityScore === 'number' && (
          <div className="text-[11px] font-mono whitespace-nowrap">
            <span className="text-neutral-600 mr-1 uppercase">INT</span>
            <span className="font-bold text-neutral-900">{integrityScore}/100</span>
          </div>
        )}

        <button
          type="button"
          onClick={onSaveRun}
          disabled={saveState === 'saving'}
          title={
            userName
              ? 'Save active experiment snapshot to dashboard'
              : 'Sign in to save your active experiment snapshot'
          }
          className={`ps-2 pe-2.5 py-1.5 rounded text-[11px] font-mono font-bold uppercase tracking-wide border transition-colors flex items-center gap-1 whitespace-nowrap ${
            saveState === 'saved'
              ? 'bg-emerald-700 text-white border-emerald-700'
              : saveState === 'error'
                ? 'bg-red-700 text-white border-red-700'
                : 'bg-[#f5f2e9] text-[#141416] border-[#141416] hover:bg-[#ded8c7]'
          }`}
        >
          {saveState === 'saved' ? (
            <BookmarkCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
          ) : (
            <BookmarkPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
          )}
          <span>
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'saved'
                ? 'Saved'
                : saveState === 'error'
                  ? 'Save failed'
                  : 'Save run'}
          </span>
        </button>

        {showTitrationControls && (
          <>
            {labMode === 'unknown_challenge' && (
              <button
                type="button"
                onClick={onOpenUnknownModal}
                className="ps-2 pe-2.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-mono font-bold uppercase tracking-wide rounded transition-colors shadow-sm flex items-center gap-1 whitespace-nowrap"
              >
                <Award className="w-3.5 h-3.5 shrink-0 text-amber-200" strokeWidth={2} absoluteStrokeWidth />
                <span>Submit molarity</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenNotebook}
              className="ps-2 pe-2.5 py-1.5 bg-[#141416] hover:bg-neutral-800 text-white text-[11px] font-mono font-bold uppercase tracking-wide rounded transition-colors shadow-sm flex items-center gap-1.5 border border-neutral-700 whitespace-nowrap"
              title="Open laboratory notebook, inspect data points, and export CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-emerald-400" strokeWidth={2} absoluteStrokeWidth />
              <span className="hidden sm:inline">NOTEBOOK &amp; CSV</span>
              <span className="sm:hidden">NOTEBOOK</span>
            </button>

            <button
              type="button"
              onClick={onOpenDossier}
              className="ps-2 pe-2.5 py-1.5 bg-[#d94813] hover:bg-[#b8380b] text-white text-[11px] font-mono font-bold uppercase tracking-wide rounded transition-colors shadow-sm flex items-center gap-1 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              <span>EVALUATION DOSSIER</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
};

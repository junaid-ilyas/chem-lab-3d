import React, { useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  Check,
  FlaskConical,
  Flame,
  Activity,
  Layers,
  HelpCircle,
  Award,
  Calculator,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { AcidType, ExperimentType, FlowMode, IndicatorType, LabMode, TitrationState } from './types/lab';
import { calculateTitrationPh, getIndicatorColor } from './services/chemistryKinetics';
import { UNKNOWN_SAMPLES, UnknownSampleId, UnknownEvaluationResult } from './services/unknownSamples';
import { generateTitrationCsv, downloadTitrationCsv } from './services/dataExport';
import { audioEngine } from './services/audioEngine';
import { ThreeLabCanvas, BuretteAnchor } from './components/ThreeLabCanvas';
import { MeniscusZoomBox } from './components/MeniscusZoomBox';
import { TitrationChart } from './components/TitrationChart';
import { EvaluationDossierModal } from './components/EvaluationDossierModal';
import { UnknownSampleModal } from './components/UnknownSampleModal';
import { LabNotebookModal } from './components/LabNotebookModal';
import { ApparatusCatalog } from './components/ApparatusCatalog';
import { IndicatorSelector } from './components/IndicatorSelector';

export default function App() {
  // Navigation & Mode
  const [activeExperiment, setActiveExperiment] = useState<ExperimentType>('titration');
  const [isApparatusBuilder, setIsApparatusBuilder] = useState<boolean>(false);
  const [labMode, setLabMode] = useState<LabMode>('guided');
  const [activeUnknownId, setActiveUnknownId] = useState<UnknownSampleId>('sample_a');
  const [isUnknownModalOpen, setIsUnknownModalOpen] = useState<boolean>(false);
  const [unknownEvaluation, setUnknownEvaluation] = useState<UnknownEvaluationResult | null>(null);
  const [isDossierOpen, setIsDossierOpen] = useState<boolean>(false);
  const [isNotebookOpen, setIsNotebookOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [integrityScore, setIntegrityScore] = useState<number>(100);
  const [buretteAnchor, setBuretteAnchor] = useState<BuretteAnchor | null>(null);
  const hasTriggeredChime = useRef(false);

  // Titration Simulation State
  const [titrationState, setTitrationState] = useState<TitrationState>({
    acidType: 'hydrochloric_acid',
    acidVolume: 25.0,
    acidConcentration: 0.1,
    baseConcentration: 0.1,
    buretteInitialVolume: 50.0,
    dispensedVolume: 0.0,
    flowMode: 'CLOSED',
    isStirring: true,
    stirrerSpeed: 350,
    indicator: 'phenolphthalein',
    hasIndicator: true,
    stopcockAngle: 0,
    dropsInFlight: [],
    hasHangingHalfDrop: false,
    usedHalfDropTechnique: false,
    viewingAngle: 0.0,
    isEyeLevelAligned: true,
    labMode: 'guided',
    activeUnknownId: 'sample_a',
  });

  // Calculate live pH and color
  const currentPh = calculateTitrationPh(
    titrationState.dispensedVolume,
    titrationState.acidVolume,
    titrationState.acidConcentration,
    titrationState.baseConcentration,
    titrationState.acidType
  );
  const colorProfile = getIndicatorColor(titrationState.indicator, currentPh);

  // Dynamic theoretical equivalence volume (e.g. 25.0 mL for standard 0.100M, 21.0 mL for Sample A, 29.0 mL for Sample B, 23.0 mL for Sample C)
  const currentEquivalenceVolume = Number(
    ((titrationState.acidVolume * titrationState.acidConcentration) / titrationState.baseConcentration).toFixed(2)
  );

  // Endpoint detection & Celebration
  useEffect(() => {
    // Equivalence region: within ±0.25 mL of theoretical equivalence
    if (
      titrationState.dispensedVolume >= currentEquivalenceVolume - 0.25 &&
      titrationState.dispensedVolume <= currentEquivalenceVolume + 0.25 &&
      !hasTriggeredChime.current
    ) {
      hasTriggeredChime.current = true;
      audioEngine.playSuccessChime();
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#ea580c', '#ec4899', '#ffffff'],
      });
      setCurrentStep(4);
    }
  }, [titrationState.dispensedVolume, currentEquivalenceVolume]);

  // Data history series for real-time potentiometric derivative plotting and CSV export
  const [titrationHistory, setTitrationHistory] = useState<Array<{ volumeMl: number; ph: number }>>([
    { volumeMl: 0.0, ph: currentPh },
  ]);

  useEffect(() => {
    setTitrationHistory((prev) => {
      const v = titrationState.dispensedVolume;
      if (prev.length > 0 && Math.abs(prev[prev.length - 1].volumeMl - v) < 0.04) {
        return prev;
      }
      return [...prev, { volumeMl: v, ph: currentPh }];
    });
  }, [titrationState.dispensedVolume, currentPh]);

  // Export Complete Analytical Run to CSV
  const handleExportCsv = useCallback(() => {
    audioEngine.playSuccessChime();
    const isUnknown = labMode === 'unknown_challenge';
    const sampleName = isUnknown
      ? UNKNOWN_SAMPLES[activeUnknownId].displayName
      : titrationState.acidType === 'acetic_acid'
      ? 'Acetic Acid (CH3COOH)'
      : 'Hydrochloric Acid (HCl)';
    const trueMolarity = isUnknown
      ? UNKNOWN_SAMPLES[activeUnknownId].trueConcentrationM
      : titrationState.acidConcentration;

    let exportPoints = [...titrationHistory];
    if (exportPoints.length < 5) {
      const maxV = Math.max(1.0, titrationState.dispensedVolume);
      const steps = Math.max(25, Math.floor(maxV * 8));
      exportPoints = [];
      for (let i = 0; i <= steps; i++) {
        const v = (i / steps) * maxV;
        const ph = calculateTitrationPh(v, currentEquivalenceVolume, 0.100, 0.100, titrationState.acidType);
        exportPoints.push({ volumeMl: v, ph });
      }
    }

    const csv = generateTitrationCsv(
      {
        experimentTitle: isUnknown
          ? 'Unknown Acid Quantitative Practical Examination'
          : 'Acid-Base Neutralization Titration',
        sampleName,
        acidType: titrationState.acidType,
        analyteVolumeMl: titrationState.acidVolume,
        analyteConcentrationM:
          isUnknown && !titrationState.isUnknownSubmitted ? 'UNKNOWN (INSPECTION LOCKED)' : trueMolarity,
        titrantConcentrationM: titrationState.baseConcentration,
        indicator: titrationState.indicator,
        finalDispensedVolumeMl: titrationState.dispensedVolume,
        equivalenceVolumeMl: currentEquivalenceVolume,
        isUnknownMode: isUnknown,
        date: new Date().toLocaleString(),
      },
      exportPoints
    );

    downloadTitrationCsv(
      `chemlab_${isUnknown ? activeUnknownId : titrationState.acidType}_titration_data.csv`,
      csv
    );
  }, [
    labMode,
    activeUnknownId,
    titrationState,
    currentEquivalenceVolume,
    titrationHistory,
  ]);

  // Continuous flow ticker when DROPWISE or STREAM is active
  useEffect(() => {
    if (titrationState.flowMode === 'CLOSED') return;

    const intervalMs = titrationState.flowMode === 'STREAM' ? 80 : 350;
    const increment = titrationState.flowMode === 'STREAM' ? 0.15 : 0.05;

    const timer = setInterval(() => {
      setTitrationState((prev) => {
        if (prev.flowMode === 'CLOSED' || prev.dispensedVolume >= 50.0) {
          return { ...prev, flowMode: 'CLOSED' };
        }
        const nextDispensed = Math.min(50.0, Number((prev.dispensedVolume + increment).toFixed(2)));
        audioEngine.playDropPlink();
        return {
          ...prev,
          dispensedVolume: nextDispensed,
        };
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [titrationState.flowMode]);

  // Precision volume adder handlers
  const handleAddVolume = useCallback((amount: number) => {
    setTitrationState((prev) => {
      if (prev.dispensedVolume >= 50.0) return prev;
      const nextDispensed = Math.min(50.0, Number((prev.dispensedVolume + amount).toFixed(2)));
      audioEngine.playDropPlink();
      return {
        ...prev,
        dispensedVolume: nextDispensed,
      };
    });
  }, []);

  // Flow mode toggle
  const handleSetFlowMode = (mode: FlowMode) => {
    audioEngine.playStopcockClick();
    setTitrationState((prev) => ({
      ...prev,
      flowMode: mode,
      stopcockAngle: mode === 'CLOSED' ? 0 : mode === 'DROPWISE' ? 36 : 90,
      hasHangingHalfDrop: false,
    }));
    if (mode !== 'CLOSED' && currentStep === 1) {
      setCurrentStep(2);
    }
  };

  // Hang a Half-Drop (0.025 mL) on the capillary tip
  const handleHangHalfDrop = () => {
    if (titrationState.hasHangingHalfDrop || titrationState.dispensedVolume >= 50.0) return;
    audioEngine.playStopcockClick();
    setTitrationState((prev) => {
      const nextDispensed = Math.min(50.0, Number((prev.dispensedVolume + 0.025).toFixed(3)));
      return {
        ...prev,
        flowMode: 'CLOSED',
        dispensedVolume: nextDispensed,
        hasHangingHalfDrop: true,
      };
    });
    if (currentStep === 1) {
      setCurrentStep(2);
    }
  };

  // Touch-Off / Wash Down hanging half-drop into the flask solution
  const handleTouchOffHalfDrop = () => {
    if (!titrationState.hasHangingHalfDrop) return;
    audioEngine.playDropPlink();
    setTitrationState((prev) => ({
      ...prev,
      hasHangingHalfDrop: false,
      usedHalfDropTechnique: true,
    }));
  };

  // Switch Analyte Acid System (HCl Strong Acid vs CH3COOH Weak Acid)
  const handleSelectAcid = (type: AcidType) => {
    if (titrationState.acidType === type) return;
    audioEngine.playGlassClink();
    hasTriggeredChime.current = false;
    setTitrationState((prev) => ({
      ...prev,
      acidType: type,
      dispensedVolume: 0.0,
      flowMode: 'CLOSED',
      stopcockAngle: 0,
      hasHangingHalfDrop: false,
      usedHalfDropTechnique: false,
    }));
    setCurrentStep(1);
    setIntegrityScore(100);
  };

  // Switch Chemical Indicator
  const handleSetIndicator = (indicator: IndicatorType) => {
    audioEngine.playGlassClink();
    setTitrationState((prev) => ({
      ...prev,
      indicator,
    }));
  };

  // Switch between Guided Practice and Unknown Challenge Mode
  const handleToggleLabMode = (mode: LabMode) => {
    audioEngine.playGlassClink();
    hasTriggeredChime.current = false;
    setLabMode(mode);

    if (mode === 'unknown_challenge') {
      const sample = UNKNOWN_SAMPLES[activeUnknownId];
      setTitrationState((prev) => ({
        ...prev,
        labMode: 'unknown_challenge',
        activeUnknownId,
        acidType: sample.acidType,
        acidVolume: sample.sampleVolumeMl,
        acidConcentration: sample.trueConcentrationM,
        dispensedVolume: 0.0,
        flowMode: 'CLOSED',
        stopcockAngle: 0,
        hasHangingHalfDrop: false,
        usedHalfDropTechnique: false,
        isUnknownSubmitted: false,
      }));
    } else {
      setTitrationState((prev) => ({
        ...prev,
        labMode: 'guided',
        acidType: 'hydrochloric_acid',
        acidVolume: 25.0,
        acidConcentration: 0.1,
        dispensedVolume: 0.0,
        flowMode: 'CLOSED',
        stopcockAngle: 0,
        hasHangingHalfDrop: false,
        usedHalfDropTechnique: false,
      }));
    }
    setCurrentStep(1);
    setIntegrityScore(100);
  };

  // Load and apply selected Unknown Sample (Sample A, B, C)
  const handleApplyUnknownSample = (sampleId: UnknownSampleId) => {
    audioEngine.playGlassClink();
    hasTriggeredChime.current = false;
    setActiveUnknownId(sampleId);
    setLabMode('unknown_challenge');

    const sample = UNKNOWN_SAMPLES[sampleId];
    setTitrationState((prev) => ({
      ...prev,
      labMode: 'unknown_challenge',
      activeUnknownId: sampleId,
      acidType: sample.acidType,
      acidVolume: sample.sampleVolumeMl,
      acidConcentration: sample.trueConcentrationM,
      dispensedVolume: 0.0,
      flowMode: 'CLOSED',
      stopcockAngle: 0,
      hasHangingHalfDrop: false,
      usedHalfDropTechnique: false,
      isUnknownSubmitted: false,
    }));
    setCurrentStep(1);
    setIntegrityScore(100);
  };

  // Reset / Refill experiment
  const handleReset = () => {
    audioEngine.playGlassClink();
    hasTriggeredChime.current = false;
    setTitrationState((prev) => ({
      ...prev,
      dispensedVolume: 0.0,
      flowMode: 'CLOSED',
      stopcockAngle: 0,
      hasHangingHalfDrop: false,
      usedHalfDropTechnique: false,
    }));
    setCurrentStep(1);
    setIntegrityScore(100);
  };

  // Toggle Stirrer
  const handleToggleStirrer = () => {
    audioEngine.playStopcockClick();
    setTitrationState((prev) => ({
      ...prev,
      isStirring: !prev.isStirring,
    }));
  };

  // Toggle Mute
  const handleToggleMute = () => {
    const muted = audioEngine.toggleMute();
    setIsMuted(muted);
  };

  // Memoized Burette 2D Anchor Updater with value stability check
  const handleBuretteAnchorUpdate = useCallback((anchor: BuretteAnchor) => {
    setBuretteAnchor((prev) => {
      if (
        prev &&
        Math.abs(prev.x - anchor.x) < 0.5 &&
        Math.abs(prev.y - anchor.y) < 0.5 &&
        Math.abs(prev.width - anchor.width) < 0.5 &&
        prev.visible === anchor.visible
      ) {
        return prev;
      }
      return anchor;
    });
  }, []);

  // Memoized Eye-Level Viewing Angle Handler
  const handleEyeLevelChange = useCallback((angle: number, isAligned: boolean) => {
    setTitrationState((prev) => {
      if (prev.viewingAngle === angle && prev.isEyeLevelAligned === isAligned) {
        return prev;
      }
      return {
        ...prev,
        viewingAngle: angle,
        isEyeLevelAligned: isAligned,
      };
    });
  }, []);

  return (
    <div className="flex flex-col h-screen w-screen bg-[#eae5d8] text-neutral-900 select-none overflow-hidden font-sans">
      {/* 1. TOP BAR */}
      <header className="h-12 border-b border-[#cdc7b5] px-4 flex items-center justify-between bg-[#eae5d8] shrink-0">
        {/* Brand / Logo */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold tracking-tight text-sm text-neutral-900">
              CHEMLAB // 03
            </span>
          </div>
          <div className="h-4 w-[1px] bg-[#cdc7b5]" />
          {/* Mode Switcher: Guided Practice vs Unknown Challenge + Apparatus Builder */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 text-xs font-mono bg-[#ded8c7] p-0.5 rounded-lg border border-[#cdc7b5]">
              <button
                onClick={() => handleToggleLabMode('guided')}
                className={`px-2.5 py-1 rounded transition-colors font-semibold text-[11px] ${
                  labMode === 'guided'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'text-neutral-700 hover:text-neutral-950 hover:bg-[#d5cebd]'
                }`}
              >
                [Guided Practice]
              </button>
              <button
                onClick={() => {
                  if (labMode !== 'unknown_challenge') {
                    handleToggleLabMode('unknown_challenge');
                  }
                  setIsUnknownModalOpen(true);
                }}
                className={`px-2.5 py-1 rounded transition-colors font-bold text-[11px] flex items-center gap-1.5 ${
                  labMode === 'unknown_challenge'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 hover:text-amber-950 hover:bg-[#d5cebd]'
                }`}
              >
                <FlaskConical className="w-3 h-3 text-amber-200" />
                <span>Unknown Challenge</span>
                {labMode === 'unknown_challenge' && (
                  <span className="text-[9px] bg-amber-950/70 text-amber-200 px-1 py-0.2 rounded font-mono uppercase">
                    {UNKNOWN_SAMPLES[activeUnknownId].name}
                  </span>
                )}
              </button>
            </div>

            <div className="h-4 w-[1px] bg-[#cdc7b5]" />

            {/* Apparatus Builder Drawer Toggle */}
            <button
              onClick={() => setIsApparatusBuilder(!isApparatusBuilder)}
              aria-label="Toggle apparatus builder catalog"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold flex items-center gap-1.5 border transition-all ${
                isApparatusBuilder
                  ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                  : 'bg-[#ded8c7] text-neutral-800 border-[#cdc7b5] hover:bg-[#d5cebd]'
              }`}
              title="Open Apparatus Equipment Catalog to inspect and assemble laboratory glassware"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Apparatus Builder</span>
              <span className={`w-1.5 h-1.5 rounded-full ${isApparatusBuilder ? 'bg-emerald-400' : 'bg-neutral-500'}`} />
            </button>
          </div>
        </div>

        {/* Right Action & Integrity */}
        <div className="flex items-center gap-4">
          <button
            onClick={handleToggleMute}
            className="p-1 text-neutral-600 hover:text-neutral-900 transition-colors"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <div className="text-xs font-mono">
            <span className="text-neutral-500 mr-1.5 uppercase tracking-wide">INTEGRITY</span>
            <span className="font-bold text-neutral-900">{integrityScore}/100</span>
          </div>

          {labMode === 'unknown_challenge' && (
            <button
              onClick={() => setIsUnknownModalOpen(true)}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-mono font-bold uppercase tracking-wider rounded transition-colors shadow-sm flex items-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-amber-200" />
              <span>Submit Molarity</span>
            </button>
          )}

          {/* Lab Notebook & CSV Export Modal Trigger */}
          <button
            onClick={() => setIsNotebookOpen(true)}
            className="px-3 py-1.5 bg-[#141416] hover:bg-neutral-800 text-white text-xs font-mono font-bold uppercase tracking-wider rounded transition-colors shadow-sm flex items-center gap-1.5 border border-neutral-700"
            title="Open Laboratory Notebook, Inspect Data Points & Export CSV"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">LAB NOTEBOOK & CSV</span>
            <span className="sm:hidden">NOTEBOOK</span>
          </button>

          <button
            onClick={() => setIsDossierOpen(true)}
            className="px-3.5 py-1.5 bg-[#d94813] hover:bg-[#b8380b] text-white text-xs font-mono font-bold uppercase tracking-wider rounded transition-colors shadow-sm flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>EVALUATION DOSSIER</span>
          </button>
        </div>
      </header>

      {/* 2. EXPERIMENT TABS ROW */}
      <nav className="h-10 border-b border-[#cdc7b5] px-4 flex items-center bg-[#eae5d8] shrink-0 text-xs font-mono">
        <button
          onClick={() => setActiveExperiment('titration')}
          className={`h-full px-5 flex items-center border-r border-[#cdc7b5] transition-colors ${
            activeExperiment === 'titration'
              ? 'bg-[#141416] text-white font-bold'
              : 'hover:bg-[#ded8c7] text-neutral-700'
          }`}
        >
          01 Titration
        </button>
        <button
          onClick={() => {
            setActiveExperiment('salt');
            audioEngine.playStopcockClick();
          }}
          className={`h-full px-5 flex items-center border-r border-[#cdc7b5] transition-colors ${
            activeExperiment === 'salt'
              ? 'bg-[#141416] text-white font-bold'
              : 'hover:bg-[#ded8c7] text-neutral-700'
          }`}
        >
          02 Salt Analysis
        </button>
        <button
          onClick={() => {
            setActiveExperiment('crystallization');
            audioEngine.playStopcockClick();
          }}
          className={`h-full px-5 flex items-center border-r border-[#cdc7b5] transition-colors ${
            activeExperiment === 'crystallization'
              ? 'bg-[#141416] text-white font-bold'
              : 'hover:bg-[#ded8c7] text-neutral-700'
          }`}
        >
          03 Crystallization
        </button>
        <button
          onClick={() => {
            setActiveExperiment('distillation');
            audioEngine.playStopcockClick();
          }}
          className={`h-full px-5 flex items-center border-r border-[#cdc7b5] transition-colors ${
            activeExperiment === 'distillation'
              ? 'bg-[#141416] text-white font-bold'
              : 'hover:bg-[#ded8c7] text-neutral-700'
          }`}
        >
          04 Distillation
        </button>
      </nav>

      {/* 3. MAIN WORKSPACE AREA */}
      <main className="flex-1 flex overflow-hidden relative">
        {/* Optional Left Drawer: Apparatus Builder Catalog */}
        <ApparatusCatalog isOpen={isApparatusBuilder} />

        {/* Center: 3D Viewport with Meniscus Zoom Inset */}
        <div className="flex-1 h-full relative bg-[#a8a08c] overflow-hidden">
          {/* Three.js 3D Viewport */}
          <ThreeLabCanvas
            titrationState={titrationState}
            onBuretteAnchorUpdate={handleBuretteAnchorUpdate}
            onFlowModeChange={handleSetFlowMode}
          />

          {/* Meniscus Zoom Inset Box (Left Position, Expandable/Shrinkable with Parallax Simulator) */}
          <MeniscusZoomBox
            currentVolume={50.0 - titrationState.dispensedVolume}
            dispensedVolume={titrationState.dispensedVolume}
            anchor={buretteAnchor}
            onEyeLevelChange={handleEyeLevelChange}
          />

          {/* Real-time Titration Curve Graph Overlay (Top-Right HUD) */}
          <div className="absolute top-4 right-4 sm:top-5 sm:right-6 md:right-8 w-72 sm:w-80 z-20 pointer-events-none">
            <TitrationChart
              currentDispensedVolume={titrationState.dispensedVolume}
              currentPh={currentPh}
              equivalenceVolume={currentEquivalenceVolume}
              acidType={titrationState.acidType}
              indicatorType={titrationState.indicator}
              collapsible={true}
              isUnknownMode={labMode === 'unknown_challenge'}
              unknownSampleName={UNKNOWN_SAMPLES[activeUnknownId].name}
            />
          </div>

          {/* Interactive Hint Indicator */}
          <div className="absolute bottom-3 left-4 text-[10px] font-mono text-neutral-500 bg-[#eae5d8]/85 px-2 py-1 rounded border border-[#cdc7b5] pointer-events-none">
            3D Viewport: Orbit with mouse drag · Pinch / Scroll to zoom
          </div>
        </div>

        {/* Right Sidebar: Protocol & State Verification Ledger */}
        <aside className="w-80 bg-[#eae5d8] border-l border-[#cdc7b5] h-full flex flex-col p-4 shrink-0 overflow-y-auto select-none space-y-4">
          {/* Header & Step Segments */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
              LABORATORY PROTOCOL · STEP 0{currentStep}/04
            </div>

            {/* 4 Segment Progress Bars */}
            <div className="grid grid-cols-4 gap-1.5 my-2">
              {[1, 2, 3, 4].map((stepIdx) => (
                <div
                  key={stepIdx}
                  className={`h-2.5 rounded-sm technical-border ${
                    stepIdx <= currentStep ? 'bg-[#141416]' : 'bg-[#ded8c7]'
                  }`}
                />
              ))}
            </div>

            <h2 className="text-sm font-bold tracking-tight text-neutral-900 font-mono mt-1 uppercase">
              {currentStep === 1 && 'TITRATE UNTIL ENDPOINT'}
              {currentStep === 2 && 'APPROACHING EQUIVALENCE'}
              {currentStep === 3 && 'DROPWISE ENDPOINT LEVELING'}
              {currentStep === 4 && 'ENDPOINT REACHED & AUDIT'}
            </h2>
            <p className="text-[11px] font-mono text-neutral-600 uppercase">
              {currentStep < 4
                ? 'DISPENSE NaOH INTO ACID SOLUTION'
                : 'RECORD BURETTE VOLUME & GENERATE DOSSIER'}
            </p>
          </div>

          {/* Analyte Acid System Selector or Unknown Sample Challenge Card */}
          {labMode === 'unknown_challenge' ? (
            <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2.5 border-2 border-amber-600/40">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-amber-900 border-b border-[#ded8c7] pb-1 font-bold">
                <span className="flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 text-amber-700" />
                  <span>UNKNOWN ALIQUOT IN FLASK</span>
                </span>
                <span className="bg-amber-300 text-amber-950 px-1.5 py-0.2 rounded font-mono font-extrabold text-[9px]">
                  CHALLENGE
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-[#ede7d8] border border-[#ded8c7] flex items-center justify-between">
                <div>
                  <div className="font-mono font-bold text-xs text-neutral-950">
                    {UNKNOWN_SAMPLES[activeUnknownId].displayName}
                  </div>
                  <div className="text-[10px] font-mono text-neutral-600">
                    {UNKNOWN_SAMPLES[activeUnknownId].acidFormula} · 25.00 mL Aliquot
                  </div>
                </div>
                <button
                  onClick={() => setIsUnknownModalOpen(true)}
                  className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-white font-mono text-[10px] font-bold rounded transition-colors"
                >
                  Change
                </button>
              </div>

              <button
                onClick={() => setIsUnknownModalOpen(true)}
                className="w-full py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Calculate & Submit Molarity</span>
              </button>
            </div>
          ) : (
            <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
                <span>ANALYTE ACID SYSTEM</span>
                <span className={titrationState.acidType === 'acetic_acid' ? 'text-purple-700 font-bold' : 'text-neutral-800 font-bold'}>
                  {titrationState.acidType === 'acetic_acid' ? 'WEAK ACID' : 'STRONG ACID'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  onClick={() => handleSelectAcid('hydrochloric_acid')}
                  className={`px-2.5 py-2 text-left rounded text-xs font-mono font-bold border transition-colors flex flex-col gap-0.5 ${
                    titrationState.acidType === 'hydrochloric_acid'
                      ? 'bg-[#141416] text-white border-[#141416] shadow-sm'
                      : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>0.100 M HCl</span>
                    {titrationState.acidType === 'hydrochloric_acid' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    )}
                  </div>
                  <span className={`text-[10px] font-normal ${titrationState.acidType === 'hydrochloric_acid' ? 'text-neutral-300' : 'text-neutral-600'}`}>
                    Eq: pH 7.00
                  </span>
                </button>

                <button
                  onClick={() => handleSelectAcid('acetic_acid')}
                  className={`px-2.5 py-2 text-left rounded text-xs font-mono font-bold border transition-colors flex flex-col gap-0.5 ${
                    titrationState.acidType === 'acetic_acid'
                      ? 'bg-[#141416] text-white border-[#141416] shadow-sm'
                      : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>0.100 M CH₃COOH</span>
                    {titrationState.acidType === 'acetic_acid' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                    )}
                  </div>
                  <span className={`text-[10px] font-normal ${titrationState.acidType === 'acetic_acid' ? 'text-neutral-300' : 'text-neutral-600'}`}>
                    Eq: pH 8.73 (pKa 4.76)
                  </span>
                </button>
              </div>

              <div className="text-[10px] font-mono text-neutral-600 leading-tight pt-1 border-t border-[#e8e4da]">
                {titrationState.acidType === 'acetic_acid'
                  ? 'CH₃COOH (pKa = 4.76): Buffer zone exhibits half-equivalence inflection at 12.50 mL and basic endpoint at pH 8.73.'
                  : 'HCl (Strong): Complete dissociation yields neutral stoichiometric equivalence at pH 7.00.'}
              </div>
            </div>
          )}

          {/* State Verification Ledger */}
          <div className="bg-[#f5f2e9] technical-border rounded-md p-3 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 border-b border-[#ded8c7] pb-1 font-bold">
              STATE VERIFICATION LEDGER
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">Burette charged [50.0 mL]</span>
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <Check className="w-3.5 h-3.5 -ml-2" />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">
                Stopcock sealed [{titrationState.flowMode}]
              </span>
              <span
                className={`font-bold flex items-center gap-1 ${
                  titrationState.flowMode === 'CLOSED'
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <Check className="w-3.5 h-3.5 -ml-2" />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">
                Flask: 25mL {titrationState.acidType === 'acetic_acid' ? 'CH₃COOH' : 'HCl'} + Indicator
              </span>
              <span className="text-emerald-700 font-bold">
                <Check className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-700">
                Magnetic Stirrer [{titrationState.isStirring ? '350 RPM' : 'OFF'}]
              </span>
              <span
                className={`font-bold ${
                  titrationState.isStirring ? 'text-emerald-700' : 'text-neutral-400'
                }`}
              >
                {titrationState.isStirring ? '✓' : '...'}
              </span>
            </div>
          </div>

          {/* Solution Chemistry State Indicator Reagent Tray */}
          <IndicatorSelector
            currentIndicator={titrationState.indicator}
            currentPh={currentPh}
            acidType={titrationState.acidType}
            onSelectIndicator={handleSetIndicator}
          />
        </aside>
      </main>

      {/* 4. BOTTOM CONTROL STRIP */}
      <footer className="h-20 border-t border-[#cdc7b5] bg-[#eae5d8] px-4 flex items-center justify-between shrink-0 select-none">
        {/* Left Control Group */}
        <div className="flex flex-col gap-1">
          <div className="text-[11px] font-mono text-neutral-700 font-semibold tracking-wide">
            Burette 1 · 0.100 M NaOH
          </div>

          <div className="flex items-center gap-2">
            {/* Flow Mode Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleSetFlowMode('CLOSED')}
                className={`px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors ${
                  titrationState.flowMode === 'CLOSED'
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                CLOSED
              </button>
              <button
                onClick={() => handleSetFlowMode('DROPWISE')}
                className={`px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors ${
                  titrationState.flowMode === 'DROPWISE'
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                DROPWISE
              </button>
              <button
                onClick={() => handleSetFlowMode('STREAM')}
                className={`px-4 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors ${
                  titrationState.flowMode === 'STREAM'
                    ? 'bg-[#141416] text-white border-[#141416]'
                    : 'bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border-[#cdc7b5]'
                }`}
              >
                STREAM
              </button>
            </div>

            <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

            {/* Precision Addition Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleAddVolume(0.1)}
                className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors"
                title="Dispense exactly +0.10 mL (dropwise burst)"
              >
                +0.1 mL
              </button>
              <button
                onClick={() => handleAddVolume(1.0)}
                className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors"
                title="Dispense +1.00 mL"
              >
                +1.0 mL
              </button>
              <button
                onClick={() => handleAddVolume(5.0)}
                className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors"
                title="Dispense +5.00 mL"
              >
                +5.0 mL
              </button>
            </div>

            <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

            {/* Micro-Drop Fractionation (Burette Half-Drop Technique) */}
            <div className="flex items-center gap-1.5">
              {!titrationState.hasHangingHalfDrop ? (
                <button
                  onClick={handleHangHalfDrop}
                  className="px-3 py-2 text-xs font-mono font-bold rounded bg-[#ded8c7] hover:bg-[#d3ccba] text-neutral-800 border border-[#cdc7b5] transition-colors flex items-center gap-1.5"
                  title="Hang a 0.025 mL micro-droplet on the burette capillary jet tip"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                  Hang Half-Drop (0.025 mL)
                </button>
              ) : (
                <button
                  onClick={handleTouchOffHalfDrop}
                  className="px-3 py-2 text-xs font-mono font-bold rounded bg-amber-500 hover:bg-amber-400 text-neutral-950 border border-amber-600 transition-all flex items-center gap-1.5 shadow-sm animate-pulse"
                  title="Touch-off suspended droplet against flask wall or rinse down with deionized water"
                >
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  Touch-Off Half-Drop
                </button>
              )}
            </div>

            <div className="h-6 w-[1px] bg-[#cdc7b5] mx-1" />

            {/* Stirrer Toggle & Reset */}
            <button
              onClick={handleToggleStirrer}
              className={`px-3 py-2 text-xs font-mono font-semibold rounded border transition-colors ${
                titrationState.isStirring
                  ? 'bg-neutral-800 text-white border-neutral-800'
                  : 'bg-[#ded8c7] text-neutral-600 border-[#cdc7b5]'
              }`}
            >
              STIRRER {titrationState.isStirring ? '350 RPM' : 'OFF'}
            </button>

            <button
              onClick={handleReset}
              className="p-2 text-neutral-700 hover:text-neutral-900 bg-[#ded8c7] hover:bg-[#d3ccba] border border-[#cdc7b5] rounded transition-colors"
              title="Refill Burette & Reset Experiment"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right High-Contrast Digital Readout Box (Matches Mockup exact typography & colors) */}
        <div className="h-16 bg-[#141416] technical-border-dark rounded-md px-6 flex items-center justify-center gap-8 shadow-inner">
          {/* pH display */}
          <div className="flex items-baseline gap-3">
            <span className="text-neutral-400 font-mono text-sm uppercase">pH</span>
            <span className="text-white font-mono text-3xl font-bold tracking-wider tabular-nums">
              {currentPh.toFixed(2)}
            </span>
          </div>

          {/* Volume dispensed display */}
          <div className="flex items-baseline gap-1">
            <span className="text-[#ea580c] font-mono text-3xl font-bold tracking-wider tabular-nums">
              {titrationState.dispensedVolume.toFixed(2)}
            </span>
            <span className="text-[#ea580c] font-mono text-sm font-semibold">mL</span>
          </div>
        </div>
      </footer>

      {/* AI Evaluation Dossier Modal */}
      <EvaluationDossierModal
        isOpen={isDossierOpen}
        onClose={() => setIsDossierOpen(false)}
        titrationState={titrationState}
        integrityScore={integrityScore}
      />

      {/* Unknown Sample Practical Exam & Calculation Modal */}
      <UnknownSampleModal
        isOpen={isUnknownModalOpen}
        onClose={() => setIsUnknownModalOpen(false)}
        activeSampleId={activeUnknownId}
        onSelectSample={(sampleId) => setActiveUnknownId(sampleId)}
        currentDispensedVolume={titrationState.dispensedVolume}
        onApplySampleToLab={handleApplyUnknownSample}
        onSubmitResult={(res) => {
          setUnknownEvaluation(res);
          setTitrationState((prev) => ({ ...prev, isUnknownSubmitted: true }));
        }}
      />

      {/* Laboratory Notebook & Time-Series Data Export Modal */}
      <LabNotebookModal
        isOpen={isNotebookOpen}
        onClose={() => setIsNotebookOpen(false)}
        titrationState={titrationState}
        titrationHistory={titrationHistory}
        currentEquivalenceVolume={currentEquivalenceVolume}
      />
    </div>
  );
}

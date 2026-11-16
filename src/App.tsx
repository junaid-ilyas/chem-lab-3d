import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MotionConfig } from 'motion/react';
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
import { ThreeSaltCanvas } from './components/salt/ThreeSaltCanvas';
import { PrecipitateZoomBox } from './components/salt/PrecipitateZoomBox';
import { ReagentCarouselBar } from './components/salt/ReagentCarouselBar';
import { SaltSidebar } from './components/salt/SaltSidebar';
import { UnknownSaltModal } from './components/salt/UnknownSaltModal';
import { SaltAnalysisState, ReagentType, CationType } from './types/salt';
import {
  INITIAL_TEST_TUBES,
  INITIAL_SALT_LEDGER,
  FLAME_EMISSIONS,
  SALT_PRESETS,
  SaltPreset,
  simulateReagentAddition,
  buildSaltVerificationLedger,
} from './services/saltChemistry';
import {
  UNKNOWN_SALTS,
  UnknownSaltId,
  SaltEvaluationResult,
} from './services/unknownSalts';
import {
  CrystallizationSolute,
  CoolingMode,
  CrystallizationState,
} from './types/crystallization';
import {
  INITIAL_CRYSTALLIZATION_STATE,
  SOLUTE_PROFILES,
  calculateMaxSoluteCapacityG,
} from './services/crystallizationChemistry';
import { ThreeCrystallizationCanvas } from './components/crystallization/ThreeCrystallizationCanvas';
import { CrystalMorphologyZoomBox } from './components/crystallization/CrystalMorphologyZoomBox';
import { SolubilityCurveChart } from './components/crystallization/SolubilityCurveChart';
import { CrystallizationControlBar } from './components/crystallization/CrystallizationControlBar';
import { CrystallizationSidebar } from './components/crystallization/CrystallizationSidebar';
import { CrystallizationDossierModal } from './components/crystallization/CrystallizationDossierModal';
import {
  BinaryMixtureId,
  DistillationApparatusMode,
  DistillationEvaluationResult,
  DistillationState,
  ReceiverCutId,
  UnknownDistillationId,
} from './types/distillation';
import {
  BINARY_MIXTURES,
  HeaterPowerSchema,
  MixtureIdSchema,
  ApparatusModeSchema,
  ReceiverCutSchema,
  advanceDistillationPhysics,
  createInitialDistillationState,
} from './services/distillationChemistry';
import { UNKNOWN_DISTILLATIONS } from './services/unknownDistillations';
import { generateDistillationCsv } from './services/dataExport';
import { ThreeDistillationCanvas } from './components/distillation/ThreeDistillationCanvas';
import { DistillationCurveChart } from './components/distillation/DistillationCurveChart';
import { RefractometerZoomBox } from './components/distillation/RefractometerZoomBox';
import { DistillationSidebar } from './components/distillation/DistillationSidebar';
import { DistillationControlBar } from './components/distillation/DistillationControlBar';
import { UnknownDistillationModal } from './components/distillation/UnknownDistillationModal';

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
  const filtrationTimerRef = useRef<number | null>(null);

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

  // Salt Analysis Simulation State (Experiment 02)
  const [saltState, setSaltState] = useState<SaltAnalysisState>({
    activeSaltCode: 'Copper(II) Sulfate [CuSO₄]',
    activeCation: 'Cu2+',
    activeAnion: 'SO4_2-',
    activeTubeIndex: 0,
    tubes: INITIAL_TEST_TUBES,
    bunsenMode: 'oxidizing',
    airVaneAngleDeg: 65,
    isFlameTestRunning: false,
    isDropperActive: false,
    dropperReagent: null,
    reagentMode: 'dropwise',
    protocolStep: 3,
    verificationLedger: INITIAL_SALT_LEDGER,
    integrityScore: 100,
    spectroscopyWavelengthNm: 515.2,
    flameLabel: 'Emerald Green (515.2 nm)',
  });
  const [activeTubeAnchor, setActiveTubeAnchor] = useState<{ x: number; y: number; visible: boolean } | null>(null);

  // Unknown Salt Forensic Challenge State (Experiment 02)
  const [isUnknownSaltModalOpen, setIsUnknownSaltModalOpen] = useState<boolean>(false);
  const [activeUnknownSaltId, setActiveUnknownSaltId] = useState<UnknownSaltId>('mystery_x1');
  const [isUnknownSaltMode, setIsUnknownSaltMode] = useState<boolean>(false);
  const [unknownSaltEvaluation, setUnknownSaltEvaluation] = useState<SaltEvaluationResult | null>(null);

  // Crystallization Simulation State (Experiment 03)
  const [crystallizationState, setCrystallizationState] = useState<CrystallizationState>(INITIAL_CRYSTALLIZATION_STATE);
  const [isCrystallizationDossierOpen, setIsCrystallizationDossierOpen] = useState<boolean>(false);
  const [beakerAnchor, setBeakerAnchor] = useState<{ x: number; y: number; visible: boolean } | null>(null);

  // Distillation Simulation State (Experiment 04)
  const [distillationState, setDistillationState] = useState<DistillationState>(() =>
    createInitialDistillationState('acetone_water', 'fractional', 0.5, 50.0)
  );
  const [isUnknownDistillationMode, setIsUnknownDistillationMode] = useState<boolean>(false);
  const [activeUnknownDistId, setActiveUnknownDistId] = useState<UnknownDistillationId>('unknown_d1');
  const [isUnknownDistModalOpen, setIsUnknownDistModalOpen] = useState<boolean>(false);
  const [, setUnknownDistEvaluation] = useState<DistillationEvaluationResult | null>(null);
  const [distillationAnchor, setDistillationAnchor] = useState<{
    x: number;
    y: number;
    visible: boolean;
  } | null>(null);

  // Distillation Real-time VLE & Rayleigh Kinetics Loop
  useEffect(() => {
    if (activeExperiment !== 'distillation') return;
    const interval = setInterval(() => {
      setDistillationState((prev) => advanceDistillationPhysics(prev, 0.2));
    }, 200);
    return () => clearInterval(interval);
  }, [activeExperiment]);

  // Crystallization Real-time Thermal & Dissolution Kinetics Loop
  useEffect(() => {
    if (activeExperiment !== 'crystallization') return;

    const interval = setInterval(() => {
      setCrystallizationState((prev) => {
        let newTemp = prev.temperatureC;
        let newSolventMl = prev.solventVolumeMl;
        let newIsIceBath = prev.isIceBathMounted;
        let newDissolved = prev.dissolvedSoluteG;
        let newUndissolved = prev.undissolvedSoluteG;
        let newCrystallized = prev.crystallizedMassG;
        let newGrowthProgress = prev.growthProgress;
        let newProtocolStep = prev.protocolStep;

        // 1. Heating dynamics & 100°C boil-off evaporation
        if (prev.burnerIntensity === 'high') {
          newTemp = Math.min(100.0, newTemp + 1.2);
          if (newTemp >= 99.5 && prev.filtrationStatus === 'idle') {
            newSolventMl = Math.max(15.0, Number((newSolventMl - 0.15).toFixed(2)));
          }
          if (newTemp > 85 && Math.random() < 0.25) {
            audioEngine.playBoilingSimmer();
          }
        } else if (prev.burnerIntensity === 'low') {
          if (newTemp < 75.0) newTemp = Math.min(75.0, newTemp + 0.6);
          else if (newTemp > 75.0) newTemp = Math.max(75.0, newTemp - 0.3);
        }

        // 2. Cooling dynamics
        if (prev.coolingMode === 'slow_bench') {
          newIsIceBath = false;
          newTemp = Math.max(22.0, newTemp - 0.45);
        } else if (prev.coolingMode === 'ice_bath') {
          newIsIceBath = true;
          newTemp = Math.max(2.0, newTemp - 1.6);
        } else if (prev.burnerIntensity === 'off') {
          newIsIceBath = false;
          if (newTemp > 22.0) newTemp = Math.max(22.0, newTemp - 0.2);
        }

        // 3. Dissolution kinetics (when heating with undissolved solid)
        const profile = SOLUTE_PROFILES[prev.solute];
        const maxCapacity = (profile.solubilityCurve(newTemp) * newSolventMl) / 100.0;

        if (newUndissolved > 0 && newDissolved < maxCapacity) {
          const needed = maxCapacity - newDissolved;
          const dissolveRate = Math.min(
            newUndissolved,
            needed,
            Math.max(0.15, (newTemp / 100.0) * 2.2)
          );
          newDissolved += dissolveRate;
          newUndissolved -= dissolveRate;
        } else if (prev.burnerIntensity !== 'off' && newDissolved > maxCapacity) {
          const excess = Math.min(newDissolved - maxCapacity, 0.25);
          newDissolved -= excess;
          newUndissolved += excess;
        }

        if (newUndissolved <= 0.2 && newTemp >= 80 && newProtocolStep === 1) {
          newProtocolStep = 2;
        }

        // 4. Crystallization nucleation and growth kinetics
        if (prev.coolingMode !== 'none') {
          if (newProtocolStep === 2) newProtocolStep = 3;

          const satLimit = (profile.solubilityCurve(newTemp) * newSolventMl) / 100.0;
          const supersaturatedAmount = Math.max(0, newDissolved - satLimit);

          const nucleationThreshold = Math.min(2.0, prev.crudeMassG * 0.15);
          const canNucleate = prev.hasSeedCrystal || supersaturatedAmount > nucleationThreshold;

          if (canNucleate && supersaturatedAmount > 0) {
            const growthRate = prev.coolingMode === 'ice_bath' ? 0.8 : 0.35;
            const deltaCrystallized = Math.min(supersaturatedAmount, growthRate);
            newCrystallized += deltaCrystallized;
            newDissolved -= deltaCrystallized;

            const theoreticalPure = (prev.crudeMassG * profile.initialPurityPct) / 100.0;
            newGrowthProgress = Math.min(1.0, newCrystallized / (theoreticalPure || 1.0));

            if (newGrowthProgress >= 0.3 && newProtocolStep === 3) {
              newProtocolStep = 4;
            }
          }
        }

        const roundedTemp = Number(newTemp.toFixed(1));
        const nextMinTempReached =
          prev.coolingMode !== 'none'
            ? Math.min(prev.minTempReachedC, roundedTemp)
            : newCrystallized <= 0.01 && prev.burnerIntensity !== 'off'
            ? roundedTemp
            : prev.minTempReachedC;

        return {
          ...prev,
          temperatureC: roundedTemp,
          solventVolumeMl: newSolventMl,
          minTempReachedC: nextMinTempReached,
          isIceBathMounted: newIsIceBath,
          dissolvedSoluteG: Number(newDissolved.toFixed(2)),
          undissolvedSoluteG: Number(Math.max(0, newUndissolved).toFixed(2)),
          crystallizedMassG: Number(newCrystallized.toFixed(2)),
          growthProgress: Number(newGrowthProgress.toFixed(3)),
          protocolStep: newProtocolStep,
        };
      });
    }, 500);

    return () => clearInterval(interval);
  }, [activeExperiment]);

  const handleSelectCrystallizationSolute = useCallback((solute: CrystallizationSolute) => {
    if (filtrationTimerRef.current !== null) {
      window.clearTimeout(filtrationTimerRef.current);
      filtrationTimerRef.current = null;
    }
    const profile = SOLUTE_PROFILES[solute];
    const initialSolventMl = solute === 'benzoic_acid' ? 55.0 : 28.0;
    const initialDissolvedG = Math.min(
      profile.crudeMassDefaultG,
      Number(calculateMaxSoluteCapacityG(solute, 22.0, initialSolventMl).toFixed(2))
    );
    const initialUndissolvedG = Number(Math.max(0, profile.crudeMassDefaultG - initialDissolvedG).toFixed(2));
    setCrystallizationState({
      ...INITIAL_CRYSTALLIZATION_STATE,
      solute,
      crudeMassG: profile.crudeMassDefaultG,
      solventVolumeMl: initialSolventMl,
      dissolvedSoluteG: initialDissolvedG,
      undissolvedSoluteG: initialUndissolvedG,
    });
    audioEngine.playGlassClink();
  }, []);

  const handleSetCrystallizationBurner = useCallback((intensity: 'off' | 'low' | 'high') => {
    if (intensity !== 'off' && filtrationTimerRef.current !== null) {
      window.clearTimeout(filtrationTimerRef.current);
      filtrationTimerRef.current = null;
    }
    setCrystallizationState((prev) => {
      const isReheatingAfterFilter = intensity !== 'off' && prev.filtrationStatus === 'filtered';
      return {
        ...prev,
        burnerIntensity: intensity,
        filtrationStatus: isReheatingAfterFilter ? 'idle' : prev.filtrationStatus,
        hasColdWash: isReheatingAfterFilter ? false : prev.hasColdWash,
        isWeighedOnWatchGlass: isReheatingAfterFilter ? false : prev.isWeighedOnWatchGlass,
        minTempReachedC: isReheatingAfterFilter ? prev.temperatureC : prev.minTempReachedC,
        protocolStep: isReheatingAfterFilter ? 1 : prev.protocolStep,
        crystallizedMassG: isReheatingAfterFilter ? 0 : prev.crystallizedMassG,
        growthProgress: isReheatingAfterFilter ? 0 : prev.growthProgress,
        coolingMode: intensity !== 'off' ? 'none' : prev.coolingMode,
        isIceBathMounted: intensity !== 'off' ? false : prev.isIceBathMounted,
      };
    });
    if (intensity !== 'off') {
      audioEngine.playFlameWhoosh();
    } else {
      audioEngine.playStopcockClick();
    }
  }, []);

  const handleAddCrystallizationSolvent = useCallback((volumeMl: number) => {
    setCrystallizationState((prev) => ({
      ...prev,
      solventVolumeMl: prev.solventVolumeMl + volumeMl,
      filtrationStatus: prev.filtrationStatus === 'filtered' ? 'idle' : prev.filtrationStatus,
      hasColdWash: prev.filtrationStatus === 'filtered' ? false : prev.hasColdWash,
      isWeighedOnWatchGlass: prev.filtrationStatus === 'filtered' ? false : prev.isWeighedOnWatchGlass,
      protocolStep: prev.filtrationStatus === 'filtered' ? 1 : prev.protocolStep,
    }));
    audioEngine.playDropPlink();
  }, []);

  const handleSetCrystallizationCooling = useCallback((mode: CoolingMode) => {
    setCrystallizationState((prev) => ({
      ...prev,
      coolingMode: mode,
      burnerIntensity: mode !== 'none' ? 'off' : prev.burnerIntensity,
      isIceBathMounted: mode === 'ice_bath',
      protocolStep: prev.protocolStep < 3 ? 3 : prev.protocolStep,
    }));
    audioEngine.playGlassClink();
  }, []);

  const handleAddSeedCrystal = useCallback(() => {
    setCrystallizationState((prev) => ({ ...prev, hasSeedCrystal: true }));
    audioEngine.playDropPlink();
  }, []);

  const handleHotGravityFilter = useCallback(() => {
    setCrystallizationState((prev) => {
      const trappedLoss = Number(prev.undissolvedSoluteG.toFixed(2));
      return {
        ...prev,
        isHotFiltered: true,
        undissolvedSoluteG: 0.0,
        hotFilterLossG: Number((prev.hotFilterLossG + trappedLoss).toFixed(2)),
        integrityScore:
          trappedLoss > 0.3 ? Math.max(0, prev.integrityScore - 5) : prev.integrityScore,
        protocolStep: Math.max(prev.protocolStep, 3),
      };
    });
    audioEngine.playLiquidDip();
  }, []);

  const handleStartVacuumFiltration = useCallback(() => {
    if (filtrationTimerRef.current !== null) {
      window.clearTimeout(filtrationTimerRef.current);
    }
    setCrystallizationState((prev) => ({
      ...prev,
      filtrationStatus: 'filtering',
      filtrateVolumeMl: prev.solventVolumeMl * 0.85,
      collectedCrystalMassG: prev.crystallizedMassG,
    }));
    audioEngine.playVacuumHiss();

    filtrationTimerRef.current = window.setTimeout(() => {
      filtrationTimerRef.current = null;
      setCrystallizationState((prev) => ({
        ...prev,
        filtrationStatus: 'filtered',
        protocolStep: Math.max(prev.protocolStep, 4),
      }));
      audioEngine.playSuccessChime();
    }, 3200);
  }, []);

  const handleWashCrystals = useCallback(() => {
    setCrystallizationState((prev) => {
      if (prev.hasColdWash || prev.filtrationStatus !== 'filtered' || prev.isWeighedOnWatchGlass) {
        return prev;
      }
      const baseMass =
        prev.collectedCrystalMassG > 0 ? prev.collectedCrystalMassG : prev.crystallizedMassG;
      const washedMass = Number((baseMass * 0.985).toFixed(2));
      return {
        ...prev,
        hasColdWash: true,
        collectedCrystalMassG: washedMass,
        crystallizedMassG: washedMass,
        integrityScore: Math.min(100, prev.integrityScore + 5),
      };
    });
    audioEngine.playDropPlink();
  }, []);

  const handleWeighOnWatchGlass = useCallback(() => {
    setCrystallizationState((prev) => ({
      ...prev,
      isWeighedOnWatchGlass: true,
      collectedCrystalMassG:
        prev.collectedCrystalMassG > 0 ? prev.collectedCrystalMassG : prev.crystallizedMassG,
      protocolStep: 5,
      integrityScore: Math.min(100, prev.integrityScore + 5),
    }));
    audioEngine.playSuccessChime();
  }, []);

  const handleResetCrystallization = useCallback(() => {
    if (filtrationTimerRef.current !== null) {
      window.clearTimeout(filtrationTimerRef.current);
      filtrationTimerRef.current = null;
    }
    setCrystallizationState(INITIAL_CRYSTALLIZATION_STATE);
    audioEngine.playGlassClink();
  }, []);

  const activeSaltTube = saltState.tubes[saltState.activeTubeIndex] || saltState.tubes[0];
  const isMaskedUnknownActive = isUnknownSaltMode && saltState.activeTubeIndex === 0;
  const saltProtocol = buildSaltVerificationLedger(activeSaltTube, isMaskedUnknownActive);

  const handleApplyUnknownSaltToLab = useCallback((sampleId: UnknownSaltId) => {
    setActiveUnknownSaltId(sampleId);
    setIsUnknownSaltMode(true);
    const sample = UNKNOWN_SALTS[sampleId];

    setSaltState((prev) => {
      const newTubes = [...prev.tubes];
      newTubes[0] = {
        ...newTubes[0],
        cation: sample.trueCation,
        anion: sample.trueAnion,
        saltName: `${sample.displayName} (Unidentified Aliquot)`,
        fluidVolumeMl: 4.5,
        fluidColorHex: sample.fluidColorHex,
        fluidThreeColor: sample.fluidThreeColor,
        hasPrecipitate: false,
        precipitate: null,
        hasEffervescence: false,
        effervescenceGas: undefined,
        addedReagents: [],
        hasFlameTested: false,
        isFlameActive: false,
        label: `Tube 1 (${sample.code})`,
      };

      const protocol = buildSaltVerificationLedger(newTubes[0], true);
      audioEngine.playLiquidDip();

      return {
        ...prev,
        activeTubeIndex: 0,
        tubes: newTubes,
        activeCation: sample.trueCation,
        activeAnion: sample.trueAnion,
        spectroscopyWavelengthNm: 0,
        flameLabel: 'Untested — Run Flame Test',
        activeSaltCode: `${sample.code} [UNIDENTIFIED]`,
        lastReactionNote: `Mystery aliquot ${sample.code} loaded in Tube 1. Run flame & wet reagent tests.`,
        protocolStep: protocol.protocolStep,
        verificationLedger: protocol.ledger,
      };
    });
  }, []);

  const handleSelectSaltTube = useCallback((index: number) => {
    setSaltState((prev) => {
      const selected = prev.tubes[index] || prev.tubes[0];
      const flame = FLAME_EMISSIONS[selected.cation] || FLAME_EMISSIONS['none'];
      const tested = Boolean(selected.hasFlameTested);
      const masked = isUnknownSaltMode && index === 0;
      const protocol = buildSaltVerificationLedger(selected, masked);
      audioEngine.playGlassClink();
      return {
        ...prev,
        activeTubeIndex: index,
        activeCation: selected.cation,
        activeAnion: selected.anion,
        spectroscopyWavelengthNm: tested ? flame.wavelengthNm : 0,
        flameLabel: tested ? flame.label : 'Untested — Run Flame Test',
        activeSaltCode: masked
          ? `${UNKNOWN_SALTS[activeUnknownSaltId].code} [UNIDENTIFIED]`
          : selected.saltName,
        lastReactionNote: undefined,
        protocolStep: protocol.protocolStep,
        verificationLedger: protocol.ledger,
      };
    });
  }, [isUnknownSaltMode, activeUnknownSaltId]);

  const handleSelectSaltPreset = useCallback((preset: SaltPreset) => {
    const exitUnknown = saltState.activeTubeIndex === 0 && isUnknownSaltMode;
    if (exitUnknown) {
      setIsUnknownSaltMode(false);
    }

    setSaltState((prev) => {
      const newTubes = [...prev.tubes];
      const cur = newTubes[prev.activeTubeIndex];
      newTubes[prev.activeTubeIndex] = {
        ...cur,
        cation: preset.cation,
        anion: preset.anion,
        saltName: `${preset.name} (${preset.formula})`,
        fluidVolumeMl: 4.5,
        fluidColorHex: preset.fluidColorHex,
        fluidThreeColor: preset.fluidThreeColor,
        hasPrecipitate: false,
        precipitate: null,
        hasEffervescence: false,
        effervescenceGas: undefined,
        addedReagents: [],
        hasFlameTested: false,
        isFlameActive: false,
        label: `Tube ${prev.activeTubeIndex + 1} (${preset.formula})`,
      };

      const masked = !exitUnknown && isUnknownSaltMode && prev.activeTubeIndex === 0;
      const protocol = buildSaltVerificationLedger(newTubes[prev.activeTubeIndex], masked);
      audioEngine.playLiquidDip();

      return {
        ...prev,
        tubes: newTubes,
        activeCation: preset.cation,
        activeAnion: preset.anion,
        spectroscopyWavelengthNm: 0,
        flameLabel: 'Untested — Run Flame Test',
        activeSaltCode: `${preset.name} [${preset.formula}]`,
        lastReactionNote: `Loaded fresh ${preset.name} (${preset.formula}) into Tube ${prev.activeTubeIndex + 1}.`,
        protocolStep: protocol.protocolStep,
        verificationLedger: protocol.ledger,
      };
    });
  }, [saltState.activeTubeIndex, isUnknownSaltMode]);

  const handleTriggerFlameTest = useCallback(() => {
    setSaltState((prev) => {
      const newTubes = [...prev.tubes];
      const currentTube = newTubes[prev.activeTubeIndex] || newTubes[0];
      const updatedTube = {
        ...currentTube,
        hasFlameTested: true,
        isFlameActive: true,
      };
      newTubes[prev.activeTubeIndex] = updatedTube;

      const flame = FLAME_EMISSIONS[updatedTube.cation] || FLAME_EMISSIONS['none'];
      const masked = isUnknownSaltMode && prev.activeTubeIndex === 0;
      const protocol = buildSaltVerificationLedger(updatedTube, masked);
      audioEngine.playStopcockClick();

      return {
        ...prev,
        tubes: newTubes,
        isFlameTestRunning: true,
        protocolStep: protocol.protocolStep,
        verificationLedger: protocol.ledger,
        spectroscopyWavelengthNm: flame.wavelengthNm,
        flameLabel: flame.label,
      };
    });
  }, [isUnknownSaltMode]);

  const handleFlameTestComplete = useCallback(() => {
    setSaltState((prev) => ({ ...prev, isFlameTestRunning: false }));
  }, []);

  const handleWandCoated = useCallback((cation: CationType, fluidColorHex: string) => {
    setSaltState((prev) => ({
      ...prev,
      wandCoatedCation: cation,
      wandCoatedColor: fluidColorHex,
      wandState: 'dipped',
    }));
  }, []);

  const handleWandFlameIgnited = useCallback((cation: CationType) => {
    setSaltState((prev) => {
      const newTubes = [...prev.tubes];
      const currentTube = newTubes[prev.activeTubeIndex] || newTubes[0];
      const updatedTube = {
        ...currentTube,
        hasFlameTested: true,
        isFlameActive: true,
      };
      newTubes[prev.activeTubeIndex] = updatedTube;

      const flame = FLAME_EMISSIONS[cation] || FLAME_EMISSIONS['none'];
      const masked = isUnknownSaltMode && prev.activeTubeIndex === 0;
      const protocol = buildSaltVerificationLedger(updatedTube, masked);

      return {
        ...prev,
        tubes: newTubes,
        spectroscopyWavelengthNm: flame.wavelengthNm,
        flameLabel: flame.label,
        wandState: 'in_flame',
        protocolStep: protocol.protocolStep,
        verificationLedger: protocol.ledger,
      };
    });
  }, [isUnknownSaltMode]);

  const handleAddSaltReagent = useCallback((reagent: ReagentType) => {
    setSaltState((prev) => {
      const currentTube = prev.tubes[prev.activeTubeIndex];
      const { updatedTube, reactionDescription } = simulateReagentAddition(
        currentTube,
        reagent,
        prev.reagentMode
      );
      const newTubes = [...prev.tubes];
      newTubes[prev.activeTubeIndex] = updatedTube;
      audioEngine.playDropPlink();

      const masked = isUnknownSaltMode && prev.activeTubeIndex === 0;
      const protocol = buildSaltVerificationLedger(updatedTube, masked);

      return {
        ...prev,
        tubes: newTubes,
        isDropperActive: true,
        dropperReagent: reagent,
        lastReactionNote: reactionDescription,
        protocolStep: protocol.protocolStep,
        verificationLedger: protocol.ledger,
      };
    });

    setTimeout(() => {
      setSaltState((prev) => ({ ...prev, isDropperActive: false, dropperReagent: null }));
    }, 1100);
  }, [isUnknownSaltMode]);

  const handleResetSaltTube = useCallback(() => {
    setSaltState((prev) => {
      const idx = prev.activeTubeIndex;
      const cur = prev.tubes[idx] || prev.tubes[0];
      const masked = isUnknownSaltMode && idx === 0;

      let baseHex = cur.fluidColorHex;
      let baseThree = cur.fluidThreeColor;
      if (masked) {
        const sample = UNKNOWN_SALTS[activeUnknownSaltId];
        baseHex = sample.fluidColorHex;
        baseThree = sample.fluidThreeColor;
      } else {
        const matchingPreset = SALT_PRESETS.find(
          (p) => p.cation === cur.cation && p.anion === cur.anion
        );
        if (matchingPreset) {
          baseHex = matchingPreset.fluidColorHex;
          baseThree = matchingPreset.fluidThreeColor;
        }
      }

      const freshTube = {
        ...cur,
        fluidVolumeMl: 4.5,
        fluidColorHex: baseHex,
        fluidThreeColor: baseThree,
        hasPrecipitate: false,
        precipitate: null,
        hasEffervescence: false,
        effervescenceGas: undefined,
        addedReagents: [],
        hasFlameTested: false,
        isFlameActive: false,
      };

      const newTubes = [...prev.tubes];
      newTubes[idx] = freshTube;
      const protocol = buildSaltVerificationLedger(freshTube, masked);
      audioEngine.playGlassClink();

      return {
        ...prev,
        tubes: newTubes,
        spectroscopyWavelengthNm: 0,
        flameLabel: 'Untested — Run Flame Test',
        lastReactionNote: `Washed & refilled Tube ${idx + 1} with fresh unreacted solution.`,
        protocolStep: protocol.protocolStep,
        verificationLedger: protocol.ledger,
      };
    });
  }, [isUnknownSaltMode, activeUnknownSaltId]);

  const handleResetSaltBench = useCallback(() => {
    setIsUnknownSaltMode(false);
    const defaultFlame = FLAME_EMISSIONS['Cu2+'];
    const protocol = buildSaltVerificationLedger(INITIAL_TEST_TUBES[0], false);
    audioEngine.playGlassClink();

    setSaltState((prev) => ({
      ...prev,
      activeSaltCode: 'Copper(II) Sulfate [CuSO₄]',
      activeCation: 'Cu2+',
      activeAnion: 'SO4_2-',
      activeTubeIndex: 0,
      tubes: INITIAL_TEST_TUBES.map((t) => ({
        ...t,
        addedReagents: [...t.addedReagents],
        precipitate: t.precipitate ? { ...t.precipitate } : null,
      })),
      isFlameTestRunning: false,
      isDropperActive: false,
      dropperReagent: null,
      protocolStep: protocol.protocolStep,
      verificationLedger: protocol.ledger,
      spectroscopyWavelengthNm: defaultFlame.wavelengthNm,
      flameLabel: defaultFlame.label,
      lastReactionNote: 'Bench reset: all 4 test tubes restored to standard controls.',
      wandCoatedCation: null,
      wandCoatedColor: null,
      wandState: 'resting',
    }));
  }, []);

  const handleToggleSaltReagentMode = useCallback(() => {
    setSaltState((prev) => ({
      ...prev,
      reagentMode: prev.reagentMode === 'dropwise' ? 'excess' : 'dropwise',
    }));
    audioEngine.playStopcockClick();
  }, []);

  const handleRotateSaltAirVane = useCallback(() => {
    setSaltState((prev) => {
      const nextMode = prev.bunsenMode === 'oxidizing' ? 'safety' : 'oxidizing';
      audioEngine.playStopcockClick();
      return {
        ...prev,
        bunsenMode: nextMode,
        airVaneAngleDeg: nextMode === 'oxidizing' ? 65 : 10,
      };
    });
  }, []);

  // Distillation Handlers (Experiment 04)
  const handleDistillationSelectMixture = useCallback((id: BinaryMixtureId) => {
    const validId = MixtureIdSchema.parse(id);
    audioEngine.playGlassClink();
    setIsUnknownDistillationMode(false);
    setDistillationState((prev) =>
      createInitialDistillationState(validId, prev.apparatusMode, 0.5, 50.0)
    );
  }, []);

  const handleDistillationSelectMode = useCallback((mode: DistillationApparatusMode) => {
    const validMode = ApparatusModeSchema.parse(mode);
    audioEngine.playStopcockClick();
    setDistillationState((prev) => ({
      ...prev,
      apparatusMode: validMode,
      lastTelemetryNote:
        validMode === 'fractional'
          ? 'Vigreux fractionating column mounted (N = 5 theoretical plates).'
          : 'Simple distillation head mounted (N = 1 equilibrium stage).',
    }));
  }, []);

  const handleDistillationHeaterPower = useCallback((pct: number) => {
    const validPct = HeaterPowerSchema.parse(pct);
    audioEngine.playStopcockClick();
    setDistillationState((prev) => ({
      ...prev,
      heaterPowerPct: validPct,
      lastTelemetryNote:
        validPct === 0
          ? 'Heating mantle turned OFF.'
          : `Heating mantle set to ${validPct}% thermal output.`,
    }));
  }, []);

  const handleDistillationToggleWater = useCallback(() => {
    audioEngine.playStopcockClick();
    setDistillationState((prev) => {
      const next = !prev.isCondenserWaterOn;
      return {
        ...prev,
        isCondenserWaterOn: next,
        lastTelemetryNote: next
          ? 'Liebig condenser counter-current cooling water ON.'
          : 'WARNING: Condenser cooling water turned OFF.',
      };
    });
  }, []);

  const handleDistillationAddChips = useCallback(() => {
    audioEngine.playGlassClink();
    setDistillationState((prev) => ({
      ...prev,
      hasBoilingChips: true,
      lastTelemetryNote: 'Porous ceramic boiling chips charged into round-bottom flask.',
    }));
  }, []);

  const handleDistillationSelectReceiver = useCallback((cut: ReceiverCutId) => {
    const validCut = ReceiverCutSchema.parse(cut);
    audioEngine.playStopcockClick();
    setDistillationState((prev) => ({
      ...prev,
      activeReceiver: validCut,
      lastTelemetryNote: `Cow adapter rotated to ${prev.receivers[validCut].label}.`,
    }));
  }, []);

  const handleDistillationReset = useCallback(() => {
    audioEngine.playGlassClink();
    setDistillationState((prev) => {
      if (isUnknownDistillationMode) {
        const sample = UNKNOWN_DISTILLATIONS[activeUnknownDistId];
        return createInitialDistillationState(
          sample.trueMixtureId,
          prev.apparatusMode,
          sample.trueInitialVolatileMoleFrac,
          sample.initialChargeMl
        );
      }
      return createInitialDistillationState(prev.mixtureId, prev.apparatusMode, 0.5, 50.0);
    });
  }, [isUnknownDistillationMode, activeUnknownDistId]);

  const handleApplyUnknownDistillation = useCallback((id: UnknownDistillationId) => {
    const sample = UNKNOWN_DISTILLATIONS[id];
    setActiveUnknownDistId(id);
    setIsUnknownDistillationMode(true);
    setUnknownDistEvaluation(null);
    setDistillationState((prev) =>
      createInitialDistillationState(
        sample.trueMixtureId,
        prev.apparatusMode,
        sample.trueInitialVolatileMoleFrac,
        sample.initialChargeMl
      )
    );
  }, []);

  const handleExportDistillationCsv = useCallback(() => {
    audioEngine.playSuccessChime();
    const mixName = BINARY_MIXTURES[distillationState.mixtureId].name;
    const csv = generateDistillationCsv(
      mixName,
      distillationState.apparatusMode,
      isUnknownDistillationMode,
      distillationState.history
    );
    downloadTitrationCsv(
      `chemlab_${isUnknownDistillationMode ? activeUnknownDistId : distillationState.mixtureId}_distillation.csv`,
      csv
    );
  }, [distillationState, isUnknownDistillationMode, activeUnknownDistId]);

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
  const [titrationHistory, setTitrationHistory] = useState<Array<{ volumeMl: number; ph: number }>>([]);

  useEffect(() => {
    setTitrationHistory((prev) => {
      const v = titrationState.dispensedVolume;
      if (v <= 0) {
        return prev.length === 0 ? prev : [];
      }
      if (prev.length > 0 && Math.abs(prev[prev.length - 1].volumeMl - v) < 0.0005) {
        return prev;
      }
      return [...prev, { volumeMl: v, ph: currentPh }];
    });
  }, [titrationState.dispensedVolume, currentPh]);

  // Export Complete Analytical Run to CSV
  const handleExportCsv = useCallback(() => {
    if (titrationHistory.length === 0) return;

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
      titrationHistory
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
    <MotionConfig reducedMotion="user">
    <div className="flex flex-col h-dvh w-dvw bg-[#eae5d8] text-neutral-900 overflow-hidden font-sans">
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
              type="button"
              onClick={() => setIsApparatusBuilder(!isApparatusBuilder)}
              aria-label="Toggle apparatus builder catalog"
              aria-expanded={isApparatusBuilder}
              aria-controls="apparatus-catalog-drawer"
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

        {activeExperiment === 'crystallization' ? (
          <>
            {/* Center: 3D Crystallization Viewport with Microscope Morphology Inset */}
            <div className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
              <ThreeCrystallizationCanvas
                state={crystallizationState}
                onBeakerAnchorUpdate={setBeakerAnchor}
              />

              {/* Macro Microscopic Crystal Habit Inset Box with Leader Line */}
              <CrystalMorphologyZoomBox
                solute={crystallizationState.solute}
                coolingMode={crystallizationState.coolingMode}
                growthProgress={crystallizationState.growthProgress}
                crystallizedMassG={
                  crystallizationState.collectedCrystalMassG > 0
                    ? crystallizationState.collectedCrystalMassG
                    : crystallizationState.crystallizedMassG
                }
                temperatureC={crystallizationState.temperatureC}
                filtrationStatus={crystallizationState.filtrationStatus}
                isWeighedOnWatchGlass={crystallizationState.isWeighedOnWatchGlass}
                hasColdWash={crystallizationState.hasColdWash}
                anchor={beakerAnchor || undefined}
              />

              {/* Real-time Solubility Curve Phase Diagram (Top-Right HUD) */}
              <div className="absolute top-4 right-4 sm:top-5 sm:right-6 md:right-8 w-72 sm:w-80 z-20 pointer-events-none">
                <SolubilityCurveChart
                  solute={crystallizationState.solute}
                  currentTempC={crystallizationState.temperatureC}
                  currentConcentrationGPer100Ml={
                    (crystallizationState.dissolvedSoluteG / Math.max(1, crystallizationState.solventVolumeMl)) * 100
                  }
                  collapsible={true}
                />
              </div>

            </div>

            {/* Right Sidebar: Protocol, Solute Selector & Thermodynamics Ledger */}
            <CrystallizationSidebar
              state={crystallizationState}
              onSelectSolute={handleSelectCrystallizationSolute}
              onHotFilter={handleHotGravityFilter}
              onOpenDossier={() => setIsCrystallizationDossierOpen(true)}
            />
          </>
        ) : activeExperiment === 'salt' ? (
          <>
            {/* Center: 3D Salt Analysis Viewport with Precipitate Zoom Inset */}
            <div className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
              <ThreeSaltCanvas
                saltState={saltState}
                onSelectTube={handleSelectSaltTube}
                onActiveTubeAnchorUpdate={setActiveTubeAnchor}
                onWandCoated={handleWandCoated}
                onWandFlameIgnited={handleWandFlameIgnited}
                onFlameTestComplete={handleFlameTestComplete}
              />

              {/* Macro Precipitate Zoom Inset Box with Leader Line (matching design reference) */}
              <PrecipitateZoomBox
                precipitate={activeSaltTube.precipitate}
                fluidColorHex={activeSaltTube.fluidColorHex}
                tubeLabel={activeSaltTube.label}
                fluidVolumeMl={activeSaltTube.fluidVolumeMl}
                hasEffervescence={activeSaltTube.hasEffervescence}
                effervescenceGas={activeSaltTube.effervescenceGas}
                anchor={activeTubeAnchor || undefined}
              />

            </div>

            {/* Right Sidebar: Salt Analysis Protocol, Analyte Presets & Verification Ledger */}
            <SaltSidebar
              currentStep={saltProtocol.protocolStep}
              protocolInstruction={saltProtocol.protocolInstruction}
              verificationLedger={saltProtocol.ledger}
              activeSaltCode={saltState.activeSaltCode}
              activeTubeIndex={saltState.activeTubeIndex}
              tubes={saltState.tubes}
              lastReactionNote={saltState.lastReactionNote}
              onSelectSaltPreset={handleSelectSaltPreset}
              onSelectTube={handleSelectSaltTube}
              onResetTube={handleResetSaltTube}
              isUnknownMode={isUnknownSaltMode}
              activeUnknownSaltCode={UNKNOWN_SALTS[activeUnknownSaltId].code}
              onOpenUnknownModal={() => setIsUnknownSaltModalOpen(true)}
            />
          </>
        ) : activeExperiment === 'distillation' ? (
          <>
            {/* Center: 3D Distillation Apparatus Train with Refractometer & VLE Phase Diagram */}
            <div className="flex-1 h-full relative bg-[#dad5c6] overflow-hidden">
              <ThreeDistillationCanvas
                state={distillationState}
                onSelectReceiver={handleDistillationSelectReceiver}
                onReceiverAnchorUpdate={setDistillationAnchor}
              />

              <RefractometerZoomBox
                mixtureId={distillationState.mixtureId}
                instantRefractiveIndex={distillationState.instantRefractiveIndex}
                instantVaporMoleFrac={distillationState.instantVaporMoleFrac}
                condensateFlowRateMlPerSec={distillationState.condensateFlowRateMlPerSec}
                headTempC={distillationState.headTempC}
                isUnknownMode={isUnknownDistillationMode}
                anchor={distillationAnchor || undefined}
              />

              <div className="absolute top-4 right-4 sm:top-5 sm:right-6 md:right-8 w-72 sm:w-80 z-20 pointer-events-none">
                <DistillationCurveChart
                  mixtureId={distillationState.mixtureId}
                  apparatusMode={distillationState.apparatusMode}
                  history={distillationState.history}
                  currentDistilledMl={distillationState.totalDistilledMl}
                  currentPotTempC={distillationState.potTempC}
                  currentHeadTempC={distillationState.headTempC}
                  potVolatileMoleFrac={distillationState.potVolatileMoleFrac}
                  instantVaporMoleFrac={distillationState.instantVaporMoleFrac}
                  isBoiling={distillationState.isBoiling}
                  isDrySafeStop={distillationState.isDrySafeStop}
                  isUnknownMode={isUnknownDistillationMode}
                  unknownCode={UNKNOWN_DISTILLATIONS[activeUnknownDistId].code}
                />
              </div>

            </div>

            <DistillationSidebar
              state={distillationState}
              isUnknownMode={isUnknownDistillationMode}
              activeUnknownCode={UNKNOWN_DISTILLATIONS[activeUnknownDistId].code}
              onSelectMixture={handleDistillationSelectMixture}
              onSelectApparatusMode={handleDistillationSelectMode}
              onSelectReceiver={handleDistillationSelectReceiver}
              onOpenUnknownModal={() => setIsUnknownDistModalOpen(true)}
              onExportCsv={handleExportDistillationCsv}
            />
          </>
        ) : (
          <>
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
              acidVolume={titrationState.acidVolume}
              acidConcentration={titrationState.acidConcentration}
              baseConcentration={titrationState.baseConcentration}
              acidType={titrationState.acidType}
              indicatorType={titrationState.indicator}
              collapsible={true}
              isUnknownMode={labMode === 'unknown_challenge'}
              unknownSampleName={UNKNOWN_SAMPLES[activeUnknownId].name}
            />
          </div>

        </div>

        {/* Right Sidebar: Protocol & State Verification Ledger */}
        <aside className="lab-panel-contain w-80 bg-[#eae5d8] border-l border-[#cdc7b5] h-full flex flex-col p-4 shrink-0 overflow-y-auto space-y-4">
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
                    Eq: pH ~8.64 (25 °C model)
                  </span>
                </button>
              </div>

              <div className="text-[10px] font-mono text-neutral-600 leading-tight pt-1 border-t border-[#e8e4da]">
                {titrationState.acidType === 'acetic_acid'
                  ? 'CH₃COOH (pKa = 4.76): At 0.100 M, the activity-based model gives pH ~4.68 at half-equivalence and ~8.64 at equivalence.'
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
          </>
        )}
      </main>

      {/* 4. BOTTOM CONTROL STRIP */}
      {activeExperiment === 'crystallization' ? (
        <CrystallizationControlBar
          state={crystallizationState}
          onSetBurner={handleSetCrystallizationBurner}
          onAddSolvent={handleAddCrystallizationSolvent}
          onSetCoolingMode={handleSetCrystallizationCooling}
          onAddSeedCrystal={handleAddSeedCrystal}
          onStartVacuumFiltration={handleStartVacuumFiltration}
          onWashCrystals={handleWashCrystals}
          onWeighOnWatchGlass={handleWeighOnWatchGlass}
          onReset={handleResetCrystallization}
        />
      ) : activeExperiment === 'salt' ? (
        <ReagentCarouselBar
          reagentMode={saltState.reagentMode}
          onToggleReagentMode={handleToggleSaltReagentMode}
          onAddReagent={handleAddSaltReagent}
          bunsenMode={saltState.bunsenMode}
          airVaneAngleDeg={saltState.airVaneAngleDeg}
          onRotateAirVane={handleRotateSaltAirVane}
          onTriggerFlameTest={handleTriggerFlameTest}
          isFlameTesting={saltState.isFlameTestRunning}
          isFlameTested={Boolean(activeSaltTube.hasFlameTested)}
          isUnknownMode={isMaskedUnknownActive}
          wavelengthNm={saltState.spectroscopyWavelengthNm}
          cation={saltState.activeCation}
          anion={saltState.activeAnion}
          onResetBench={handleResetSaltBench}
        />
      ) : activeExperiment === 'distillation' ? (
        <DistillationControlBar
          state={distillationState}
          onSetHeaterPower={handleDistillationHeaterPower}
          onToggleCondenserWater={handleDistillationToggleWater}
          onAddBoilingChips={handleDistillationAddChips}
          onSelectReceiver={handleDistillationSelectReceiver}
          onReset={handleDistillationReset}
        />
      ) : (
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
                  className="px-3 py-2 text-xs font-mono font-bold rounded bg-amber-500 hover:bg-amber-400 text-neutral-950 border border-amber-600 transition-all flex items-center gap-1.5 shadow-sm motion-safe:animate-pulse"
                  title="Touch-off suspended droplet against flask wall or rinse down with deionized water"
                >
                  <span className="w-2 h-2 rounded-full bg-white motion-safe:animate-ping" />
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
      )}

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

      <UnknownSaltModal
        isOpen={isUnknownSaltModalOpen}
        onClose={() => setIsUnknownSaltModalOpen(false)}
        activeSampleId={activeUnknownSaltId}
        onSelectSample={(sampleId) => setActiveUnknownSaltId(sampleId)}
        onApplySampleToLab={handleApplyUnknownSaltToLab}
        onEvaluationComplete={(result) => setUnknownSaltEvaluation(result)}
      />

      {/* Crystallization & Purity Evaluation Dossier Modal (Module 03) */}
      <CrystallizationDossierModal
        isOpen={isCrystallizationDossierOpen}
        onClose={() => setIsCrystallizationDossierOpen(false)}
        state={crystallizationState}
      />

      {/* Unknown Distillation Practical Exam Modal (Module 04) */}
      <UnknownDistillationModal
        isOpen={isUnknownDistModalOpen}
        onClose={() => setIsUnknownDistModalOpen(false)}
        activeSampleId={activeUnknownDistId}
        distillationState={distillationState}
        onSelectSample={(id) => setActiveUnknownDistId(id)}
        onApplySampleToLab={handleApplyUnknownDistillation}
        onEvaluationComplete={(res) => setUnknownDistEvaluation(res)}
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
    </MotionConfig>
  );
}

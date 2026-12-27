import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AcidType,
  FlowMode,
  IndicatorType,
  LabMode,
  TitrationState,
} from '../../types/lab';
import {
  calculateEquivalenceVolume,
  calculateTitrationPh,
} from '../../services/chemistryKinetics';
import { calculateParallax } from '../../services/opticalParallax';
import { UNKNOWN_SAMPLES, UnknownSampleId } from '../../services/unknownSamples';
import { audioEngine } from '../../services/audioEngine';
import type { BuretteAnchor } from '../../components/ThreeLabCanvas';

export type ExamDifficulty = 'standard' | 'strict_optical';

const BURETTE_CAPACITY_ML = 50.0;
const MAX_TOTAL_DISPENSED_ML = 100.0;

export function useTitrationLab() {
  const [labMode, setLabMode] = useState<LabMode>('guided');
  const [examDifficulty, setExamDifficulty] = useState<ExamDifficulty>('standard');
  const [activeUnknownId, setActiveUnknownId] = useState<UnknownSampleId>('sample_a');
  const [isUnknownModalOpen, setIsUnknownModalOpen] = useState<boolean>(false);
  const [isDossierOpen, setIsDossierOpen] = useState<boolean>(false);
  const [isNotebookOpen, setIsNotebookOpen] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [integrityScore, setIntegrityScore] = useState<number>(100);
  const [buretteAnchor, setBuretteAnchor] = useState<BuretteAnchor | null>(null);
  const hasTriggeredChime = useRef(false);
  const lastDispensedRef = useRef(0);
  const unstirredVolumeAccRef = useRef(0);
  const parallaxVolumeAccRef = useRef(0);

  const resetPedagogicalRefs = useCallback(() => {
    lastDispensedRef.current = 0;
    unstirredVolumeAccRef.current = 0;
    parallaxVolumeAccRef.current = 0;
  }, []);

  const [titrationState, setTitrationState] = useState<TitrationState>({
    acidType: 'hydrochloric_acid',
    acidVolume: 25.0,
    acidConcentration: 0.1,
    baseConcentration: 0.1,
    buretteInitialVolume: BURETTE_CAPACITY_ML,
    dispensedVolume: 0.0,
    columnDispensedMl: 0.0,
    buretteRefillCount: 0,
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

  const currentPh = calculateTitrationPh(
    titrationState.dispensedVolume,
    titrationState.acidVolume,
    titrationState.acidConcentration,
    titrationState.baseConcentration,
    titrationState.acidType
  );

  const currentEquivalenceVolume = Number(
    calculateEquivalenceVolume(
      titrationState.acidVolume,
      titrationState.acidConcentration,
      titrationState.baseConcentration,
      titrationState.acidType
    ).toFixed(2)
  );

  // Protocol Step 3 (DROPWISE ENDPOINT LEVELING) when approaching equivalence dropwise
  useEffect(() => {
    if (currentStep >= 3) return;
    if (
      labMode !== 'unknown_challenge' &&
      titrationState.dispensedVolume >= currentEquivalenceVolume - 3.0 &&
      titrationState.dispensedVolume < currentEquivalenceVolume - 0.25 &&
      (titrationState.flowMode === 'DROPWISE' ||
        titrationState.hasHangingHalfDrop ||
        titrationState.usedHalfDropTechnique)
    ) {
      setCurrentStep(3);
    }
  }, [
    labMode,
    currentStep,
    titrationState.dispensedVolume,
    titrationState.flowMode,
    titrationState.hasHangingHalfDrop,
    titrationState.usedHalfDropTechnique,
    currentEquivalenceVolume,
  ]);

  // Pedagogical integrity impact for unstirred dispensing or excessive parallax viewing angle
  useEffect(() => {
    const delta = titrationState.dispensedVolume - lastDispensedRef.current;
    lastDispensedRef.current = titrationState.dispensedVolume;
    if (delta <= 0) return;

    let penalty = 0;

    if (!titrationState.isStirring) {
      unstirredVolumeAccRef.current += delta;
      const units = Math.floor(unstirredVolumeAccRef.current / 1.0);
      if (units > 0) {
        unstirredVolumeAccRef.current -= units * 1.0;
        penalty += units * 2;
      }
    }

    const angle = Math.abs(titrationState.viewingAngle ?? 0);
    const hasExcessiveParallax = angle > 1.5;
    if (hasExcessiveParallax) {
      parallaxVolumeAccRef.current += delta;
      const units = Math.floor(parallaxVolumeAccRef.current / 2.0);
      if (units > 0) {
        parallaxVolumeAccRef.current -= units * 2.0;
        penalty += units * 2;
      }
    }

    if (penalty > 0) {
      setIntegrityScore((prev) => Math.max(0, Math.min(100, prev - penalty)));
    }
  }, [
    titrationState.dispensedVolume,
    titrationState.isStirring,
    titrationState.viewingAngle,
    titrationState.isEyeLevelAligned,
  ]);

  // Endpoint detection & celebration
  useEffect(() => {
    if (labMode === 'unknown_challenge') return;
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
  }, [labMode, titrationState.dispensedVolume, currentEquivalenceVolume]);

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

  // Continuous flow ticker when DROPWISE or STREAM is active
  useEffect(() => {
    if (titrationState.flowMode === 'CLOSED') return;

    const intervalMs = titrationState.flowMode === 'STREAM' ? 80 : 350;
    const increment = titrationState.flowMode === 'STREAM' ? 0.15 : 0.05;

    const timer = setInterval(() => {
      setTitrationState((prev) => {
        const currentColumn = prev.columnDispensedMl ?? Math.min(BURETTE_CAPACITY_ML, prev.dispensedVolume);
        if (
          prev.flowMode === 'CLOSED' ||
          currentColumn >= BURETTE_CAPACITY_ML ||
          prev.dispensedVolume >= MAX_TOTAL_DISPENSED_ML
        ) {
          return { ...prev, flowMode: 'CLOSED', stopcockAngle: 0 };
        }
        const remainingInColumn = Math.max(0, BURETTE_CAPACITY_ML - currentColumn);
        const remainingTotal = Math.max(0, MAX_TOTAL_DISPENSED_ML - prev.dispensedVolume);
        const actualStep = Math.min(increment, remainingInColumn, remainingTotal);
        if (actualStep <= 0) {
          return { ...prev, flowMode: 'CLOSED', stopcockAngle: 0 };
        }
        const nextDispensed = Number((prev.dispensedVolume + actualStep).toFixed(3));
        const nextColumn = Number((currentColumn + actualStep).toFixed(3));
        audioEngine.playDropPlink();
        const hitColumnEmpty = nextColumn >= BURETTE_CAPACITY_ML || nextDispensed >= MAX_TOTAL_DISPENSED_ML;
        return {
          ...prev,
          dispensedVolume: nextDispensed,
          columnDispensedMl: nextColumn,
          flowMode: hitColumnEmpty ? 'CLOSED' : prev.flowMode,
          stopcockAngle: hitColumnEmpty ? 0 : prev.stopcockAngle,
        };
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [titrationState.flowMode]);

  const handleAddVolume = useCallback(
    (amount: number) => {
      setTitrationState((prev) => {
        const currentColumn = prev.columnDispensedMl ?? Math.min(BURETTE_CAPACITY_ML, prev.dispensedVolume);
        if (currentColumn >= BURETTE_CAPACITY_ML || prev.dispensedVolume >= MAX_TOTAL_DISPENSED_ML) {
          return prev;
        }
        const remainingInColumn = Math.max(0, BURETTE_CAPACITY_ML - currentColumn);
        const remainingTotal = Math.max(0, MAX_TOTAL_DISPENSED_ML - prev.dispensedVolume);
        const actualStep = Math.min(amount, remainingInColumn, remainingTotal);
        if (actualStep <= 0) return prev;
        const nextDispensed = Number((prev.dispensedVolume + actualStep).toFixed(3));
        const nextColumn = Number((currentColumn + actualStep).toFixed(3));
        audioEngine.playDropPlink();
        return {
          ...prev,
          dispensedVolume: nextDispensed,
          columnDispensedMl: nextColumn,
        };
      });
      if (currentStep === 1) {
        setCurrentStep(2);
      } else if (
        currentStep === 2 &&
        amount <= 0.1 &&
        labMode !== 'unknown_challenge' &&
        titrationState.dispensedVolume + amount >= currentEquivalenceVolume - 3.0
      ) {
        setCurrentStep(3);
      }
    },
    [currentStep, labMode, titrationState.dispensedVolume, currentEquivalenceVolume]
  );

  const handleSetFlowMode = useCallback(
    (mode: FlowMode) => {
      audioEngine.playStopcockClick();
      setTitrationState((prev) => ({
        ...prev,
        flowMode: mode,
        stopcockAngle: mode === 'CLOSED' ? 0 : mode === 'DROPWISE' ? 36 : 90,
        hasHangingHalfDrop: false,
      }));
      if (mode !== 'CLOSED' && currentStep === 1) {
        setCurrentStep(2);
      } else if (
        mode === 'DROPWISE' &&
        currentStep === 2 &&
        titrationState.dispensedVolume > 0 &&
        (labMode === 'unknown_challenge' ||
          titrationState.dispensedVolume >= currentEquivalenceVolume - 3.0)
      ) {
        setCurrentStep(3);
      }
    },
    [currentStep, labMode, titrationState.dispensedVolume, currentEquivalenceVolume]
  );

  const handleHangHalfDrop = useCallback(() => {
    const currentColumn =
      titrationState.columnDispensedMl ?? Math.min(BURETTE_CAPACITY_ML, titrationState.dispensedVolume);
    if (
      titrationState.hasHangingHalfDrop ||
      currentColumn >= BURETTE_CAPACITY_ML ||
      titrationState.dispensedVolume >= MAX_TOTAL_DISPENSED_ML
    ) {
      return;
    }
    audioEngine.playStopcockClick();
    setTitrationState((prev) => ({
      ...prev,
      flowMode: 'CLOSED',
      stopcockAngle: 0,
      hasHangingHalfDrop: true,
    }));
    if (currentStep === 1) {
      setCurrentStep(2);
    } else if (
      currentStep === 2 &&
      (labMode === 'unknown_challenge'
        ? titrationState.dispensedVolume > 0
        : titrationState.dispensedVolume >= currentEquivalenceVolume - 3.0)
    ) {
      setCurrentStep(3);
    }
  }, [
    titrationState.hasHangingHalfDrop,
    titrationState.columnDispensedMl,
    titrationState.dispensedVolume,
    currentStep,
    labMode,
    currentEquivalenceVolume,
  ]);

  const handleTouchOffHalfDrop = useCallback(() => {
    if (!titrationState.hasHangingHalfDrop) return;
    audioEngine.playDropPlink();
    setTitrationState((prev) => {
      const currentColumn = prev.columnDispensedMl ?? Math.min(BURETTE_CAPACITY_ML, prev.dispensedVolume);
      const remainingInColumn = Math.max(0, BURETTE_CAPACITY_ML - currentColumn);
      const remainingTotal = Math.max(0, MAX_TOTAL_DISPENSED_ML - prev.dispensedVolume);
      const actualStep = Math.min(0.025, remainingInColumn, remainingTotal);
      const nextDispensed = Number((prev.dispensedVolume + actualStep).toFixed(3));
      const nextColumn = Number((currentColumn + actualStep).toFixed(3));
      return {
        ...prev,
        dispensedVolume: nextDispensed,
        columnDispensedMl: nextColumn,
        hasHangingHalfDrop: false,
        usedHalfDropTechnique: true,
      };
    });
  }, [titrationState.hasHangingHalfDrop]);

  const handleRefillBurette = useCallback(() => {
    setTitrationState((prev) => {
      const currentColumn = prev.columnDispensedMl ?? Math.min(BURETTE_CAPACITY_ML, prev.dispensedVolume);
      if (currentColumn <= 0 || prev.dispensedVolume >= MAX_TOTAL_DISPENSED_ML) {
        return prev;
      }
      audioEngine.playGlassClink();
      return {
        ...prev,
        columnDispensedMl: 0.0,
        buretteRefillCount: (prev.buretteRefillCount ?? 0) + 1,
        flowMode: 'CLOSED',
        stopcockAngle: 0,
        hasHangingHalfDrop: false,
      };
    });
  }, []);

  const handleSelectAcid = useCallback(
    (type: AcidType) => {
      if (titrationState.acidType === type) return;
      audioEngine.playGlassClink();
      hasTriggeredChime.current = false;
      resetPedagogicalRefs();
      setTitrationState((prev) => ({
        ...prev,
        acidType: type,
        dispensedVolume: 0.0,
        columnDispensedMl: 0.0,
        buretteRefillCount: 0,
        flowMode: 'CLOSED',
        stopcockAngle: 0,
        hasHangingHalfDrop: false,
        usedHalfDropTechnique: false,
      }));
      setCurrentStep(1);
      setIntegrityScore(100);
    },
    [titrationState.acidType, resetPedagogicalRefs]
  );

  const handleSetIndicator = useCallback((indicator: IndicatorType) => {
    audioEngine.playGlassClink();
    setTitrationState((prev) => ({
      ...prev,
      indicator,
    }));
  }, []);

  const handleToggleLabMode = useCallback(
    (mode: LabMode) => {
      audioEngine.playGlassClink();
      hasTriggeredChime.current = false;
      resetPedagogicalRefs();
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
          columnDispensedMl: 0.0,
          buretteRefillCount: 0,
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
          columnDispensedMl: 0.0,
          buretteRefillCount: 0,
          flowMode: 'CLOSED',
          stopcockAngle: 0,
          hasHangingHalfDrop: false,
          usedHalfDropTechnique: false,
        }));
      }
      setCurrentStep(1);
      setIntegrityScore(100);
    },
    [activeUnknownId, resetPedagogicalRefs]
  );

  const handleApplyUnknownSample = useCallback(
    (sampleId: UnknownSampleId) => {
      audioEngine.playGlassClink();
      hasTriggeredChime.current = false;
      resetPedagogicalRefs();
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
        columnDispensedMl: 0.0,
        buretteRefillCount: 0,
        flowMode: 'CLOSED',
        stopcockAngle: 0,
        hasHangingHalfDrop: false,
        usedHalfDropTechnique: false,
        isUnknownSubmitted: false,
      }));
      setCurrentStep(1);
      setIntegrityScore(100);
    },
    [resetPedagogicalRefs]
  );

  const handleReset = useCallback(() => {
    audioEngine.playGlassClink();
    hasTriggeredChime.current = false;
    resetPedagogicalRefs();
    setTitrationState((prev) => ({
      ...prev,
      dispensedVolume: 0.0,
      columnDispensedMl: 0.0,
      buretteRefillCount: 0,
      flowMode: 'CLOSED',
      stopcockAngle: 0,
      hasHangingHalfDrop: false,
      usedHalfDropTechnique: false,
      isUnknownSubmitted: false,
    }));
    setCurrentStep(1);
    setIntegrityScore(100);
  }, [resetPedagogicalRefs]);

  const handleToggleStirrer = useCallback(() => {
    audioEngine.playStopcockClick();
    setTitrationState((prev) => ({
      ...prev,
      isStirring: !prev.isStirring,
    }));
  }, []);

  const handleSetStirring = useCallback((isStirring: boolean) => {
    setTitrationState((prev) =>
      prev.isStirring === isStirring ? prev : { ...prev, isStirring }
    );
  }, []);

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

  const handleEyeLevelChange = useCallback(
    (angle: number, isAligned: boolean, _apparentVolume?: number) => {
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
    },
    []
  );

  const columnDispensedMl =
    titrationState.columnDispensedMl ??
    Math.min(BURETTE_CAPACITY_ML, titrationState.dispensedVolume);
  const apparentReadingMl = Number(
    (
      (titrationState.buretteRefillCount ?? 0) * BURETTE_CAPACITY_ML +
      calculateParallax(columnDispensedMl, titrationState.viewingAngle ?? 0).apparentReadingMl
    ).toFixed(2)
  );

  const markUnknownSubmitted = useCallback(() => {
    setTitrationState((prev) => ({ ...prev, isUnknownSubmitted: true }));
  }, []);

  return {
    labMode,
    examDifficulty,
    setExamDifficulty,
    activeUnknownId,
    setActiveUnknownId,
    isUnknownModalOpen,
    setIsUnknownModalOpen,
    isDossierOpen,
    setIsDossierOpen,
    isNotebookOpen,
    setIsNotebookOpen,
    currentStep,
    integrityScore,
    buretteAnchor,
    titrationState,
    currentPh,
    currentEquivalenceVolume,
    buretteRefillCount: titrationState.buretteRefillCount ?? 0,
    columnDispensedMl,
    apparentReadingMl,
    titrationHistory,
    handleAddVolume,
    handleSetFlowMode,
    handleHangHalfDrop,
    handleTouchOffHalfDrop,
    handleRefillBurette,
    handleSelectAcid,
    handleSetIndicator,
    handleToggleLabMode,
    handleApplyUnknownSample,
    handleReset,
    handleToggleStirrer,
    handleSetStirring,
    handleBuretteAnchorUpdate,
    handleEyeLevelChange,
    markUnknownSubmitted,
  };
}

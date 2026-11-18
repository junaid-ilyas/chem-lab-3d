import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AcidType,
  FlowMode,
  IndicatorType,
  LabMode,
  TitrationState,
} from '../../types/lab';
import { calculateTitrationPh } from '../../services/chemistryKinetics';
import { UNKNOWN_SAMPLES, UnknownSampleId } from '../../services/unknownSamples';
import { audioEngine } from '../../services/audioEngine';
import type { BuretteAnchor } from '../../components/ThreeLabCanvas';

export function useTitrationLab() {
  const [labMode, setLabMode] = useState<LabMode>('guided');
  const [activeUnknownId, setActiveUnknownId] = useState<UnknownSampleId>('sample_a');
  const [isUnknownModalOpen, setIsUnknownModalOpen] = useState<boolean>(false);
  const [isDossierOpen, setIsDossierOpen] = useState<boolean>(false);
  const [isNotebookOpen, setIsNotebookOpen] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [integrityScore, setIntegrityScore] = useState<number>(100);
  const [buretteAnchor, setBuretteAnchor] = useState<BuretteAnchor | null>(null);
  const hasTriggeredChime = useRef(false);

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

  const currentPh = calculateTitrationPh(
    titrationState.dispensedVolume,
    titrationState.acidVolume,
    titrationState.acidConcentration,
    titrationState.baseConcentration,
    titrationState.acidType
  );

  const currentEquivalenceVolume = Number(
    ((titrationState.acidVolume * titrationState.acidConcentration) / titrationState.baseConcentration).toFixed(2)
  );

  // Endpoint detection & celebration
  useEffect(() => {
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
      }
    },
    [currentStep]
  );

  const handleHangHalfDrop = useCallback(() => {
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
  }, [titrationState.hasHangingHalfDrop, titrationState.dispensedVolume, currentStep]);

  const handleTouchOffHalfDrop = useCallback(() => {
    if (!titrationState.hasHangingHalfDrop) return;
    audioEngine.playDropPlink();
    setTitrationState((prev) => ({
      ...prev,
      hasHangingHalfDrop: false,
      usedHalfDropTechnique: true,
    }));
  }, [titrationState.hasHangingHalfDrop]);

  const handleSelectAcid = useCallback(
    (type: AcidType) => {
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
    },
    [titrationState.acidType]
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
    },
    [activeUnknownId]
  );

  const handleApplyUnknownSample = useCallback((sampleId: UnknownSampleId) => {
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
  }, []);

  const handleReset = useCallback(() => {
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
  }, []);

  const handleToggleStirrer = useCallback(() => {
    audioEngine.playStopcockClick();
    setTitrationState((prev) => ({
      ...prev,
      isStirring: !prev.isStirring,
    }));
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

  const markUnknownSubmitted = useCallback(() => {
    setTitrationState((prev) => ({ ...prev, isUnknownSubmitted: true }));
  }, []);

  return {
    labMode,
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
    titrationHistory,
    handleAddVolume,
    handleSetFlowMode,
    handleHangHalfDrop,
    handleTouchOffHalfDrop,
    handleSelectAcid,
    handleSetIndicator,
    handleToggleLabMode,
    handleApplyUnknownSample,
    handleReset,
    handleToggleStirrer,
    handleBuretteAnchorUpdate,
    handleEyeLevelChange,
    markUnknownSubmitted,
  };
}

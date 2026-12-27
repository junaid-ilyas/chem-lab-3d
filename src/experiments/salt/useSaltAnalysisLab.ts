import { useCallback, useEffect, useRef, useState } from 'react';
import { CationType, ReagentType, SaltAnalysisState, TestTubeState } from '../../types/salt';
import {
  FLAME_EMISSIONS,
  INITIAL_SALT_LEDGER,
  INITIAL_TEST_TUBES,
  SALT_PRESETS,
  SaltPreset,
  buildSaltVerificationLedger,
  getObservedFlameEmission,
  simulateReagentAddition,
} from '../../services/saltChemistry';
import { UNKNOWN_SALTS, UnknownSaltId } from '../../services/unknownSalts';
import { audioEngine } from '../../services/audioEngine';

function cloneInitialTestTubes(): TestTubeState[] {
  return INITIAL_TEST_TUBES.map((t) => ({
    ...t,
    addedReagents: t.addedReagents.map((r) => ({ ...r })),
    precipitate: t.precipitate ? { ...t.precipitate } : null,
    precipitates: t.precipitates ? t.precipitates.map((p) => ({ ...p })) : t.precipitate ? [{ ...t.precipitate }] : [],
    reagentCounts: t.reagentCounts ? { ...t.reagentCounts } : {},
  }));
}

export function useSaltAnalysisLab() {
  const [saltState, setSaltState] = useState<SaltAnalysisState>(() => ({
    activeSaltCode: 'Copper(II) Sulfate [CuSO₄]',
    activeCation: 'Cu2+',
    activeAnion: 'SO4_2-',
    activeTubeIndex: 0,
    tubes: cloneInitialTestTubes(),
    bunsenMode: 'oxidizing',
    airVaneAngleDeg: 65,
    isFlameTestRunning: false,
    isDropperActive: false,
    dropperReagent: null,
    reagentMode: 'dropwise',
    protocolStep: 3,
    verificationLedger: INITIAL_SALT_LEDGER.map((item) => ({ ...item })),
    integrityScore: 100,
    spectroscopyWavelengthNm: 515.2,
    flameLabel: 'Emerald Green (515.2 nm)',
    wandCoatedTubeIndex: null,
  }));

  const dropperTimerRef = useRef<number | null>(null);
  const wandCoatedTubeIndexRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dropperTimerRef.current !== null) {
        window.clearTimeout(dropperTimerRef.current);
        dropperTimerRef.current = null;
      }
    };
  }, []);

  const [activeTubeAnchor, setActiveTubeAnchor] = useState<{
    x: number;
    y: number;
    visible: boolean;
  } | null>(null);
  const [isUnknownSaltModalOpen, setIsUnknownSaltModalOpen] = useState<boolean>(false);
  const [activeUnknownSaltId, setActiveUnknownSaltId] = useState<UnknownSaltId>('mystery_x1');
  const [isUnknownSaltMode, setIsUnknownSaltMode] = useState<boolean>(false);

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
        precipitates: [],
        reagentCounts: {},
        hasEffervescence: false,
        effervescenceGas: undefined,
        carbonateConsumed: false,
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

  const handleSelectSaltTube = useCallback(
    (index: number) => {
      setSaltState((prev) => {
        const selected = prev.tubes[index] || prev.tubes[0];
        const flame = getObservedFlameEmission(selected.cation, prev.airVaneAngleDeg);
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
    },
    [isUnknownSaltMode, activeUnknownSaltId]
  );

  const handleSelectSaltPreset = useCallback(
    (preset: SaltPreset) => {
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
          precipitates: [],
          reagentCounts: {},
          hasEffervescence: false,
          effervescenceGas: undefined,
          carbonateConsumed: false,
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
    },
    [saltState.activeTubeIndex, isUnknownSaltMode]
  );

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

      const flame = getObservedFlameEmission(updatedTube.cation, prev.airVaneAngleDeg);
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
        lastReactionNote:
          prev.airVaneAngleDeg <= 15
            ? 'Luminous safety flame masks weak emissions! Open Bunsen air collar to oxidizing blue flame.'
            : prev.lastReactionNote,
      };
    });
  }, [isUnknownSaltMode]);

  const handleFlameTestComplete = useCallback(() => {
    setSaltState((prev) => ({ ...prev, isFlameTestRunning: false }));
  }, []);

  const handleWandCoated = useCallback(
    (cation: CationType, fluidColorHex: string, tubeIndex?: number) => {
      setSaltState((prev) => {
        let resolvedIndex: number | null = null;
        if (tubeIndex !== undefined && prev.tubes[tubeIndex]) {
          resolvedIndex = tubeIndex;
        } else {
          const active = prev.tubes[prev.activeTubeIndex];
          if (active && active.cation === cation && active.fluidColorHex === fluidColorHex) {
            resolvedIndex = prev.activeTubeIndex;
          } else {
            const exactIdx = prev.tubes.findIndex(
              (t) => t.cation === cation && t.fluidColorHex === fluidColorHex
            );
            if (exactIdx !== -1) {
              resolvedIndex = exactIdx;
            } else {
              const cationIdx = prev.tubes.findIndex((t) => t.cation === cation);
              resolvedIndex = cationIdx !== -1 ? cationIdx : null;
            }
          }
        }
        wandCoatedTubeIndexRef.current = resolvedIndex;
        return {
          ...prev,
          wandCoatedCation: cation,
          wandCoatedColor: fluidColorHex,
          wandCoatedTubeIndex: resolvedIndex,
          wandState: 'dipped',
        };
      });
    },
    []
  );

  const handleWandFlameIgnited = useCallback(
    (cation: CationType, tubeIndex?: number) => {
      setSaltState((prev) => {
        const newTubes = [...prev.tubes];
        let targetIndex = prev.activeTubeIndex;

        if (tubeIndex !== undefined && newTubes[tubeIndex]) {
          targetIndex = tubeIndex;
        } else if (
          wandCoatedTubeIndexRef.current !== null &&
          newTubes[wandCoatedTubeIndexRef.current]?.cation === cation
        ) {
          targetIndex = wandCoatedTubeIndexRef.current;
        } else if (
          prev.wandCoatedTubeIndex !== undefined &&
          prev.wandCoatedTubeIndex !== null &&
          newTubes[prev.wandCoatedTubeIndex]?.cation === cation
        ) {
          targetIndex = prev.wandCoatedTubeIndex;
        } else if (newTubes[prev.activeTubeIndex]?.cation !== cation) {
          const matchedIdx = newTubes.findIndex((t) => t.cation === cation);
          if (matchedIdx !== -1) {
            targetIndex = matchedIdx;
          }
        }

        const targetTube = newTubes[targetIndex] || newTubes[0];
        const updatedTargetTube = {
          ...targetTube,
          hasFlameTested: true,
          isFlameActive: true,
        };
        newTubes[targetIndex] = updatedTargetTube;

        const flame = getObservedFlameEmission(cation, prev.airVaneAngleDeg);
        const activeTubeAfterUpdate = newTubes[prev.activeTubeIndex] || updatedTargetTube;
        const masked = isUnknownSaltMode && prev.activeTubeIndex === 0;
        const protocol = buildSaltVerificationLedger(activeTubeAfterUpdate, masked);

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
    },
    [isUnknownSaltMode]
  );

  const handleAddSaltReagent = useCallback(
    (reagent: ReagentType) => {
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

      if (dropperTimerRef.current !== null) {
        window.clearTimeout(dropperTimerRef.current);
      }
      dropperTimerRef.current = window.setTimeout(() => {
        dropperTimerRef.current = null;
        setSaltState((prev) => ({ ...prev, isDropperActive: false, dropperReagent: null }));
      }, 1100);
    },
    [isUnknownSaltMode]
  );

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
        precipitates: [],
        reagentCounts: {},
        hasEffervescence: false,
        effervescenceGas: undefined,
        carbonateConsumed: false,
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
    if (dropperTimerRef.current !== null) {
      window.clearTimeout(dropperTimerRef.current);
      dropperTimerRef.current = null;
    }
    setIsUnknownSaltMode(false);
    wandCoatedTubeIndexRef.current = null;
    const freshTubes = cloneInitialTestTubes();
    const defaultFlame = FLAME_EMISSIONS['Cu2+'];
    const protocol = buildSaltVerificationLedger(freshTubes[0], false);
    audioEngine.playGlassClink();

    setSaltState((prev) => ({
      ...prev,
      activeSaltCode: 'Copper(II) Sulfate [CuSO₄]',
      activeCation: 'Cu2+',
      activeAnion: 'SO4_2-',
      activeTubeIndex: 0,
      tubes: freshTubes,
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
      wandCoatedTubeIndex: null,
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
      const nextAngle = nextMode === 'oxidizing' ? 65 : 10;
      const currentTube = prev.tubes[prev.activeTubeIndex] || prev.tubes[0];
      const flame = getObservedFlameEmission(currentTube.cation, nextAngle);
      audioEngine.playStopcockClick();
      return {
        ...prev,
        bunsenMode: nextMode,
        airVaneAngleDeg: nextAngle,
        spectroscopyWavelengthNm: currentTube.hasFlameTested ? flame.wavelengthNm : prev.spectroscopyWavelengthNm,
        flameLabel: currentTube.hasFlameTested ? flame.label : prev.flameLabel,
      };
    });
  }, []);

  const handleSetSaltBunsenMode = useCallback((mode: 'oxidizing' | 'safety') => {
    setSaltState((prev) => {
      const nextAngle = mode === 'oxidizing' ? 65 : 10;
      const currentTube = prev.tubes[prev.activeTubeIndex] || prev.tubes[0];
      const flame = getObservedFlameEmission(currentTube.cation, nextAngle);
      return {
        ...prev,
        bunsenMode: mode,
        airVaneAngleDeg: nextAngle,
        spectroscopyWavelengthNm: currentTube.hasFlameTested ? flame.wavelengthNm : prev.spectroscopyWavelengthNm,
        flameLabel: currentTube.hasFlameTested ? flame.label : prev.flameLabel,
      };
    });
  }, []);

  return {
    saltState,
    activeSaltTube,
    activeTubeAnchor,
    setActiveTubeAnchor,
    isUnknownSaltModalOpen,
    setIsUnknownSaltModalOpen,
    activeUnknownSaltId,
    setActiveUnknownSaltId,
    isUnknownSaltMode,
    isMaskedUnknownActive,
    saltProtocol,
    handleApplyUnknownSaltToLab,
    handleSelectSaltTube,
    handleSelectSaltPreset,
    handleTriggerFlameTest,
    handleFlameTestComplete,
    handleWandCoated,
    handleWandFlameIgnited,
    handleAddSaltReagent,
    handleResetSaltTube,
    handleResetSaltBench,
    handleToggleSaltReagentMode,
    handleRotateSaltAirVane,
    handleSetSaltBunsenMode,
  };
}

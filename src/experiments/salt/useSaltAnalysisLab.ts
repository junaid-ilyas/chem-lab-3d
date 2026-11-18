import { useCallback, useState } from 'react';
import { CationType, ReagentType, SaltAnalysisState } from '../../types/salt';
import {
  FLAME_EMISSIONS,
  INITIAL_SALT_LEDGER,
  INITIAL_TEST_TUBES,
  SALT_PRESETS,
  SaltPreset,
  buildSaltVerificationLedger,
  simulateReagentAddition,
} from '../../services/saltChemistry';
import { UNKNOWN_SALTS, UnknownSaltId } from '../../services/unknownSalts';
import { audioEngine } from '../../services/audioEngine';

export function useSaltAnalysisLab() {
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

  const handleSelectSaltTube = useCallback(
    (index: number) => {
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

  const handleWandFlameIgnited = useCallback(
    (cation: CationType) => {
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

      setTimeout(() => {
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
  };
}

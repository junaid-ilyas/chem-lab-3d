import { useCallback, useEffect, useState } from 'react';
import {
  BinaryMixtureId,
  DistillationApparatusMode,
  DistillationState,
  ReceiverCutId,
  UnknownDistillationId,
} from '../../types/distillation';
import {
  ApparatusModeSchema,
  BINARY_MIXTURES,
  HeaterPowerSchema,
  MixtureIdSchema,
  ReceiverCutSchema,
  RefluxRatioSchema,
  advanceDistillationPhysics,
  createInitialDistillationState,
} from '../../services/distillationChemistry';
import { UNKNOWN_DISTILLATIONS } from '../../services/unknownDistillations';
import { downloadTitrationCsv, generateDistillationCsv } from '../../services/dataExport';
import { audioEngine } from '../../services/audioEngine';

export function useDistillationLab(isActive: boolean) {
  const [distillationState, setDistillationState] = useState<DistillationState>(() =>
    createInitialDistillationState('acetone_water', 'fractional', 0.5, 50.0)
  );
  const [isUnknownDistillationMode, setIsUnknownDistillationMode] = useState<boolean>(false);
  const [activeUnknownDistId, setActiveUnknownDistId] =
    useState<UnknownDistillationId>('unknown_d1');
  const [isUnknownDistModalOpen, setIsUnknownDistModalOpen] = useState<boolean>(false);
  const [distillationAnchor, setDistillationAnchor] = useState<{
    x: number;
    y: number;
    visible: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      setDistillationState((prev) => advanceDistillationPhysics(prev, 0.2));
    }, 200);
    return () => clearInterval(interval);
  }, [isActive]);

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
          ? `Vigreux fractionating column mounted (N = 5 theoretical plates, R = ${prev.refluxRatio.toFixed(1)}).`
          : 'Simple distillation head mounted (N = 1 equilibrium stage).',
    }));
  }, []);

  const handleDistillationRefluxRatio = useCallback((ratio: number) => {
    const validRatio = RefluxRatioSchema.parse(ratio);
    audioEngine.playStopcockClick();
    setDistillationState((prev) => ({
      ...prev,
      refluxRatio: validRatio,
      lastTelemetryNote: `Reflux splitter set to R = ${validRatio.toFixed(1)} (${
        validRatio >= 6
          ? 'high purity, slower takeoff'
          : validRatio <= 1.5
            ? 'fast takeoff, lower enrichment'
            : 'balanced enrichment'
      }).`,
    }));
  }, []);

  const handleDistillationHeaterPower = useCallback((pct: number) => {
    const validPct = HeaterPowerSchema.parse(pct);
    audioEngine.playStopcockClick();
    setDistillationState((prev) => {
      if (prev.isDrySafeStop && validPct > 0) {
        return {
          ...prev,
          heaterPowerPct: 0,
          lastTelemetryNote:
            'Thermal safety interlock active (<= 6.0 mL pot heel). Reset distillation to recharge flask before heating.',
        };
      }
      return {
        ...prev,
        heaterPowerPct: validPct,
        lastTelemetryNote:
          validPct === 0
            ? 'Heating mantle turned OFF.'
            : `Heating mantle set to ${validPct}% thermal output.`,
      };
    });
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

  const handleDistillationSetWater = useCallback((on: boolean) => {
    setDistillationState((prev) => {
      if (prev.isCondenserWaterOn === on) return prev;
      return {
        ...prev,
        isCondenserWaterOn: on,
        lastTelemetryNote: on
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

  return {
    distillationState,
    isUnknownDistillationMode,
    activeUnknownDistId,
    setActiveUnknownDistId,
    isUnknownDistModalOpen,
    setIsUnknownDistModalOpen,
    distillationAnchor,
    setDistillationAnchor,
    handleDistillationSelectMixture,
    handleDistillationSelectMode,
    handleDistillationRefluxRatio,
    handleDistillationHeaterPower,
    handleDistillationToggleWater,
    handleDistillationSetWater,
    handleDistillationAddChips,
    handleDistillationSelectReceiver,
    handleDistillationReset,
    handleApplyUnknownDistillation,
    handleExportDistillationCsv,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CoolingMode,
  CrystallizationSolute,
  CrystallizationState,
} from '../../types/crystallization';
import {
  INITIAL_CRYSTALLIZATION_STATE,
  SOLUTE_PROFILES,
  calculateMaxSoluteCapacityG,
} from '../../services/crystallizationChemistry';
import { audioEngine } from '../../services/audioEngine';

export function useCrystallizationLab(isActive: boolean) {
  const filtrationTimerRef = useRef<number | null>(null);
  const [crystallizationState, setCrystallizationState] = useState<CrystallizationState>(
    INITIAL_CRYSTALLIZATION_STATE
  );
  const [isCrystallizationDossierOpen, setIsCrystallizationDossierOpen] = useState<boolean>(false);
  const [beakerAnchor, setBeakerAnchor] = useState<{
    x: number;
    y: number;
    visible: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isActive) return;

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
  }, [isActive]);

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
    const initialUndissolvedG = Number(
      Math.max(0, profile.crudeMassDefaultG - initialDissolvedG).toFixed(2)
    );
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
      isWeighedOnWatchGlass:
        prev.filtrationStatus === 'filtered' ? false : prev.isWeighedOnWatchGlass,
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

  return {
    crystallizationState,
    isCrystallizationDossierOpen,
    setIsCrystallizationDossierOpen,
    beakerAnchor,
    setBeakerAnchor,
    handleSelectCrystallizationSolute,
    handleSetCrystallizationBurner,
    handleAddCrystallizationSolvent,
    handleSetCrystallizationCooling,
    handleAddSeedCrystal,
    handleHotGravityFilter,
    handleStartVacuumFiltration,
    handleWashCrystals,
    handleWeighOnWatchGlass,
    handleResetCrystallization,
  };
}

import {
  BenchAlert,
  CrystallizationTelemetrySnapshot,
  DistillationTelemetrySnapshot,
  LabTelemetrySnapshot,
  SaltTelemetrySnapshot,
  TitrationTelemetrySnapshot,
} from '../models/copilotModels';

const SEVERITY_RANK: Record<BenchAlert['severity'], number> = {
  hazard: 3,
  warning: 2,
  info: 1,
};

function diagnoseTitration(
  snap: TitrationTelemetrySnapshot,
  isUnknownExam: boolean
): BenchAlert[] {
  const alerts: BenchAlert[] = [];

  if (!snap.isStirring && (snap.dispensedVolumeMl > 0 || snap.flowMode !== 'CLOSED')) {
    alerts.push({
      id: 'titration_stirrer_off',
      severity: 'warning',
      summary: 'Magnetic stirrer is OFF while titrant is being dispensed',
      socraticHint:
        'Without active mixing, localized pockets of excess titrant can prematurely trigger indicator flashes or skew electrode readings. What happens to concentration uniformity in the flask if the stir bar is stationary?',
      suggestedUiAction: 'Turn ON Magnetic Stirrer',
    });
  }

  if (Math.abs(snap.viewingAngleDeg) > 1.5 || !snap.isEyeLevelAligned) {
    const dir = snap.viewingAngleDeg > 0 ? 'above' : 'below';
    alerts.push({
      id: 'titration_parallax_error',
      severity: 'warning',
      summary: `Burette meniscus parallax offset (${snap.viewingAngleDeg.toFixed(1)}° ${dir} eye level)`,
      socraticHint:
        `Your meniscus viewing angle is tilted ${Math.abs(snap.viewingAngleDeg).toFixed(1)}° ${dir} eye level (apparent reading ${snap.apparentVolumeMl.toFixed(2)} mL). When reading a burette from ${dir} the meniscus, does the apparent volume read systematically high or low?`,
      suggestedUiAction: 'Align Meniscus Zoom to 0.0° eye level',
    });
  }

  // Indicator mismatch checks
  if (snap.indicator === 'starch') {
    alerts.push({
      id: 'titration_indicator_starch_mismatch',
      severity: 'warning',
      summary: 'Starch is an iodometric redox indicator, not an acid-base pH indicator',
      socraticHint:
        'Starch detects free triiodide (I3-) rather than H+ activity, so it will not report an acid-base equivalence point cleanly. Which pH indicator transitions through your expected equivalence pH?',
      suggestedUiAction: 'Switch to Phenolphthalein or Bromothymol Blue',
    });
  } else if (!isUnknownExam && snap.acidType) {
    const isRedox = snap.acidType === 'redox_oxalate';
    const isWeak = snap.acidType === 'acetic_acid' || snap.acidType === 'weak';

    if (isRedox && snap.indicator !== 'kmno4') {
      alerts.push({
        id: 'titration_indicator_redox_mismatch',
        severity: 'hazard',
        summary: 'Acid-base indicator selected for KMnO4 / H2C2O4 redox titration',
        socraticHint:
          'Permanganate oxidation of oxalic acid runs in strongly acidic H2SO4 medium (pH stays near 1), so a pH indicator will never switch at equivalence. Why is KMnO4 itself able to act as a self-indicator here?',
        suggestedUiAction: 'Select KMnO4 Self-Indication',
      });
    } else if (!isRedox && snap.indicator === 'kmno4') {
      alerts.push({
        id: 'titration_indicator_kmno4_acidbase_mismatch',
        severity: 'warning',
        summary: 'KMnO4 self-indication selected for an acid-base titration',
        socraticHint:
          'KMnO4 self-indication applies to permanganate redox titrations rather than NaOH acid-base neutralization. Which acid-base indicator matches the equivalence pH of your analyte?',
        suggestedUiAction: 'Select Phenolphthalein or Bromothymol Blue',
      });
    } else if (isWeak && snap.indicator === 'methyl_orange') {
      alerts.push({
        id: 'titration_indicator_weak_acid_methyl_orange',
        severity: 'warning',
        summary: 'Methyl Orange (pH 3.1–4.4) mismatches weak-acid basic equivalence (~pH 8.6)',
        socraticHint:
          'Hydrolysis of the conjugate base acetate shifts the equivalence pH into the basic region (~pH 8.6). What happens if your indicator finishes changing color below pH 4.4?',
        suggestedUiAction: 'Switch indicator to Phenolphthalein',
      });
    } else if (isWeak && snap.indicator === 'bromothymol_blue') {
      alerts.push({
        id: 'titration_indicator_weak_acid_btb',
        severity: 'info',
        summary: 'Bromothymol Blue transitions slightly early for weak-acid equivalence (~pH 8.6)',
        socraticHint:
          'Bromothymol blue centers around pH 7.0, slightly below the basic equivalence pH of a weak acid titrated with NaOH. How does that slight offset affect your recorded endpoint volume?',
      });
    }
  }

  const nearJump =
    snap.currentPh !== undefined
      ? snap.currentPh >= 5.0 && snap.currentPh <= 9.8
      : snap.dispensedVolumeMl >= 15.0;

  if (snap.flowMode === 'STREAM' && nearJump) {
    alerts.push({
      id: 'titration_stream_near_endpoint',
      severity: 'warning',
      summary: 'Continuous STREAM flow active while approaching the equivalence cliff',
      socraticHint:
        'In the steep equivalence region, a single excess drop can swing pH by several units. Why should you shift from STREAM to DROPWISE or hanging half-drop delivery before the color persists?',
      suggestedUiAction: 'Switch Stopcock to DROPWISE',
    });
  }

  return alerts;
}

function diagnoseSalt(
  snap: SaltTelemetrySnapshot,
  _isUnknownExam: boolean
): BenchAlert[] {
  const alerts: BenchAlert[] = [];

  if (snap.bunsenMode === 'safety' || (snap.airVaneAngleDeg !== undefined && snap.airVaneAngleDeg <= 15)) {
    alerts.push({
      id: 'salt_bunsen_safety_flame',
      severity: 'warning',
      summary: 'Bunsen burner is on luminous yellow safety flame (air collar closed)',
      socraticHint:
        'A closed air collar creates incandescent carbon soot that masks weak cation emission lines such as lilac K+ or subtle green flares. What happens to flame temperature and background color when you open the air collar to an oxidizing blue flame?',
      suggestedUiAction: 'Open Bunsen Air Vane to Oxidizing Blue Flame',
    });
  } else if (snap.bunsenMode === 'off') {
    alerts.push({
      id: 'salt_bunsen_off',
      severity: 'info',
      summary: 'Bunsen burner is OFF',
      socraticHint:
        'You will need a clean oxidizing blue flame to excite atomic valence electrons for flame spectroscopy. Have you ignited and tuned the burner before testing your wire loop?',
    });
  }

  if (snap.hasFlameTested && snap.addedReagents.length === 0) {
    alerts.push({
      id: 'salt_wet_confirmatory_pending',
      severity: 'info',
      summary: 'Flame test recorded, but no wet confirmatory reagents added yet',
      socraticHint:
        'Flame emission narrows candidate cations, but several cations show no flame color and flame tests never identify the anion. Which wet reagent (NaOH, NH4OH, Dil. HCl, BaCl2, or AgNO3) will test your next hypothesis?',
    });
  }

  return alerts;
}

function diagnoseCrystallization(
  snap: CrystallizationTelemetrySnapshot,
  isUnknownExam: boolean
): BenchAlert[] {
  const alerts: BenchAlert[] = [];

  if (!isUnknownExam && snap.solute === 'potassium_alum' && snap.temperatureC >= 92.5) {
    alerts.push({
      id: 'cryst_alum_thermal_melt',
      severity: 'hazard',
      summary: `Temperature (${snap.temperatureC.toFixed(1)} °C) exceeds alum dehydration/melt threshold (92.5 °C)`,
      socraticHint:
        'Potassium alum dodecahydrate melts in its own water of crystallization above 92.5 °C, risking dehydration rather than clean solution recrystallization. How should you adjust the burner power to keep dissolution controlled?',
      suggestedUiAction: 'Lower Burner to LOW or OFF',
    });
  }

  if (
    !snap.isHotFiltered &&
    snap.undissolvedSoluteG > 0.3 &&
    snap.temperatureC < 80 &&
    snap.coolingMode !== 'none'
  ) {
    alerts.push({
      id: 'cryst_cooling_before_dissolution',
      severity: 'warning',
      summary: `Cooling started with ${snap.undissolvedSoluteG.toFixed(2)} g of crude solute still undissolved`,
      socraticHint:
        'Cooling before complete dissolution leaves crude solid mixed with insoluble impurities instead of letting pure crystals form from solution. What should you verify at elevated temperature before beginning cooling?',
      suggestedUiAction: 'Heat to dissolve remaining solute first',
    });
  }

  if (
    !snap.isHotFiltered &&
    snap.undissolvedSoluteG > 0.5 &&
    snap.temperatureC >= 80
  ) {
    alerts.push({
      id: 'cryst_premature_hot_filter_risk',
      severity: 'warning',
      summary: `${snap.undissolvedSoluteG.toFixed(2)} g of solute remains undissolved at ${snap.temperatureC.toFixed(1)} °C`,
      socraticHint:
        'Running hot gravity filtration while target solute is still undissolved traps your product on the filter paper alongside insoluble grit. Should you add a small increment of solvent or continue heating before filtering?',
    });
  }

  if (snap.solventVolumeMl < 17 && snap.temperatureC > 85) {
    alerts.push({
      id: 'cryst_low_solvent_boiloff',
      severity: 'warning',
      summary: `Solvent volume dropped to ${snap.solventVolumeMl.toFixed(1)} mL from boil-off`,
      socraticHint:
        'Over-boiling concentrates the mother liquor and can push soluble impurities past their own solubility limit on cooling, causing co-crystallization. How can you restore a safe minimum solvent volume without losing yield?',
      suggestedUiAction: 'Add small aliquot of solvent / reduce burner',
    });
  }

  if (snap.coolingMode === 'ice_bath' && snap.temperatureC > 50 && snap.crystallizedMassG < 0.2) {
    alerts.push({
      id: 'cryst_rapid_quench_warning',
      severity: 'info',
      summary: 'Direct ice-bath quenching from high temperature risks impurity occlusion',
      socraticHint:
        'Quenching a hot saturated solution straight into ice drives sudden supersaturation, trapping mother liquor inside tiny imperfect crystals. Why is slow bench cooling to room temperature before chilling on ice better for purity?',
    });
  }

  if (snap.filtrationStatus === 'filtered' && !snap.hasColdWash) {
    alerts.push({
      id: 'cryst_cold_wash_pending',
      severity: 'info',
      summary: 'Vacuum-filtered crystals have not been washed with ice-cold solvent yet',
      socraticHint:
        'Mother liquor containing dissolved impurities still coats the crystal surfaces after filtration. Why must the wash solvent be ice-cold rather than warm?',
      suggestedUiAction: 'Perform Ice-Cold Solvent Wash',
    });
  }

  return alerts;
}

function diagnoseDistillation(
  snap: DistillationTelemetrySnapshot,
  isUnknownExam: boolean
): BenchAlert[] {
  const alerts: BenchAlert[] = [];

  if (!snap.isCondenserWaterOn && (snap.heaterPowerPct > 0 || snap.potTempC > 45)) {
    alerts.push({
      id: 'dist_condenser_water_off',
      severity: 'hazard',
      summary: 'Condenser cooling water is OFF while flask is heated',
      socraticHint:
        'Without counter-current cooling water in the Liebig condenser jacket, overhead vapor escapes uncondensed—reducing recovery and creating a fume hazard. What must you turn ON before boiling begins?',
      suggestedUiAction: 'Turn ON Condenser Water',
    });
  }

  if (!snap.hasBoilingChips && (snap.heaterPowerPct > 0 || snap.potTempC > 45)) {
    alerts.push({
      id: 'dist_missing_boiling_chips',
      severity: 'hazard',
      summary: 'No boiling chips added to the round-bottom boiling flask',
      socraticHint:
        'Smooth borosilicate glass lacks nucleation sites, allowing liquid to superheat and erupt violently (bumping) into the column. How do porous porcelain chips stabilize boiling?',
      suggestedUiAction: 'Add Porcelain Boiling Chips',
    });
  }

  if (snap.uncondensedVaporLossMl > 0.2) {
    alerts.push({
      id: 'dist_vapor_loss',
      severity: 'warning',
      summary: `Uncondensed vapor loss detected (${snap.uncondensedVaporLossMl.toFixed(1)} mL lost)`,
      socraticHint:
        'Distillate mass is escaping as vapor instead of condensing into your receiving flask. Check your condenser water flow and heating rate—how does excessive boil-up rate overwhelm condensation?',
    });
  }

  if (snap.bumpingEvents > 0) {
    alerts.push({
      id: 'dist_bumping_events',
      severity: 'warning',
      summary: `${snap.bumpingEvents} boiling bump event${snap.bumpingEvents === 1 ? '' : 's'} recorded`,
      socraticHint:
        'Bumping splashes liquid droplets upward and contaminates the overhead vapor fraction. Aside from boiling chips, how does moderating mantle power keep the vapor front steady?',
    });
  }

  if (
    !isUnknownExam &&
    snap.distillationMode === 'simple' &&
    (snap.mixtureId === 'ethanol_water' ||
      snap.mixtureId === 'methanol_water' ||
      snap.mixtureId === 'hexane_toluene')
  ) {
    alerts.push({
      id: 'dist_simple_column_limitation',
      severity: 'info',
      summary: 'Simple distillation (N = 1 stage) gives broad overlap for this binary system',
      socraticHint:
        'With only a single vaporization-condensation stage, components with closer boiling points co-distill across a wide ramp. How would mounting the Vigreux fractionating column (N = 5 stages) change the head-temperature plateau?',
      suggestedUiAction: 'Switch to Fractional Column (N = 5)',
    });
  }

  if (
    !isUnknownExam &&
    snap.distillationMode === 'fractional' &&
    snap.mixtureId === 'ethanol_water' &&
    snap.refluxRatio < 3.0
  ) {
    alerts.push({
      id: 'dist_low_reflux_azeotrope',
      severity: 'info',
      summary: `Low reflux ratio (R = ${snap.refluxRatio.toFixed(1)}) limits enrichment near the azeotrope`,
      socraticHint:
        'Increasing reflux ratio returns more condensed liquid down the Vigreux column for vapor-liquid contact. Why does higher reflux improve heart-cut purity even though a minimum-boiling azeotrope still caps composition?',
    });
  }

  return alerts;
}

/**
 * Pure deterministic rule engine inspecting live lab bench telemetry.
 * Produces prioritized hazard/warning/info alerts with Socratic hints.
 */
export function diagnoseBenchState(
  snapshot: LabTelemetrySnapshot | undefined,
  isUnknownExam: boolean
): BenchAlert[] {
  if (!snapshot) return [];

  const alerts: BenchAlert[] = [];

  if (!snapshot.isRigReady && snapshot.missingApparatusNames.length > 0) {
    const missingList = snapshot.missingApparatusNames.slice(0, 3).join(', ');
    const remaining = snapshot.missingApparatusNames.length - 3;
    const suffix = remaining > 0 ? ` (+${remaining} more)` : '';
    alerts.push({
      id: 'rig_incomplete',
      severity: 'warning',
      summary: `Apparatus rig incomplete (${snapshot.missingApparatusNames.length} required piece${
        snapshot.missingApparatusNames.length === 1 ? '' : 's'
      } missing)`,
      socraticHint:
        `Your 3D bench is still missing ${missingList}${suffix}. Which prerequisite piece must be mounted first in the apparatus sequence before running measurements?`,
      suggestedUiAction: 'Open Apparatus Builder or auto-assemble rig',
    });
  }

  switch (snapshot.experiment) {
    case 'titration':
      alerts.push(...diagnoseTitration(snapshot, isUnknownExam));
      break;
    case 'salt':
      alerts.push(...diagnoseSalt(snapshot, isUnknownExam));
      break;
    case 'crystallization':
      alerts.push(...diagnoseCrystallization(snapshot, isUnknownExam));
      break;
    case 'distillation':
      alerts.push(...diagnoseDistillation(snapshot, isUnknownExam));
      break;
  }

  return alerts
    .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity])
    .slice(0, 5);
}

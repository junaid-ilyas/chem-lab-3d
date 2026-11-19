/**
 * Laboratory Data Export Service
 * Generates standardized CSV datasets of titration experimental runs
 * for post-lab statistical analysis in Excel, Python, or OriginLab.
 */

export interface TitrationDataPoint {
  volumeMl: number;
  ph: number;
  derivativeDphDv?: number;
  flowMode: string;
  isStirring: boolean;
  timestamp: string;
}

export interface TitrationExportMetadata {
  experimentTitle: string;
  sampleName: string;
  acidType: string;
  analyteVolumeMl: number;
  analyteConcentrationM: number | string;
  titrantConcentrationM: number;
  indicator: string;
  finalDispensedVolumeMl: number;
  equivalenceVolumeMl: number;
  isUnknownMode: boolean;
  date: string;
}

/**
 * Computes numerical first derivative dpH/dV across consecutive volume steps
 */
export function calculateFirstDerivativeSeries(
  dataPoints: Array<{ volumeMl: number; ph: number }>
): Array<{ volumeMl: number; ph: number; derivativeDphDv: number }> {
  if (dataPoints.length < 2) {
    return dataPoints.map((pt) => ({ ...pt, derivativeDphDv: 0 }));
  }

  return dataPoints.map((pt, idx) => {
    if (idx === 0) {
      const next = dataPoints[1];
      const dv = next.volumeMl - pt.volumeMl;
      const dph = next.ph - pt.ph;
      return { ...pt, derivativeDphDv: dv > 0.001 ? Math.max(0, dph / dv) : 0 };
    }
    if (idx === dataPoints.length - 1) {
      const prev = dataPoints[idx - 1];
      const dv = pt.volumeMl - prev.volumeMl;
      const dph = pt.ph - prev.ph;
      return { ...pt, derivativeDphDv: dv > 0.001 ? Math.max(0, dph / dv) : 0 };
    }

    // Central difference method for smooth numerical gradient
    const prev = dataPoints[idx - 1];
    const next = dataPoints[idx + 1];
    const dv = next.volumeMl - prev.volumeMl;
    const dph = next.ph - prev.ph;
    return { ...pt, derivativeDphDv: dv > 0.001 ? Math.max(0, dph / dv) : 0 };
  });
}

/**
 * Neutralizes spreadsheet formula-injection prefixes (=, +, -, @, \t, \r)
 * by prepending a single quote so Excel/Sheets treat the cell as plain text.
 */
export function sanitizeExportCell(raw: string | number): string {
  const str = String(raw);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

/**
 * Builds formatted CSV string
 */
export function generateTitrationCsv(
  metadata: TitrationExportMetadata,
  dataPoints: Array<{ volumeMl: number; ph: number; derivativeDphDv?: number }>
): string {
  const lines: string[] = [];

  // Header metadata block
  lines.push('# ========================================================');
  lines.push('# CHEMLAB 03 - VIRTUAL ANALYTICAL CHEMISTRY SUITE');
  lines.push('# SIMULATED TITRATION MODEL OUTPUT - NOT INSTRUMENT MEASUREMENTS');
  lines.push('# ========================================================');
  lines.push(`# Experiment: ${sanitizeExportCell(metadata.experimentTitle)}`);
  lines.push(`# Sample: ${sanitizeExportCell(metadata.sampleName)}`);
  lines.push(`# Analyte Aliquot: ${metadata.analyteVolumeMl.toFixed(2)} mL of ${sanitizeExportCell(metadata.acidType)}`);
  lines.push(`# Analyte Molarity: ${sanitizeExportCell(metadata.analyteConcentrationM)} M`);
  lines.push(`# Titrant: ${metadata.titrantConcentrationM.toFixed(3)} M NaOH`);
  lines.push(`# Indicator: ${sanitizeExportCell(metadata.indicator)}`);
  lines.push(`# Final Burette Reading: ${metadata.finalDispensedVolumeMl.toFixed(2)} mL`);
  lines.push(`# Theoretical Equivalence: ${metadata.equivalenceVolumeMl.toFixed(2)} mL`);
  lines.push('# pH model: charge balance and equilibrium with Davies activity correction at 25 C');
  lines.push('# Davies activity correction is intended here for ionic strength <= 0.5 mol/L');
  lines.push(`# Mode: ${metadata.isUnknownMode ? 'Unknown Practical Examination' : 'Guided Analytical Practice'}`);
  lines.push(`# Timestamp: ${sanitizeExportCell(metadata.date)}`);
  lines.push('# ========================================================');
  lines.push('');

  // Column Headers
  lines.push('Index,Volume_Dispensed_mL,pH,dpH_dV_Derivative,Equivalence_Flag');

  // Compute derivatives
  const withDerivatives = calculateFirstDerivativeSeries(dataPoints);

  withDerivatives.forEach((row, i) => {
    const isNearEq = Math.abs(row.volumeMl - metadata.equivalenceVolumeMl) <= 0.15;
    lines.push(
      `${i + 1},${row.volumeMl.toFixed(2)},${row.ph.toFixed(2)},${row.derivativeDphDv.toFixed(3)},${
        isNearEq ? 'EQUIVALENCE' : 'BASE'
      }`
    );
  });

  return lines.join('\n');
}

/**
 * Triggers a browser file download of the CSV
 */
export function downloadTitrationCsv(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface CrystallizationReportData {
  soluteName: string;
  formula: string;
  crystalHabit: string;
  crudeMassG: number;
  solventVolumeMl: number;
  effectiveFinalTempC: number;
  coolingMode: string;
  hasSeedCrystal: boolean;
  isHotFiltered: boolean;
  hasColdWash: boolean;
  isWeighedOnWatchGlass: boolean;
  hotFilterLossG: number;
  theoreticalMaxCrystalsG: number;
  theoreticalMaxRecoveryPct: number;
  actualMassG: number;
  actualRecoveryPct: number;
  unrecoverableInSolventG: number;
  purityPct: number;
  grade: string;
  crystalHabitRating: string;
  meltingPointPureC: number;
  meltingPointObservedC: number;
  feedback: string[];
  integrityScore: number;
}

export function generateCrystallizationReportTxt(data: CrystallizationReportData): string {
  const lines: string[] = [
    '====================================================================',
    'CHEMLAB 03 - CERTIFICATE OF ANALYSIS // RECRYSTALLIZATION DOSSIER',
    '====================================================================',
    `Generated:                 ${new Date().toISOString()}`,
    `Solute System:             ${data.soluteName} (${data.formula})`,
    `Expected Crystal Habit:    ${data.crystalHabit}`,
    `Crystallographic Rating:   ${data.crystalHabitRating} [Grade: ${data.grade}]`,
    `Technique Integrity Score: ${data.integrityScore}/100`,
    '',
    '--- PROCESS PARAMETERS ---',
    `Cooling Regime:            ${data.coolingMode}`,
    `Seed Crystal Introduced:   ${data.hasSeedCrystal ? 'Yes' : 'No'}`,
    `Hot Gravity Filtration:    ${data.isHotFiltered ? 'Completed' : 'Skipped'}`,
    `0°C Cold Solvent Wash:     ${data.hasColdWash ? 'Completed' : 'Skipped'}`,
    `Watch Glass Balance:       ${data.isWeighedOnWatchGlass ? 'Weighed' : 'Not yet weighed'}`,
    `Lowest Cooling Temp:       ${data.effectiveFinalTempC.toFixed(1)} °C`,
    `Final Solvent Volume:      ${data.solventVolumeMl.toFixed(1)} mL H₂O`,
    '',
    '--- QUANTITATIVE GRAVIMETRIC BALANCE ---',
    `Initial Crude Charge:      ${data.crudeMassG.toFixed(2)} g`,
    `Theoretical Max Yield:     ${data.theoreticalMaxCrystalsG.toFixed(2)} g (${data.theoreticalMaxRecoveryPct.toFixed(1)}%)`,
    `Actual Recovered Crystals: ${data.actualMassG.toFixed(2)} g (${data.actualRecoveryPct.toFixed(1)}%)`,
    `Retained in Mother Liquor: ${data.unrecoverableInSolventG.toFixed(2)} g`,
  ];

  if (data.hotFilterLossG > 0.1) {
    lines.push(`Premature Hot Filter Loss: -${data.hotFilterLossG.toFixed(2)} g`);
  }

  lines.push(
    '',
    '--- THERMAL PURITY VERIFICATION ---',
    `Calculated Product Purity: ${data.purityPct.toFixed(1)}%`,
    `Literature Pure MP:        ${data.meltingPointPureC.toFixed(1)} °C`,
    `Observed Sample MP:        ${data.meltingPointObservedC.toFixed(1)} °C`,
    '',
    '--- ANALYTICAL TECHNIQUE AUDIT ---',
    ...data.feedback.map((item) => `* ${item}`),
    '===================================================================='
  );

  return lines.join('\n');
}

export function downloadTextReport(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface SaltForensicReportData {
  sampleCode: string;
  sampleTitle: string;
  trueSaltName: string;
  trueFormula: string;
  submittedCation: string;
  submittedAnion: string;
  submittedFlameColor: string;
  cationCorrect: boolean;
  anionCorrect: boolean;
  flameCorrect: boolean;
  score: number;
  grade: string;
  passed: boolean;
  feedback: string;
  techniqueAnalysis: string;
  chemicalEquations: string[];
}

export function generateSaltForensicReportTxt(data: SaltForensicReportData): string {
  const lines: string[] = [
    '====================================================================',
    'CHEMLAB 02 - FORENSIC INORGANIC SALT IDENTIFICATION REPORT',
    '====================================================================',
    `Generated:              ${new Date().toISOString()}`,
    `Sample Specimen:        ${data.sampleCode} (${data.sampleTitle})`,
    `Final Designation:      ${data.grade}`,
    `Composite Exam Score:   ${data.score}/100 [${data.passed ? 'PASSED' : 'REVIEW REQUIRED'}]`,
    '',
    '--- RUBRIC BREAKDOWN (45 / 45 / 10) ---',
    `1. Cation (45 pts):     ${data.submittedCation} -> ${data.cationCorrect ? 'VERIFIED (45/45)' : 'INCORRECT (0/45)'}`,
    `2. Anion (45 pts):      ${data.submittedAnion} -> ${data.anionCorrect ? 'VERIFIED (45/45)' : 'INCORRECT (0/45)'}`,
    `3. Flame Line (10 pts): ${data.submittedFlameColor} -> ${data.flameCorrect ? 'ACCURATE (10/10)' : 'DEVIATION (0/10)'}`,
    '',
    '--- TRUE CHEMICAL FORMULATION ---',
    `Compound Identity:      ${data.trueSaltName} (${data.trueFormula})`,
    '',
    '--- CONFIRMATORY IONIC EQUATIONS ---',
    ...data.chemicalEquations.map((eq) => `* ${eq}`),
    '',
    '--- EXAMINER FEEDBACK ---',
    data.feedback,
    data.techniqueAnalysis,
    '====================================================================',
  ];

  return lines.join('\n');
}

export interface DistillationCsvRow {
  distilledMl: number;
  potTempC: number;
  headTempC: number;
  vaporMoleFrac: number;
  potMoleFrac: number;
  activeCut: string;
}

export function generateDistillationCsv(
  mixtureName: string,
  apparatusMode: string,
  isUnknownMode: boolean,
  rows: DistillationCsvRow[]
): string {
  const safeMix = sanitizeExportCell(isUnknownMode ? 'UNKNOWN SPECIMEN' : mixtureName);
  const safeMode = sanitizeExportCell(apparatusMode.toUpperCase());
  const lines: string[] = [
    '# ========================================================',
    '# CHEMLAB 04 - VAPOR-LIQUID EQUILIBRIUM DISTILLATION DATASET',
    '# ========================================================',
    `# Feed Mixture: ${safeMix}`,
    `# Column Mode:  ${safeMode}`,
    `# Timestamp:    ${new Date().toISOString()}`,
    '# ========================================================',
    '',
    'Index,Distilled_mL,Pot_Temp_C,Head_Temp_C,Vapor_Mole_Frac,Pot_Mole_Frac,Receiver_Cut',
  ];

  rows.forEach((r, idx) => {
    const xVal = isUnknownMode ? 'MASKED' : r.potMoleFrac.toFixed(4);
    const yVal = isUnknownMode ? 'MASKED' : r.vaporMoleFrac.toFixed(4);
    lines.push(
      `${idx + 1},${r.distilledMl.toFixed(2)},${r.potTempC.toFixed(2)},${r.headTempC.toFixed(2)},${yVal},${xVal},${sanitizeExportCell(r.activeCut)}`
    );
  });

  return lines.join('\n');
}

export interface DistillationForensicReportInput {
  sampleCode: string;
  sampleTitle: string;
  guessedMixtureName: string;
  guessedVolatilePct: number;
  evaluation: {
    score: number;
    grade: string;
    passed: boolean;
    systemCorrect: boolean;
    compositionErrorPct: number;
    compositionPoints: number;
    separationPoints: number;
    heartPurityPct: number;
    heartVolumeMl: number;
    feedback: string;
    techniqueAudit: string;
    trueMixtureName: string;
    trueInitialVolatilePct: number;
  };
  state: {
    apparatusMode: string;
    totalDistilledMl: number;
    uncondensedVaporLossMl: number;
    bumpingEvents: number;
  };
}

export function generateDistillationReportTxt(input: DistillationForensicReportInput): string {
  const ev = input.evaluation;
  const lines: string[] = [
    '====================================================================',
    'CHEMLAB 04 - DISTILLATION & VLE SEPARATION FORENSIC REPORT',
    '====================================================================',
    `Generated:              ${new Date().toISOString()}`,
    `Specimen:               ${sanitizeExportCell(input.sampleCode)} (${sanitizeExportCell(input.sampleTitle)})`,
    `Final Designation:      ${ev.grade}`,
    `Composite Score:        ${ev.score}/100 [${ev.passed ? 'PASSED' : 'REVIEW REQUIRED'}]`,
    '',
    '--- RUBRIC BREAKDOWN (40 / 35 / 25) ---',
    `1. Binary Pair (40pt):  Submitted ${sanitizeExportCell(input.guessedMixtureName)} -> ${ev.systemCorrect ? 'VERIFIED (40/40)' : 'INCORRECT (0/40)'}`,
    `2. Feed mol% (35pt):    Submitted ${input.guessedVolatilePct.toFixed(1)}% (Error ${ev.compositionErrorPct.toFixed(1)}%) -> ${ev.compositionPoints}/35`,
    `3. Heart Purity (25pt): ${ev.heartVolumeMl.toFixed(1)} mL @ ${ev.heartPurityPct.toFixed(1)}% -> ${ev.separationPoints}/25`,
    '',
    '--- TRUE FORMULATION & TELEMETRY ---',
    `True Binary Mixture:    ${ev.trueMixtureName} (${ev.trueInitialVolatilePct}% volatile)`,
    `Apparatus Mode:         ${input.state.apparatusMode}`,
    `Total Distilled:        ${input.state.totalDistilledMl.toFixed(2)} mL`,
    `Uncondensed Vapor Loss: ${input.state.uncondensedVaporLossMl.toFixed(2)} mL`,
    `Bumping Events:         ${input.state.bumpingEvents}`,
    '',
    '--- EXAMINER AUDIT ---',
    ev.feedback,
    ev.techniqueAudit,
    '====================================================================',
  ];

  return lines.join('\n');
}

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
  lines.push(`# Experiment: ${metadata.experimentTitle}`);
  lines.push(`# Sample: ${metadata.sampleName}`);
  lines.push(`# Analyte Aliquot: ${metadata.analyteVolumeMl.toFixed(2)} mL of ${metadata.acidType}`);
  lines.push(`# Analyte Molarity: ${metadata.analyteConcentrationM} M`);
  lines.push(`# Titrant: ${metadata.titrantConcentrationM.toFixed(3)} M NaOH`);
  lines.push(`# Indicator: ${metadata.indicator}`);
  lines.push(`# Final Burette Reading: ${metadata.finalDispensedVolumeMl.toFixed(2)} mL`);
  lines.push(`# Theoretical Equivalence: ${metadata.equivalenceVolumeMl.toFixed(2)} mL`);
  lines.push('# pH model: charge balance and equilibrium with Davies activity correction at 25 C');
  lines.push('# Davies activity correction is intended here for ionic strength <= 0.5 mol/L');
  lines.push(`# Mode: ${metadata.isUnknownMode ? 'Unknown Practical Examination' : 'Guided Analytical Practice'}`);
  lines.push(`# Timestamp: ${metadata.date}`);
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

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TitrationExportMetadata,
  calculateFirstDerivativeSeries,
  generateDistillationCsv,
  generateTitrationCsv,
  sanitizeExportCell,
} from './dataExport';

describe('dataExport formula-injection sanitization', () => {
  it('neutralizes dangerous spreadsheet formula prefixes (=, +, -, @, \\t, \\r)', () => {
    assert.equal(sanitizeExportCell('=SUM(A1)'), "'=SUM(A1)");
    assert.equal(sanitizeExportCell('+cmd'), "'+cmd");
    assert.equal(sanitizeExportCell('-1+1'), "'-1+1");
    assert.equal(sanitizeExportCell('@eval'), "'@eval");
    assert.equal(sanitizeExportCell('\t=1+1'), "'\t=1+1");
    assert.equal(sanitizeExportCell('\r+2'), "'\r+2");
  });

  it('leaves benign strings and non-negative numeric values untouched', () => {
    assert.equal(sanitizeExportCell('Acetone - Water'), 'Acetone - Water');
    assert.equal(sanitizeExportCell('forerun'), 'forerun');
    assert.equal(sanitizeExportCell(25.0), '25');
  });
});

describe('dataExport CSV generation', () => {
  it('computes first derivative series and generates titration CSV with equivalence flags and sanitization', () => {
    const points = [
      { volumeMl: 0.0, ph: 1.1 },
      { volumeMl: 24.9, ph: 3.8 },
      { volumeMl: 25.0, ph: 7.0 },
      { volumeMl: 25.1, ph: 10.2 },
    ];

    const derivs = calculateFirstDerivativeSeries(points);
    assert.equal(derivs.length, 4);
    assert.ok(derivs[2].derivativeDphDv > 20, 'Equivalence point should have a sharp dpH/dV peak');

    const single = calculateFirstDerivativeSeries([{ volumeMl: 0, ph: 7 }]);
    assert.equal(single[0].derivativeDphDv, 0);

    const metadata: TitrationExportMetadata = {
      experimentTitle: '=SUM(A1)',
      sampleName: '+cmd',
      acidType: '-1+1',
      analyteVolumeMl: 25.0,
      analyteConcentrationM: '@eval',
      titrantConcentrationM: 0.1,
      indicator: '=HYPERLINK("http://evil")',
      finalDispensedVolumeMl: 25.1,
      equivalenceVolumeMl: 25.0,
      isUnknownMode: false,
      date: '2026-11-19',
    };

    const csv = generateTitrationCsv(metadata, points);
    assert.match(csv, /^# Experiment: '=SUM\(A1\)$/m);
    assert.match(csv, /^# Sample: '\+cmd$/m);
    assert.match(csv, /^# Analyte Aliquot: 25\.00 mL of '-1\+1$/m);
    assert.match(csv, /^# Analyte Molarity: '@eval M$/m);
    assert.match(csv, /^# Indicator: '=HYPERLINK\("http:\/\/evil"\)$/m);
    assert.match(csv, /^Index,Volume_Dispensed_mL,pH,dpH_dV_Derivative,Equivalence_Flag$/m);
    assert.match(csv, /^1,0\.00,1\.10,.*,BASE$/m);
    assert.match(csv, /^3,25\.00,7\.00,.*,EQUIVALENCE$/m);
  });

  it('generates distillation CSV with formula-injection sanitization and unknown-mode masking', () => {
    const rows = [
      {
        distilledMl: 2.5,
        potTempC: 62.4,
        headTempC: 56.2,
        vaporMoleFrac: 0.9412,
        potMoleFrac: 0.481,
        activeCut: '=SUM(A1)',
      },
      {
        distilledMl: 8.0,
        potTempC: 68.1,
        headTempC: 57.5,
        vaporMoleFrac: 0.9105,
        potMoleFrac: 0.365,
        activeCut: '+cmd',
      },
      {
        distilledMl: 14.0,
        potTempC: 80.3,
        headTempC: 72.0,
        vaporMoleFrac: 0.65,
        potMoleFrac: 0.19,
        activeCut: '-1+1',
      },
      {
        distilledMl: 20.0,
        potTempC: 94.0,
        headTempC: 90.2,
        vaporMoleFrac: 0.25,
        potMoleFrac: 0.05,
        activeCut: '@eval',
      },
    ];

    const guidedCsv = generateDistillationCsv('=CMD()', '+fractional', false, rows);
    assert.match(guidedCsv, /^# Feed Mixture: '=CMD\(\)$/m);
    assert.match(guidedCsv, /^# Column Mode:  '\+FRACTIONAL$/m);
    assert.match(guidedCsv, /^1,2\.50,62\.40,56\.20,0\.9412,0\.4810,'=SUM\(A1\)$/m);
    assert.match(guidedCsv, /^2,8\.00,68\.10,57\.50,0\.9105,0\.3650,'\+cmd$/m);
    assert.match(guidedCsv, /^3,14\.00,80\.30,72\.00,0\.6500,0\.1900,'-1\+1$/m);
    assert.match(guidedCsv, /^4,20\.00,94\.00,90\.20,0\.2500,0\.0500,'@eval$/m);

    const unknownCsv = generateDistillationCsv('Acetone - Water', 'fractional', true, [rows[0]]);
    assert.match(unknownCsv, /^# Feed Mixture: UNKNOWN SPECIMEN$/m);
    assert.match(unknownCsv, /^1,2\.50,62\.40,56\.20,MASKED,MASKED,'=SUM\(A1\)$/m);
  });
});

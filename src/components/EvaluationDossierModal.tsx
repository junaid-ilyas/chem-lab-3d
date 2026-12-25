import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertTriangle, Sparkles, BookOpen, ShieldCheck, Download } from 'lucide-react';
import { AIReportData, TitrationState } from '../types/lab';
import {
  ACID_PROFILES,
  calculateEquivalenceVolume,
  calculateTitrationPh,
  getIndicatorColor,
  INDICATOR_PROFILES,
} from '../services/chemistryKinetics';
import { ModalDialog } from './ModalDialog';

interface EvaluationDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  titrationState: TitrationState;
  integrityScore: number;
}

export const EvaluationDossierModal: React.FC<EvaluationDossierModalProps> = ({
  isOpen,
  onClose,
  titrationState,
  integrityScore,
}) => {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AIReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setLoading(true);
    setError(null);

    const currentPh = calculateTitrationPh(
      titrationState.dispensedVolume,
      titrationState.acidVolume,
      titrationState.acidConcentration,
      titrationState.baseConcentration,
      titrationState.acidType
    );

    const acidProfile = ACID_PROFILES[titrationState.acidType] || ACID_PROFILES.hydrochloric_acid;
    const isRedox = titrationState.acidType === 'redox_oxalate';
    const isWeak = titrationState.acidType === 'acetic_acid' || titrationState.acidType === 'weak';
    const titrantFormula = isRedox ? 'KMnO4' : 'NaOH';
    const activeIndProfile = INDICATOR_PROFILES[titrationState.indicator] || INDICATOR_PROFILES.phenolphthalein;
    const indSuitability = activeIndProfile.suitability[titrationState.acidType];

    const theoreticalVeq = Number(
      calculateEquivalenceVolume(
        titrationState.acidVolume,
        titrationState.acidConcentration,
        titrationState.baseConcentration,
        titrationState.acidType
      ).toFixed(2)
    );
    const theoreticalEqPh = calculateTitrationPh(
      theoreticalVeq,
      titrationState.acidVolume,
      titrationState.acidConcentration,
      titrationState.baseConcentration,
      titrationState.acidType
    );
    const indColor = getIndicatorColor(
      titrationState.indicator,
      currentPh,
      false,
      isRedox
        ? { dispensedVolume: titrationState.dispensedVolume, equivalenceVolume: theoreticalVeq }
        : undefined
    );

    const experimentTitle =
      titrationState.labMode === 'unknown_challenge'
        ? `Unknown Practical Examination (${titrationState.activeUnknownId?.toUpperCase() || 'UNKNOWN SAMPLE'})`
        : isRedox
        ? `Redox Titration (${acidProfile.formula} + ${titrantFormula})`
        : `${acidProfile.name} Titration (${acidProfile.formula} + ${titrantFormula})`;

    const fallbackStoichiometry =
      titrationState.acidType === 'diprotic'
        ? 'H2SO4 (aq) + 2 NaOH (aq) → Na2SO4 (aq) + 2 H2O (l) [Net: H+ + HSO4- + 2 OH- → SO4^2- + 2 H2O]'
        : titrationState.acidType === 'triprotic'
        ? 'H3PO4 (aq) + 3 NaOH (aq) → Na3PO4 (aq) + 3 H2O (l) [Stepwise: H3PO4 → H2PO4- (1×) → HPO4^2- (2×) → PO4^3- (3×)]'
        : isRedox
        ? '2 MnO4- (aq) + 5 C2O4^2- (aq) + 16 H+ (aq) → 2 Mn2+ (aq) + 10 CO2 (g) + 8 H2O (l) [2:5 stoichiometry]'
        : isWeak
        ? 'CH3COOH (aq) + NaOH (aq) → CH3COONa (aq) + H2O (l) [Net: CH3COOH + OH- → CH3COO- + H2O]'
        : 'HCl (aq) + NaOH (aq) → NaCl (aq) + H2O (l) [Net: H+ + OH- → H2O]';

    fetch('/api/ai/evaluate-titration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acidType: titrationState.acidType,
        experimentName: experimentTitle,
        analyte: `${titrationState.acidVolume.toFixed(2)} mL of ${titrationState.acidConcentration.toFixed(3)} M ${acidProfile.formula} (${acidProfile.name})`,
        titrant: `${titrationState.baseConcentration.toFixed(3)} M ${titrantFormula}`,
        theoreticalVeq,
        theoreticalEqPh,
        dispensedVolume: titrationState.dispensedVolume,
        finalPh: currentPh,
        indicatorUsed: activeIndProfile.isRedoxOnly
          ? `${activeIndProfile.name} (redox indicator)`
          : `${activeIndProfile.name} (pH ${activeIndProfile.phRange[0]} - ${activeIndProfile.phRange[1]})`,
        colorObserved: indColor.description,
        integrityScore,
        actionLog: [
          `Acid system: ${acidProfile.formula} (${acidProfile.name}, ${acidProfile.type})`,
          activeIndProfile.isRedoxOnly
            ? `Indicator chosen: ${activeIndProfile.name} (redox visual)`
            : `Indicator chosen: ${activeIndProfile.name} (Transition: pH ${activeIndProfile.phRange[0]} - ${activeIndProfile.phRange[1]})`,
          `Indicator suitability: ${indSuitability.status}`,
          `Flow mode: ${titrationState.flowMode}`,
          `Magnetic stirring: ${titrationState.isStirring ? 'active' : 'inactive'}`,
          `Half-drop micro-fractionation: ${titrationState.usedHalfDropTechnique ? 'applied with touch-off' : 'not used'}`,
          `Meniscus eye-level alignment: ${titrationState.isEyeLevelAligned ? 'True orthogonal (0.0° zero parallax)' : `Tilted (${titrationState.viewingAngle ? (titrationState.viewingAngle > 0 ? '+' : '') + titrationState.viewingAngle.toFixed(1) : '0.0'}° parallax distortion)`}`,
          `Final dispensed titrant: ${titrationState.dispensedVolume.toFixed(2)} mL`,
        ],
      }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (isMounted) {
          setReport(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.warn('AI Dossier fallback:', err);
          // High-leverage deterministic rubric fallback
          const volumeError = Math.abs(titrationState.dispensedVolume - theoreticalVeq);
          const halfDropBonus = titrationState.usedHalfDropTechnique ? 5 : 0;
          const parallaxBonus = titrationState.isEyeLevelAligned ? 3 : -3;
          const indicatorPenalty = indSuitability.status === 'error' ? 35 : indSuitability.status === 'acceptable' ? 5 : 0;
          const score = Math.max(10, Math.min(100, Math.round(100 - volumeError * 7 - (100 - integrityScore) * 0.3 + halfDropBonus + parallaxBonus - indicatorPenalty)));

          const parallaxAdvice = titrationState.isEyeLevelAligned
            ? ' Excellent laboratory optical practice: eye level was aligned orthogonally to the meniscus line, eliminating parallax error.'
            : ' Take note: optical parallax was detected; ensure front and rear graduation marks coincide before recording final readings.';

          setReport({
            grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D',
            score,
            summary:
              indSuitability.status === 'error'
                ? `Incompatible indicator: ${activeIndProfile.name} is unsuitable for ${acidProfile.formula}. ${indSuitability.note}`
                : `Standardization of ${acidProfile.formula} (${acidProfile.name}) with ${titrantFormula}: dispensed ${titrationState.dispensedVolume.toFixed(2)} mL vs ${theoreticalVeq.toFixed(2)} mL theoretical equivalence volume (modeled pH ${theoreticalEqPh.toFixed(2)}).`,
            stoichiometry: fallbackStoichiometry,
            indicatorMechanism: activeIndProfile.isRedoxOnly
              ? `${activeIndProfile.name}: ${indSuitability.note} ${activeIndProfile.description}`
              : `${activeIndProfile.name} (pH ${activeIndProfile.phRange[0]} - ${activeIndProfile.phRange[1]}): ${indSuitability.note} ${activeIndProfile.description}`,
            techniqueFeedback:
              (indSuitability.status === 'error'
                ? `Indicator mismatch obscured the true stoichiometric equivalence point. In weak acid titrations, the steep break occurs in the basic region (pH 7.0 - 10.5). Indicators that transition below pH 7.0 signal early false endpoints.`
                : volumeError <= 0.25
                ? titrationState.usedHalfDropTechnique
                  ? 'Excellent endpoint control in the simulation. The half-drop action approached the modeled stoichiometric equivalence volume without overshooting.'
                  : 'Superb endpoint detection. Dropwise dispensing minimized volume overshoot past the equivalence inflection.'
                : volumeError <= 1.0
                ? isWeak
                  ? 'Satisfactory titration. Note that the buffer zone resists pH changes until the buffer capacity exhausts near 24.5 mL, after which pH jumps swiftly.'
                  : 'Satisfactory titration. Slow down to single-drop additions or utilize the half-drop technique when approaching the equivalence zone (pH 4 to 10).'
                : 'Considerable overshoot. Use the half-drop technique (+0.025 mL) or +0.1 mL precision doser as the color begins to linger in the stirring vortex.') + parallaxAdvice,
            safetyNotes: 'NaOH and acids are corrosive to skin and ocular tissue. Keep safety goggles on and ensure eyewash accessibility.',
          });
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, titrationState.dispensedVolume, titrationState.acidType, titrationState.usedHalfDropTechnique, integrityScore]);

  if (!isOpen) return null;

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="evaluation-dossier-title"
      className="w-[calc(100vw-2rem)] max-w-2xl"
    >
      <div className="w-full bg-[#f5f2e9] technical-border rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#cdc7b5] bg-[#eae5d8]">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 bg-neutral-900 text-white rounded">
                <Sparkles className="w-4 h-4 text-orange-400" />
              </span>
              <div>
                <h2 id="evaluation-dossier-title" className="text-sm font-bold tracking-tight text-neutral-900 uppercase font-mono">
                  LABORATORY EVALUATION DOSSIER
                </h2>
                <p className="text-xs text-neutral-500 font-mono">
                  PROTOCOL 01 · ACID-BASE STANDARDIZATION
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close evaluation dossier modal"
              className="p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 rounded-md transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto overscroll-contain space-y-5 text-neutral-800">
            {loading ? (
              <div className="py-16 text-center space-y-3">
                <div className="w-8 h-8 mx-auto border-2 border-neutral-900 border-t-transparent rounded-full motion-safe:animate-spin" />
                <p className="text-xs font-mono text-neutral-600">
                  AI Lab Instructor analyzing technique, equivalence error, and stoichiometry...
                </p>
              </div>
            ) : report ? (
              <>
                {/* Score & Summary Banner */}
                <div className="flex items-center justify-between p-4 bg-[#f3efe4] technical-border rounded-lg">
                  <div>
                    <div className="text-[11px] font-mono text-neutral-500 uppercase">
                      TECHNIQUE PERFORMANCE RATING
                    </div>
                    <div className="text-2xl font-bold font-mono tracking-tight text-neutral-900 mt-0.5">
                      GRADE {report.grade}
                      <span className="text-sm font-normal text-neutral-500 ml-2">
                        ({report.score}/100 POINTS)
                      </span>
                    </div>
                    <p className="text-xs text-neutral-700 mt-1 leading-relaxed">
                      {report.summary}
                    </p>
                  </div>
                  <div className="text-right shrink-0 ml-4 font-mono">
                    <div className="text-[10px] text-neutral-500 uppercase">LAB INTEGRITY</div>
                    <div className="text-lg font-bold text-emerald-700">
                      {integrityScore}/100
                    </div>
                  </div>
                </div>

                {/* Chemical Stoichiometry */}
                <div className="p-4 bg-white technical-border rounded-lg space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-neutral-800 uppercase">
                    <BookOpen className="w-3.5 h-3.5 text-orange-600" />
                    <span>Reaction Stoichiometry & Equilibrium</span>
                  </div>
                  <p className="text-xs font-mono bg-neutral-100 p-2 rounded text-neutral-900 font-semibold tracking-wide">
                    {report.stoichiometry}
                  </p>
                  <p className="text-xs text-neutral-600 leading-relaxed pt-1">
                    {report.indicatorMechanism}
                  </p>
                </div>

                {/* Technique Audit */}
                <div className="p-4 bg-white technical-border rounded-lg space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-neutral-800 uppercase">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Dispensing & Parallax Technique Audit</span>
                  </div>
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    {report.techniqueFeedback}
                  </p>
                  {titrationState.usedHalfDropTechnique && (
                    <div className="mt-2.5 flex items-center gap-2 p-2 bg-sky-50 border border-sky-200 rounded text-sky-900 text-[11px] font-mono font-semibold">
                      <span className="w-2 h-2 rounded-full bg-sky-500 motion-safe:animate-pulse" />
                      <span>COMMENDATION: Micro-drop fractionation (Half-Drop Technique) utilized to reach the stoichiometric inflection without full-drop overshoot.</span>
                    </div>
                  )}
                </div>

                {/* Safety & Hazard Protocols */}
                <div className="p-4 bg-[#fff7ed] border border-orange-200 rounded-lg space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-orange-900 uppercase">
                    <ShieldCheck className="w-3.5 h-3.5 text-orange-600" />
                    <span>Laboratory Safety Posture</span>
                  </div>
                  <p className="text-xs text-orange-800 leading-relaxed">
                    {report.safetyNotes}
                  </p>
                </div>
              </>
            ) : null}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-3.5 border-t border-[#cdc7b5] bg-[#eae5d8]">
            <span className="text-[11px] font-mono text-neutral-500">
              CHEMLAB SIMULATION SUITE // v3.8
            </span>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (!report) return;
                  const text = `CHEMLAB EVALUATION REPORT\nGrade: ${report.grade} (${report.score}/100)\n${report.summary}\n\nStoichiometry:\n${report.stoichiometry}\n\nTechnique:\n${report.techniqueFeedback}`;
                  navigator.clipboard.writeText(text);
                  alert('Evaluation report copied to clipboard!');
                }}
                className="px-3 py-1.5 text-xs font-mono font-medium text-neutral-700 bg-white technical-border rounded hover:bg-neutral-50 transition-colors"
              >
                Copy Report
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-mono font-medium text-white bg-neutral-900 rounded hover:bg-neutral-800 transition-colors"
              >
                Continue Experiment
              </button>
            </div>
          </div>
      </div>
    </ModalDialog>
  );
};

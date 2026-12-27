import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  BenchAlert,
  CopilotExperiment,
  CopilotRequest,
  CopilotResponse,
  CopilotWorkflowPlan,
  CopilotWorkflowPlanSchema,
  LabTelemetrySnapshot,
} from '../models/copilotModels';
import { getKnowledgeCardForPrompt } from '../knowledge/labKnowledgeCards';
import { diagnoseBenchState } from './copilotDiagnostics';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_STATUS_TTL_MS = 60_000;
const GEMINI_STATUS_TIMEOUT_MS = 4_000;

let cachedGeminiStatus: {
  apiKey: string;
  online: boolean;
  checkedAt: number;
} | null = null;

function setCachedGeminiStatus(apiKey: string, online: boolean): void {
  cachedGeminiStatus = {
    apiKey,
    online,
    checkedAt: Date.now(),
  };
}

/**
 * Verifies whether GEMINI_API_KEY is present and accepted by the Gemini API.
 * Uses a lightweight model metadata lookup (0 tokens) with a 60-second cache.
 */
export async function checkGeminiApiOnline(): Promise<boolean> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedGeminiStatus = null;
    return false;
  }

  if (
    cachedGeminiStatus &&
    cachedGeminiStatus.apiKey === apiKey &&
    Date.now() - cachedGeminiStatus.checkedAt < GEMINI_STATUS_TTL_MS
  ) {
    return cachedGeminiStatus.online;
  }

  const ai = createGeminiClient();
  if (!ai) {
    setCachedGeminiStatus(apiKey, false);
    return false;
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Gemini status check timed out')), GEMINI_STATUS_TIMEOUT_MS);
    });

    try {
      await Promise.race([ai.models.get({ model }), timeoutPromise]);
      setCachedGeminiStatus(apiKey, true);
      return true;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  } catch {
    setCachedGeminiStatus(apiKey, false);
    return false;
  }
}

const GeminiCopilotPayloadSchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  followUpPrompts: z.array(z.string().trim().min(1).max(160)).min(1).max(4),
  proposedWorkflow: CopilotWorkflowPlanSchema.optional(),
});

const EXPERIMENT_LABELS: Record<CopilotExperiment, string> = {
  titration: 'Acid-Base Titration',
  salt: 'Qualitative Inorganic Salt Analysis',
  crystallization: 'Fractional Crystallization & Recrystallization',
  distillation: 'Simple & Fractional Distillation',
};

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type ExamRedactionRule = {
  pattern: RegExp;
  replacement: string | ((match: string, ...args: string[]) => string);
};

const COMMON_EXAM_REDACTION_RULES: ExamRedactionRule[] = [
  {
    pattern:
      /\b(?:the\s+)?(?:unknown|sample|mystery|hidden)\s+(?:acid|base|salt|solute|mixture|ion|cation|anion|concentration|molarity)\s+(?:is|must be|equals|=)\s+[^.!?\n]+/gi,
    replacement: '[redacted in Exam Safe Mode — deduce from your experimental observations]',
  },
];

const EXPERIMENT_EXAM_REDACTION_RULES: Record<CopilotExperiment, ExamRedactionRule[]> = {
  titration: [
    {
      pattern:
        /\b(?:equivalence|endpoint|target|true|exact)\s+(?:volume|point|value)\s*(?:is|of|=|:|around|near|~)?\s*\d+(?:\.\d+)?\s*mL\b/gi,
      replacement: '[redacted equivalence volume]',
    },
    {
      pattern: /\bV_?eq\s*(?:=|is|:)?\s*\d+(?:\.\d+)?\s*mL\b/gi,
      replacement: '[redacted equivalence volume]',
    },
    // Preserve known given standard titrant concentrations (e.g. "0.100 M NaOH"), redact any other concentration
    {
      pattern: /\b(\d+(?:\.\d+)?)\s*(?:M|mol\/L|molar)\b(\s+NaOH\b)?/g,
      replacement: (match, numericStr, naohSuffix) => {
        if (naohSuffix && Math.abs(Number(numericStr) - 0.1) < 1e-6) {
          return match;
        }
        return naohSuffix ? `[redacted concentration]${naohSuffix}` : '[redacted concentration]';
      },
    },
  ],
  salt: [
    {
      pattern:
        /\b(?:Cu2\+|Fe3\+|Fe2\+|Pb2\+|Zn2\+|Ba2\+|Ca2\+|Mg2\+|NH4\+|Al3\+|Cr3\+|Na\+|K\+|Cu²⁺|Fe³⁺|Fe²⁺|Pb²⁺|Zn²⁺|Ba²⁺|Ca²⁺|Mg²⁺|NH₄⁺|Al³⁺|Na⁺|K⁺|CO3\^?2-|SO4\^?2-|CO₃²⁻|SO₄²⁻|Cl-|Cl⁻|Br-|I-|NO3-|NO₃⁻|S2-|CH3COO-)(?![A-Za-z0-9_])/g,
      replacement: '[redacted ion]',
    },
    {
      pattern:
        /\b(?:copper\s*\(II\)|iron\s*\(III\)|iron\s*\(II\)|lead\s*\(II\)|barium|calcium|ammonium|potassium|sodium|aluminum|aluminium|zinc|alum|carbonate|sulfate|sulphate|chloride|bromide|iodide|nitrate|CuSO4|CuSO₄|FeCl3|FeCl₃|Pb\(NO3\)2|BaCl2|BaCl₂|CaCl2|CaCl₂|KCl|NaCl|Na2CO3|Na₂CO₃|NH4Cl|NH₄Cl|NaNO3|NaNO₃|Al2\(SO4\)3|Al₂\(SO₄\)₃|ZnSO4|ZnSO₄|KI)\b/gi,
      replacement: '[redacted ion/salt]',
    },
  ],
  crystallization: [
    {
      pattern:
        /\b(?:benzoic\s+acid|potassium\s+nitrate|copper\s*\(II\)\s+sulfate|copper\s+sulfate|potassium\s+alum|potassium\s+aluminum\s+sulfate|alum|sodium\s+chloride|acetanilide|salicylic\s+acid|KNO3|KNO₃|CuSO4|CuSO₄|C6H5COOH|C₆H₅COOH|KAl\(SO4\)2|KAl\(SO₄\)₂|NaCl)\b/gi,
      replacement: '[redacted solute]',
    },
  ],
  distillation: [
    {
      pattern:
        /\b(?:ethanol[-/\s]+water|acetone[-/\s]+water|methanol[-/\s]+water|cyclohexane[-/\s]+toluene|hexane[-/\s]+toluene|ethanol|methanol|acetone|cyclohexane|toluene|hexane|isopropanol|propanol|EtOH|MeOH)\b/gi,
      replacement: '[redacted component]',
    },
  ],
};

function applyRedactionRule(text: string, rule: ExamRedactionRule): string {
  if (typeof rule.replacement === 'string') {
    return text.replace(rule.pattern, rule.replacement);
  }
  const replacer = rule.replacement;
  return text.replace(rule.pattern, (match, ...args) =>
    replacer(match, ...args.map((a) => (typeof a === 'string' ? a : '')))
  );
}

export function applyExamSafeGuard(
  text: string,
  experiment: CopilotExperiment
): string {
  let sanitized = text;
  for (const rule of COMMON_EXAM_REDACTION_RULES) {
    sanitized = applyRedactionRule(sanitized, rule);
  }
  for (const rule of EXPERIMENT_EXAM_REDACTION_RULES[experiment]) {
    sanitized = applyRedactionRule(sanitized, rule);
  }
  return sanitized.trim();
}

/**
 * Strips any potentially sensitive spoiler fields from telemetry snapshots
 * whenever Exam Safe Mode is active, even if a client mistakenly sends them.
 */
function sanitizeSnapshotForPrompt(
  snapshot: LabTelemetrySnapshot | undefined,
  hideAnswers: boolean
): Record<string, unknown> | undefined {
  if (!snapshot) return undefined;
  if (!hideAnswers) return snapshot;

  if (snapshot.experiment === 'titration') {
    const { acidType: _a, ...rest } = snapshot;
    if (snapshot.examDifficulty === 'strict_optical') {
      const { currentPh: _p, ...strictRest } = rest;
      return strictRest;
    }
    return rest;
  }
  if (snapshot.experiment === 'salt') {
    const { activeSaltLabel: _s, ...rest } = snapshot;
    return {
      ...rest,
      observedPrecipitates: rest.observedPrecipitates.map((p) => ({
        colorHex: p.colorHex,
        texture: p.texture,
        label: applyExamSafeGuard(p.label, 'salt'),
      })),
    };
  }
  if (snapshot.experiment === 'crystallization') {
    const { solute: _s, ...rest } = snapshot;
    return rest;
  }
  const { mixtureId: _m, ...rest } = snapshot;
  return rest;
}

/**
 * Enforces server-side Exam Safe Lockout on any proposed workflow plan.
 * During an Unknown Exam, only safe apparatus assembly on the active bench is permitted.
 */
export function enforceExamSafeWorkflow(
  plan: CopilotWorkflowPlan | undefined,
  currentExperiment: CopilotExperiment,
  isUnknownExam: boolean
): CopilotWorkflowPlan | undefined {
  if (!plan) return undefined;

  const validated = CopilotWorkflowPlanSchema.safeParse(plan);
  if (!validated.success) return undefined;

  if (!isUnknownExam) {
    return validated.data;
  }

  // In Unknown Exam mode, NEVER switch labs, reset the unknown sample, or swap presets/measurements.
  if (validated.data.targetExperiment !== currentExperiment) {
    return undefined;
  }
  if (validated.data.defaultMode !== 'build_and_start' && !validated.data.examSafeAssemblyOnly) {
    return undefined;
  }

  return {
    targetExperiment: currentExperiment,
    defaultMode: 'build_and_start',
    resetFirst: false,
    examSafeAssemblyOnly: true,
    config: {},
    summary:
      'Exam Safe Mode: auto-assemble the 3D apparatus rig step-by-step without modifying your unknown exam sample.',
  };
}

/**
 * Deterministic offline intent parser for zero-to-start experiment launch requests.
 * Recognizes both "build apparatus & start" and "just start / pre-assembled" requests
 * so workflow launching works reliably even without GEMINI_API_KEY.
 */
export function parseLaunchWorkflowIntent(
  question: string,
  currentExperiment: CopilotExperiment,
  isUnknownExam: boolean
): CopilotWorkflowPlan | undefined {
  const q = question.trim().toLowerCase();
  if (!q) return undefined;

  // Exclude purely conceptual questions unless they explicitly ask to build/assemble/launch/start from scratch
  const isConceptualQuestion =
    /^(?:why|what|when|how\s+does|how\s+do\s+i\s+(?:calculate|interpret|tell|know|avoid|read|identify|find)|explain|describe)\b/.test(
      q
    );
  const hasExplicitLaunchPhrase =
    /\b(?:from\s+(?:scratch|zero)|build\s+(?:the\s+)?(?:apparatus|rig)|assemble\s+(?:the\s+)?(?:apparatus|rig)|auto[- ]?assemble|just\s+start|quick\s*start|pre[- ]?assembled)\b/.test(
      q
    );
  const hasImperativeLaunch =
    /^(?:please\s+|can\s+you\s+|could\s+you\s+|let'?s\s+|i\s+want\s+to\s+|go\s+ahead\s+and\s+)?(?:build|assemble|set\s*up|setup|start|launch|begin|run|prepare|reset\s+and\s+start|switch\s+to)\b/.test(
      q
    );

  if (!hasExplicitLaunchPhrase && (!hasImperativeLaunch || isConceptualQuestion)) {
    return undefined;
  }

  // Must mention an experiment, apparatus/rig, scratch/zero, or a known preset/solute/mixture
  const hasTargetCue =
    /\b(?:apparatus|rig|experiment|lab|bench|practical|from\s+(?:scratch|zero)|pre[- ]?assembled|just\s+start|quick\s*start|titrat|hcl|hydrochloric|acetic|ch3cooh|sulfuric|h2so4|phosphoric|h3po4|oxalate|kmno4|permanganate|salt|flame\s+test|cuso4|copper\s+sulfate|nacl|na2co3|bacl2|cacl2|kcl|fecl3|al2\(so4\)3|znso4|nh4cl|nano3|crystalliz|recrystalliz|benzoic|alum|kno3|potassium\s+nitrate|distill|ethanol|methanol|acetone|hexane|toluene|azeotrope|vigreux|fractional|simple)\b/.test(
      q
    );

  if (!hasTargetCue) {
    return undefined;
  }

  // Exam Safe Mode lockout: only permit rig assembly on the active experiment
  if (isUnknownExam) {
    const asksForAssembly = /\b(?:build|assemble|auto[- ]?assemble|rig|apparatus)\b/.test(q);
    if (!asksForAssembly) {
      return undefined;
    }
    return {
      targetExperiment: currentExperiment,
      defaultMode: 'build_and_start',
      resetFirst: false,
      examSafeAssemblyOnly: true,
      config: {},
      summary:
        'Exam Safe Mode: auto-assemble the 3D apparatus rig step-by-step without altering your unknown sample.',
    };
  }

  // Determine target experiment
  let targetExperiment: CopilotExperiment = currentExperiment;
  if (
    /\b(?:distill|ethanol|methanol|acetone|hexane|toluene|azeotrope|vigreux|fractional\s+distillation|simple\s+distillation)\b/.test(
      q
    )
  ) {
    targetExperiment = 'distillation';
  } else if (
    /\b(?:crystalliz|recrystalliz|benzoic|alum|potassium\s+nitrate|kno3|buchner)\b/.test(q)
  ) {
    targetExperiment = 'crystallization';
  } else if (
    /\b(?:titrat|hcl|hydrochloric|acetic|ch3cooh|sulfuric|h2so4|phosphoric|h3po4|oxalate|kmno4|permanganate|phenolphthalein|bromothymol|methyl\s+orange)\b/.test(
      q
    )
  ) {
    targetExperiment = 'titration';
  } else if (
    /\b(?:salt|flame\s+test|cation|anion|nacl|na2co3|bacl2|cacl2|kcl|fecl3|al2\(so4\)3|znso4|nh4cl|nano3|brown\s+ring)\b/.test(
      q
    )
  ) {
    targetExperiment = 'salt';
  } else if (/\b(?:copper\s*\(?ii\)?\s*sulfate|cuso4)\b/.test(q)) {
    targetExperiment = currentExperiment === 'crystallization' ? 'crystallization' : 'salt';
  }

  const wantsQuickStart =
    /\b(?:just\s+start|quick\s*start|pre[- ]?assembled|preassembled|skip\s+(?:build|assembly)|straight\s+into|without\s+building)\b/.test(
      q
    );
  const wantsBuild =
    /\b(?:build|assemble|auto[- ]?assemble|step[- ]by[- ]step|rig|apparatus|from\s+(?:scratch|zero))\b/.test(
      q
    );

  const defaultMode: 'build_and_start' | 'quick_start' = wantsQuickStart
    ? 'quick_start'
    : wantsBuild
      ? 'build_and_start'
      : 'build_and_start';

  const resetFirst = !/\b(?:keep\s+progress|don'?t\s+reset|without\s+reset)\b/.test(q);

  // Build whitelisted experiment config
  if (targetExperiment === 'titration') {
    let acidType: CopilotWorkflowPlan['config']['acidType'];
    if (/\b(?:acetic|ch3cooh|weak\s+acid)\b/.test(q)) {
      acidType = 'acetic_acid';
    } else if (/\b(?:sulfuric|sulphuric|h2so4|diprotic)\b/.test(q)) {
      acidType = 'diprotic';
    } else if (/\b(?:phosphoric|h3po4|triprotic)\b/.test(q)) {
      acidType = 'triprotic';
    } else if (/\b(?:oxalate|oxalic|redox|kmno4|permanganate)\b/.test(q)) {
      acidType = 'redox_oxalate';
    } else if (/\b(?:hcl|hydrochloric|strong\s+acid)\b/.test(q)) {
      acidType = 'hydrochloric_acid';
    }

    let indicator: CopilotWorkflowPlan['config']['indicator'];
    if (/\b(?:bromothymol|btb)\b/.test(q)) {
      indicator = 'bromothymol_blue';
    } else if (/\b(?:methyl\s+orange)\b/.test(q)) {
      indicator = 'methyl_orange';
    } else if (/\b(?:phenolphthalein)\b/.test(q)) {
      indicator = 'phenolphthalein';
    } else if (acidType === 'redox_oxalate') {
      indicator = 'kmno4';
    } else if (acidType) {
      indicator = 'phenolphthalein';
    }

    const startFlowMode: 'CLOSED' | 'DROPWISE' = /\b(?:dropwise|start\s+dispensing|open\s+stopcock)\b/.test(
      q
    )
      ? 'DROPWISE'
      : 'CLOSED';

    const acidNames: Record<string, string> = {
      hydrochloric_acid: 'HCl (Strong Acid)',
      acetic_acid: 'CH3COOH (Weak Acid)',
      diprotic: 'H2SO4 (Diprotic Acid)',
      triprotic: 'H3PO4 (Triprotic Acid)',
      redox_oxalate: 'H2C2O4 + KMnO4 (Redox)',
    };
    const label = acidType ? acidNames[acidType] ?? acidType : 'Acid-Base Titration';

    return {
      targetExperiment: 'titration',
      defaultMode,
      resetFirst,
      config: {
        ...(acidType ? { acidType } : {}),
        ...(indicator ? { indicator } : {}),
        isStirring: true,
        startFlowMode,
      },
      summary: `Reset titration bench, configure ${label}${
        indicator ? ` with ${indicator.replace(/_/g, ' ')}` : ''
      }, turn magnetic stirrer ON, and ready the burette.`,
    };
  }

  if (targetExperiment === 'salt') {
    let presetId: CopilotWorkflowPlan['config']['presetId'];
    if (/\b(?:cuso4|copper\s*\(?ii\)?\s*sulfate)\b/.test(q)) presetId = 'cuso4';
    else if (/\b(?:na2co3|sodium\s+carbonate)\b/.test(q)) presetId = 'na2co3';
    else if (/\b(?:nacl|sodium\s+chloride)\b/.test(q)) presetId = 'nacl';
    else if (/\b(?:bacl2|barium\s+chloride)\b/.test(q)) presetId = 'bacl2';
    else if (/\b(?:cacl2|calcium\s+chloride)\b/.test(q)) presetId = 'cacl2';
    else if (/\b(?:kcl|potassium\s+chloride)\b/.test(q)) presetId = 'kcl';
    else if (/\b(?:fecl3|iron\s*\(?iii\)?\s*chloride)\b/.test(q)) presetId = 'fecl3';
    else if (/\b(?:al2\(so4\)3|aluminum\s+sulfate|aluminium\s+sulfate)\b/.test(q)) presetId = 'al2so43';
    else if (/\b(?:znso4|zinc\s+sulfate)\b/.test(q)) presetId = 'znso4';
    else if (/\b(?:nh4cl|ammonium\s+chloride)\b/.test(q)) presetId = 'nh4cl';
    else if (/\b(?:nano3|sodium\s+nitrate)\b/.test(q)) presetId = 'nano3';
    else if (/\b(?:blank|distilled\s+water)\b/.test(q)) presetId = 'blank';

    const bunsenMode: 'oxidizing' | 'safety' = /\b(?:safety\s+flame|yellow\s+flame)\b/.test(q)
      ? 'safety'
      : 'oxidizing';
    const runFlameTest = /\b(?:flame\s+test|run\s+flame|start)\b/.test(q);

    return {
      targetExperiment: 'salt',
      defaultMode,
      resetFirst,
      config: {
        ...(presetId ? { presetId } : {}),
        bunsenMode,
        runFlameTest,
      },
      summary: `Reset salt bench${
        presetId ? `, load preset ${presetId.toUpperCase()}` : ''
      }, set Bunsen burner to ${bunsenMode} blue flame${
        runFlameTest ? ', and run an initial flame test' : ''
      }.`,
    };
  }

  if (targetExperiment === 'crystallization') {
    let solute: CopilotWorkflowPlan['config']['solute'];
    if (/\b(?:benzoic)\b/.test(q)) solute = 'benzoic_acid';
    else if (/\b(?:potassium\s+nitrate|kno3)\b/.test(q)) solute = 'potassium_nitrate';
    else if (/\b(?:alum)\b/.test(q)) solute = 'potassium_alum';
    else if (/\b(?:copper|cuso4)\b/.test(q)) solute = 'copper_sulfate';

    const burnerIntensity: 'off' | 'low' | 'high' = /\b(?:burner\s+off|no\s+heat)\b/.test(q)
      ? 'off'
      : /\b(?:high\s+heat|boil|high\s+burner)\b/.test(q)
        ? 'high'
        : 'low';

    const soluteNames: Record<string, string> = {
      copper_sulfate: 'Copper(II) Sulfate',
      benzoic_acid: 'Benzoic Acid',
      potassium_nitrate: 'Potassium Nitrate',
      potassium_alum: 'Potassium Alum',
    };

    return {
      targetExperiment: 'crystallization',
      defaultMode,
      resetFirst,
      config: {
        ...(solute ? { solute } : {}),
        burnerIntensity,
      },
      summary: `Reset crystallization bench${
        solute ? `, charge crude ${soluteNames[solute]}` : ''
      }, and ignite burner on ${burnerIntensity.toUpperCase()} for controlled dissolution.`,
    };
  }

  // Distillation
  let mixtureId: CopilotWorkflowPlan['config']['mixtureId'];
  if (/\b(?:ethanol|etoh|azeotrope)\b/.test(q)) mixtureId = 'ethanol_water';
  else if (/\b(?:methanol|meoh)\b/.test(q)) mixtureId = 'methanol_water';
  else if (/\b(?:hexane|toluene)\b/.test(q)) mixtureId = 'hexane_toluene';
  else if (/\b(?:acetone)\b/.test(q)) mixtureId = 'acetone_water';

  const apparatusMode: 'simple' | 'fractional' = /\b(?:simple)\b/.test(q)
    ? 'simple'
    : 'fractional';

  let refluxRatio: number | undefined;
  const refluxMatch = q.match(/(?:\br\s*=\s*|reflux(?:\s+ratio)?\s*(?:of|to|=)?\s*)(\d+(?:\.\d+)?)/);
  if (refluxMatch) {
    const parsedR = Number(refluxMatch[1]);
    if (Number.isFinite(parsedR)) {
      refluxRatio = Math.min(10, Math.max(0.5, parsedR));
    }
  } else if (mixtureId === 'ethanol_water' && apparatusMode === 'fractional') {
    refluxRatio = 5.0;
  }

  const mixNames: Record<string, string> = {
    acetone_water: 'Acetone–Water',
    methanol_water: 'Methanol–Water',
    ethanol_water: 'Ethanol–Water (Azeotrope)',
    hexane_toluene: 'Hexane–Toluene',
  };

  return {
    targetExperiment: 'distillation',
    defaultMode,
    resetFirst,
    config: {
      ...(mixtureId ? { mixtureId } : {}),
      apparatusMode,
      ...(refluxRatio !== undefined ? { refluxRatio } : {}),
      addBoilingChips: true,
      condenserWaterOn: true,
      heaterPowerPct: 45,
    },
    summary: `Reset distillation bench${
      mixtureId ? ` with ${mixNames[mixtureId]}` : ''
    } (${apparatusMode} column${
      refluxRatio !== undefined ? `, R = ${refluxRatio.toFixed(1)}` : ''
    }), add boiling chips, turn condenser water ON, and start mantle at 45%.`,
  };
}

function buildSystemInstruction(
  experiment: CopilotExperiment,
  hideAnswers: boolean,
  detectedAlerts: BenchAlert[]
): string {
  const experimentLabel = EXPERIMENT_LABELS[experiment];
  const knowledgeCard = getKnowledgeCardForPrompt(experiment, hideAnswers);
  const alertsSection =
    detectedAlerts.length > 0
      ? `\nLIVE DETERMINISTIC BENCH DIAGNOSTICS (Address high-severity hazards/warnings proactively):\n${detectedAlerts
          .map(
            (a) =>
              `- [${a.severity.toUpperCase()}] ${a.summary} | Socratic angle: ${a.socraticHint}`
          )
          .join('\n')}`
      : '\nLIVE DETERMINISTIC BENCH DIAGNOSTICS: None active.';

  const examSafeClause = hideAnswers
    ? `
STRICT EXAM SAFE MODE (SERVER-ENFORCED):
- The student is currently taking an Unknown Practical Exam.
- You MUST NEVER reveal, guess, confirm, or hint at any unknown concentrations (M / mol/L), equivalence volumes (V_eq), ion identities (cations/anions/salt names), solute names, or mixture identities/components.
- Known bench constants like 0.100 M NaOH titrant or 25.00 mL pipette aliquot may be referenced only as generic given constants when explaining formulas.
- If the student asks for the answer directly, politely decline and redirect them to the specific observation, measurement, or calculation step they should perform next.
- For proposedWorkflow: ONLY omit proposedWorkflow unless the student specifically asks to auto-assemble the 3D apparatus rig (in which case set examSafeAssemblyOnly=true, resetFirst=false, config={}).`
    : `
GUIDED PRACTICE MODE:
- You may discuss general chemical principles, standard lab procedures, and preset properties while still teaching via Socratic questioning so the student reasons through each step.
- If the student explicitly asks to start, set up, reset, or build an experiment from scratch, you may include a strictly whitelisted "proposedWorkflow" object matching the schema so the UI renders a 1-click Build Rig & Start / Just Start card.`;

  return `You are a Socratic Undergraduate Chemistry Laboratory Instructor assisting a student at a 3D virtual lab bench (${experimentLabel}).

Teaching Style & Readability:
- Structure every reply so a student can scan it in 3 seconds — never output a dense wall of text.
- Format "reply" using short, digestible blocks separated by newlines:
  1. Optional 1-sentence context line referencing the student's live bench state.
  2. 2-3 concise bullet points starting with "- " highlighting the key principle, observation, or check (keep each bullet under 18 words).
  3. A final blank line followed by 1 clear Socratic guiding question ending in "?".
- Never overwhelm the student with a full solution walkthrough in a single turn.
- Ground your guidance ONLY in the static laboratory knowledge card and live bench telemetry below.
${examSafeClause}

STATIC LAB KNOWLEDGE CARD:
${knowledgeCard}
${alertsSection}

Output format:
Return ONLY valid JSON with these exact keys:
{
  "reply": "Short context line\\n- Key point 1\\n- Key point 2\\n\\nYour single guiding question?",
  "followUpPrompts": ["Short follow-up question 1", "Short follow-up question 2", "Short follow-up question 3"]
}
Optionally include "proposedWorkflow" ONLY when the student asks to set up, build, or launch an experiment from scratch.`;
}

function buildUserPrompt(
  input: CopilotRequest,
  hideAnswers: boolean,
  detectedAlerts: BenchAlert[]
): string {
  const lines: string[] = [
    `Active Experiment: ${EXPERIMENT_LABELS[input.experiment]} (${input.experiment})`,
    `Mode: ${hideAnswers ? 'UNKNOWN EXAM (Exam Safe Mode — hideAnswers=true)' : 'Guided Practice'}`,
  ];

  const safeSnapshot = sanitizeSnapshotForPrompt(input.telemetrySnapshot, hideAnswers);
  if (safeSnapshot) {
    lines.push(`Structured Bench Telemetry (JSON):\n${JSON.stringify(safeSnapshot)}`);
  }

  if (input.telemetrySummary?.trim()) {
    lines.push(`Bench Telemetry Summary: ${input.telemetrySummary.trim()}`);
  }

  if (detectedAlerts.length > 0) {
    lines.push(
      `Detected Bench Alerts: ${detectedAlerts
        .map((a) => `[${a.severity}] ${a.summary}`)
        .join('; ')}`
    );
  }

  if (input.history && input.history.length > 0) {
    const formattedHistory = input.history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Student' : 'Copilot'}: ${m.content}`)
      .join('\n');
    lines.push(`Recent Conversation:\n${formattedHistory}`);
  }

  lines.push(`Current Student Question: ${input.question}`);
  return lines.join('\n\n');
}

function buildWorkflowOfflineReply(
  plan: CopilotWorkflowPlan,
  hideAnswers: boolean
): CopilotResponse {
  const expName = EXPERIMENT_LABELS[plan.targetExperiment];
  if (plan.examSafeAssemblyOnly) {
    const reply =
      `Exam Safe Mode is active — I prepared an assembly-only workflow:\n` +
      `- Mounts each required 3D apparatus piece in valid dependency order\n` +
      `- Preserves your unknown exam sample without resetting or swapping presets\n\n` +
      `Once the rig is assembled, which diagnostic observation will you record first?`;
    return {
      reply,
      followUpPrompts: [
        'Which measurement should I check right after rig assembly?',
        'How do I verify my apparatus is ready for accurate data?',
        'What are the top technique errors to avoid in this exam?',
      ],
      examSafeMode: hideAnswers,
      source: 'offline_socratic',
      proposedWorkflow: plan,
    };
  }

  const guidingByLab: Record<CopilotExperiment, string> = {
    titration:
      'Once the bench is ready, what indicator transition or pH trend tells you to switch from fast delivery to dropwise precision?',
    salt:
      'Once the Bunsen burner is roaring blue and the rack is ready, how will you pair your flame test with wet confirmatory tests?',
    crystallization:
      'Once heating begins, how will you judge whether you have used the minimum volume of hot solvent before hot filtration?',
    distillation:
      'Once boiling chips are in and cooling water is flowing, what will the still-head thermometer show as the first fraction arrives?',
  };

  const reply =
    `Launch plan ready for ${expName}:\n` +
    `- **Build Rig & Start:** Watch each 3D apparatus piece assemble step-by-step, then apply the setup\n` +
    `- **Just Start:** Jump straight into a pre-assembled bench with the configuration applied\n\n` +
    guidingByLab[plan.targetExperiment];

  const followUpByLab: Record<CopilotExperiment, string[]> = {
    titration: [
      'How do I avoid overshooting the equivalence cliff?',
      'Why does parallax angle affect my burette reading?',
      'How do I pick the right indicator for my analyte?',
    ],
    salt: [
      'Why must the Bunsen air collar be open before a flame test?',
      'What does precipitate solubility in excess NaOH vs. NH4OH tell me?',
      'Which reagent confirms sulfate vs. chloride vs. carbonate?',
    ],
    crystallization: [
      'Why should I dissolve completely before hot gravity filtration?',
      'How does slow bench cooling compare to immediate ice-bath quenching?',
      'Why rinse vacuum-filtered crystals with ice-cold solvent?',
    ],
    distillation: [
      'When should I rotate the receiver from Forerun to Heart?',
      'How does reflux ratio change separation purity vs. speed?',
      'Why are boiling chips and condenser water mandatory before boiling?',
    ],
  };

  return {
    reply: hideAnswers ? applyExamSafeGuard(reply, plan.targetExperiment) : reply,
    followUpPrompts: followUpByLab[plan.targetExperiment],
    examSafeMode: hideAnswers,
    source: 'offline_socratic',
    proposedWorkflow: plan,
  };
}

export function buildOfflineSocraticResponse(input: CopilotRequest): CopilotResponse {
  const hideAnswers = input.isUnknownExam === true;
  const q = input.question.toLowerCase();
  const detectedAlerts = diagnoseBenchState(input.telemetrySnapshot, hideAnswers);
  const workflowPlan = parseLaunchWorkflowIntent(input.question, input.experiment, hideAnswers);

  if (workflowPlan) {
    const wfResponse = buildWorkflowOfflineReply(workflowPlan, hideAnswers);
    return {
      ...wfResponse,
      detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
    };
  }

  // If user asked to switch/reset/start a preset during an Unknown Exam, explain Exam Safe lockout
  if (
    hideAnswers &&
    /\b(?:start|launch|reset|switch|load|set\s*up|setup)\b/.test(q) &&
    /\b(?:from\s+scratch|from\s+zero|preset|experiment|titration|salt|crystallization|distillation|just\s+start)\b/.test(
      q
    )
  ) {
    return {
      reply:
        'Exam Safe Mode is active, so automated preset loading, cross-lab switching, and sample resets are locked to protect your unknown practical. ' +
        'If your 3D rig is incomplete, ask me to "assemble the apparatus rig" — otherwise, which live observation on your bench would you like to analyze next?',
      followUpPrompts: [
        'Assemble the 3D apparatus rig step by step',
        'Review my current bench technique and alerts',
        'What observation should I record next?',
      ],
      examSafeMode: true,
      source: 'offline_socratic',
      detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
    };
  }

  const examPrefix = hideAnswers
    ? 'Exam Safe Mode is active, so I will guide your reasoning without revealing the unknown value or identity. '
    : '';

  const topUrgentAlert = detectedAlerts.find(
    (a) => a.severity === 'hazard' || a.severity === 'warning'
  );

  // If the student asks to check bench status / mistakes / technique, or there is a critical hazard
  const asksForBenchCheck =
    /\b(?:wrong|mistake|alert|hazard|check\s+my\s+bench|review|what\s+should\s+i\s+do|next\s+step|status|rig|apparatus)\b/.test(
      q
    );

  if (topUrgentAlert && (topUrgentAlert.severity === 'hazard' || asksForBenchCheck)) {
    const reply = `${examPrefix}Bench check flagged: ${topUrgentAlert.summary}. ${topUrgentAlert.socraticHint}`;
    const followUpPrompts = [
      'What else should I verify on my bench right now?',
      'How does this error affect my final analytical result?',
      'Build the apparatus and start this experiment from scratch',
    ];
    return {
      reply: hideAnswers ? applyExamSafeGuard(reply, input.experiment) : reply,
      followUpPrompts: hideAnswers
        ? followUpPrompts.slice(0, 2).concat('Assemble the 3D apparatus rig step by step')
        : followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'offline_socratic',
      detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
    };
  }

  if (input.experiment === 'titration') {
    const snap =
      input.telemetrySnapshot?.experiment === 'titration' ? input.telemetrySnapshot : undefined;
    let reply: string;

    if (q.includes('indicator') || q.includes('color') || q.includes('pink') || q.includes('ph')) {
      const phNote =
        snap?.currentPh !== undefined && !(hideAnswers && snap.examDifficulty === 'strict_optical')
          ? `Your flask currently reads pH ${snap.currentPh.toFixed(2)} at ${snap.dispensedVolumeMl.toFixed(2)} mL with ${snap.indicator.replace(/_/g, ' ')}. `
          : '';
      reply =
        `${examPrefix}${phNote}An acid-base indicator transitions cleanly when its pKa lies close to the steepest vertical rise of the titration curve. ` +
        `Compare the pH region where your indicator changes color against the pH jump you observe as titrant is added dropwise—does your current indicator transition right through that steep inflection region?`;
    } else if (
      q.includes('meniscus') ||
      q.includes('parallax') ||
      q.includes('drop') ||
      q.includes('overshoot') ||
      q.includes('burette')
    ) {
      const parallaxNote = snap
        ? `Your Meniscus Zoom angle is ${snap.viewingAngleDeg.toFixed(1)}° (apparent ${snap.apparentVolumeMl.toFixed(2)} mL, flow ${snap.flowMode}). `
        : '';
      reply =
        `${examPrefix}${parallaxNote}Near the equivalence region, a single extra drop can swing the pH by several units because the remaining unreacted analyte is nearly exhausted. ` +
        `When you align the bottom of the meniscus at 0.0° eye level and switch to dropwise or half-drop delivery, what happens to the rate of pH change per 0.05 mL added?`;
    } else if (
      q.includes('molarity') ||
      q.includes('concentration') ||
      q.includes('calculate') ||
      q.includes('answer')
    ) {
      reply =
        `${examPrefix}At equivalence, moles of reactive equivalents balance: n_titrant * C_titrant * V_eq = n_analyte * C_analyte * V_analyte (using your known 0.100 M NaOH titrant and 25.00 mL analyte aliquot when applicable). ` +
        `Which measured endpoint volume and stoichiometric ratio from your balanced equation do you need to substitute into that relationship?`;
    } else if (topUrgentAlert) {
      reply = `${examPrefix}Notice on your bench: ${topUrgentAlert.summary}. ${topUrgentAlert.socraticHint}`;
    } else {
      const volNote = snap
        ? `You have dispensed ${snap.dispensedVolumeMl.toFixed(2)} mL in ${snap.flowMode} mode. `
        : '';
      reply =
        `${examPrefix}${volNote}Track how slowly the pH changes in the early region compared to the sharp inflection near the endpoint, and always slow down to dropwise addition as the color flash lingers. ` +
        `Based on your current dispensed volume and visual color persistence, are you still in the pre-equivalence region or approaching the steep equivalence cliff?`;
    }

    const followUpPrompts = [
      'How do I avoid overshooting the endpoint?',
      'Why does parallax angle skew my burette reading?',
      'How do I relate dispensed volume to unknown molarity?',
    ];

    return {
      reply: hideAnswers ? applyExamSafeGuard(reply, 'titration') : reply,
      followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'offline_socratic',
      detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
    };
  }

  if (input.experiment === 'salt') {
    const snap = input.telemetrySnapshot?.experiment === 'salt' ? input.telemetrySnapshot : undefined;
    let reply: string;

    if (q.includes('flame') || q.includes('color') || q.includes('bunsen')) {
      const bunsenNote = snap
        ? `Your Bunsen burner is in ${snap.bunsenMode} mode (last flame readout: ${snap.flameObservedLabel || 'none'}). `
        : '';
      reply =
        `${examPrefix}${bunsenNote}A clean oxidizing blue flame excites valence electrons to higher energy states, emitting characteristic wavelengths as they relax and narrowing down candidate cations. ` +
        `After noting the flame emission, which wet confirmatory reagent test will let you verify your hypothesis without relying on flame color alone?`;
    } else if (
      q.includes('precipitate') ||
      q.includes('reagent') ||
      q.includes('gas') ||
      q.includes('effervescence') ||
      q.includes('excess')
    ) {
      const pptNote =
        snap && snap.observedPrecipitates.length > 0
          ? `Tube #${snap.activeTubeIndex + 1} currently shows ${snap.observedPrecipitates.length} solid phase(s) after ${snap.addedReagents.length} reagent addition(s). `
          : '';
      reply =
        `${examPrefix}${pptNote}Selective precipitation, amphoteric redissolution, and gas evolution separate ions by Ksp and complexation chemistry. ` +
        `Observe the precipitate's color, texture, and whether it redissolves in excess alkali or dilute acid—which ion group does that behavior rule out first?`;
    } else if (topUrgentAlert) {
      reply = `${examPrefix}Notice on your bench: ${topUrgentAlert.summary}. ${topUrgentAlert.socraticHint}`;
    } else {
      reply =
        `${examPrefix}Systematic qualitative analysis works by elimination: pair a flame test under an oxidizing blue burner with targeted wet tests for the cation (NaOH / NH4OH) and anion (Dil. HCl, BaCl2, AgNO3, or Brown Ring). ` +
        `Which single test on Tube #${(snap?.activeTubeIndex ?? 0) + 1} gave the clearest positive or negative result so far, and what does it eliminate?`;
    }

    const followUpPrompts = [
      'How should I sequence preliminary vs. confirmatory tests?',
      'What does a precipitate dissolving in excess reagent indicate?',
      'Why must the Bunsen air collar be open during flame testing?',
    ];

    return {
      reply: hideAnswers ? applyExamSafeGuard(reply, 'salt') : reply,
      followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'offline_socratic',
      detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
    };
  }

  if (input.experiment === 'crystallization') {
    const snap =
      input.telemetrySnapshot?.experiment === 'crystallization'
        ? input.telemetrySnapshot
        : undefined;
    let reply: string;

    if (q.includes('cool') || q.includes('ice') || q.includes('seed') || q.includes('crystal')) {
      const tempNote = snap
        ? `Your beaker is at ${snap.temperatureC.toFixed(1)} °C (cooling: ${snap.coolingMode}, crystallized: ${snap.crystallizedMassG.toFixed(2)} g). `
        : '';
      reply =
        `${examPrefix}${tempNote}Cooling rate controls crystal lattice quality: rapid quenching traps soluble impurities inside tiny crystals, whereas slow bench cooling encourages well-formed, purer crystals before a final ice-bath chill maximizes yield. ` +
        `How does your current cooling strategy balance crystal purity against total recovered mass?`;
    } else if (q.includes('solvent') || q.includes('dissolve') || q.includes('hot') || q.includes('filter')) {
      const dissNote = snap
        ? `Currently ${snap.undissolvedSoluteG.toFixed(2)} g remains undissolved in ${snap.solventVolumeMl.toFixed(1)} mL solvent at ${snap.temperatureC.toFixed(1)} °C. `
        : '';
      reply =
        `${examPrefix}${dissNote}An ideal recrystallization uses the minimum volume of hot solvent needed to dissolve the crude solid so supersaturation is reached cleanly on cooling, with hot gravity filtration removing insoluble debris only after full dissolution. ` +
        `If you add too much solvent while heating, what will happen to your final crystal recovery once the solution cools?`;
    } else if (topUrgentAlert) {
      reply = `${examPrefix}Notice on your bench: ${topUrgentAlert.summary}. ${topUrgentAlert.socraticHint}`;
    } else {
      reply =
        `${examPrefix}Recrystallization relies on the temperature dependence of solubility: the target compound should be highly soluble near boiling and sparingly soluble when cold. ` +
        `Looking at your current temperature (${snap ? `${snap.temperatureC.toFixed(1)} °C` : 'on the bench'}) and undissolved solid mass, have you reached full dissolution before starting cooling?`;
    }

    const followUpPrompts = [
      'Why use the minimum volume of hot solvent?',
      'How does slow cooling affect purity vs. yield?',
      'When should I wash the crystals during vacuum filtration?',
    ];

    return {
      reply: hideAnswers ? applyExamSafeGuard(reply, 'crystallization') : reply,
      followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'offline_socratic',
      detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
    };
  }

  // distillation
  const snap =
    input.telemetrySnapshot?.experiment === 'distillation' ? input.telemetrySnapshot : undefined;
  let reply: string;

  if (
    q.includes('fraction') ||
    q.includes('column') ||
    q.includes('simple') ||
    q.includes('plate') ||
    q.includes('reflux') ||
    q.includes('azeotrope')
  ) {
    const colNote = snap
      ? `You are running ${snap.distillationMode} mode (reflux R = ${snap.refluxRatio.toFixed(1)}). `
      : '';
    reply =
      `${examPrefix}${colNote}Each theoretical plate in a fractionating column performs an additional vaporization-condensation cycle, and a higher reflux ratio enriches overhead vapor further in the more volatile component. ` +
      `Given your observed boiling plateaus and refractive index readings, how does increasing theoretical plates or reflux ratio change heart-cut purity versus takeoff rate?`;
  } else if (q.includes('temp') || q.includes('head') || q.includes('plateau') || q.includes('boil')) {
    const tempNote = snap
      ? `Pot is ${snap.potTempC.toFixed(1)} °C and still head is ${snap.headTempC.toFixed(1)} °C (active cut: ${snap.activeReceiver}). `
      : '';
    reply =
      `${examPrefix}${tempNote}The still-head thermometer tracks the condensation temperature of the vapor actually reaching the condenser, which holds steady during a pure or azeotropic plateau and rises sharply between fractions. ` +
      `At what head temperature did your first steady distillate plateau stabilize, and what happens to head temperature as that fraction nears exhaustion?`;
  } else if (topUrgentAlert) {
    reply = `${examPrefix}Notice on your bench: ${topUrgentAlert.summary}. ${topUrgentAlert.socraticHint}`;
  } else {
    reply =
      `${examPrefix}Effective distillation depends on boiling chips, active condenser cooling water, and controlled heating while tracking still-head temperature and refractive index across Forerun, Heart, and Tail cuts. ` +
      `How can you tell from your head-temperature curve when it is time to rotate the cow receiver to the Heart cut?`;
  }

  const followUpPrompts = [
    'When should I switch receiving flasks between fractions?',
    'Why does head temperature lag behind pot temperature?',
    'How does reflux ratio improve fractional separation?',
  ];

  return {
    reply: hideAnswers ? applyExamSafeGuard(reply, 'distillation') : reply,
    followUpPrompts,
    examSafeMode: hideAnswers,
    source: 'offline_socratic',
    detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
  };
}

export async function askSocraticCopilot(
  input: CopilotRequest
): Promise<CopilotResponse> {
  const hideAnswers = input.isUnknownExam === true;
  const detectedAlerts = diagnoseBenchState(input.telemetrySnapshot, hideAnswers);
  const deterministicWorkflow = parseLaunchWorkflowIntent(
    input.question,
    input.experiment,
    hideAnswers
  );

  const ai = createGeminiClient();
  if (!ai) {
    return buildOfflineSocraticResponse(input);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: buildUserPrompt(input, hideAnswers, detectedAlerts),
      config: {
        systemInstruction: buildSystemInstruction(input.experiment, hideAnswers, detectedAlerts),
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      console.warn(
        '[ChemLab 3D] Gemini returned empty copilot payload; using offline Socratic fallback.'
      );
      return buildOfflineSocraticResponse(input);
    }

    const parsedJson: unknown = JSON.parse(rawText);
    const validated = GeminiCopilotPayloadSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn(
        '[ChemLab 3D] Gemini copilot failed schema validation; using offline Socratic fallback.'
      );
      return buildOfflineSocraticResponse(input);
    }

    const reply = hideAnswers
      ? applyExamSafeGuard(validated.data.reply, input.experiment)
      : validated.data.reply;

    const followUpPrompts = validated.data.followUpPrompts
      .map((prompt) => (hideAnswers ? applyExamSafeGuard(prompt, input.experiment) : prompt))
      .filter((prompt) => prompt.length > 0);

    const safeWorkflow = enforceExamSafeWorkflow(
      validated.data.proposedWorkflow ?? deterministicWorkflow,
      input.experiment,
      hideAnswers
    );

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      setCachedGeminiStatus(apiKey, true);
    }

    return {
      reply: reply || buildOfflineSocraticResponse(input).reply,
      followUpPrompts:
        followUpPrompts.length > 0
          ? followUpPrompts
          : buildOfflineSocraticResponse(input).followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'gemini',
      detectedAlerts: detectedAlerts.length > 0 ? detectedAlerts : undefined,
      proposedWorkflow: safeWorkflow,
    };
  } catch (error: unknown) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      setCachedGeminiStatus(apiKey, false);
    }
    console.error(
      '[ChemLab 3D] Gemini copilot failed; falling back to offline Socratic guidance:',
      error
    );
    return buildOfflineSocraticResponse(input);
  }
}

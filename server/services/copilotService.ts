import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  CopilotExperiment,
  CopilotRequest,
  CopilotResponse,
} from '../models/copilotModels';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const GeminiCopilotPayloadSchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  followUpPrompts: z.array(z.string().trim().min(1).max(160)).min(1).max(4),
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

const COMMON_EXAM_REDACTION_RULES: Array<{ pattern: RegExp; replacement: string }> = [
  {
    pattern:
      /\b(?:the\s+)?(?:unknown|sample|mystery|hidden)\s+(?:acid|base|salt|solute|mixture|ion|cation|anion|concentration|molarity)\s+(?:is|must be|equals|=)\s+[^.!?\n]+/gi,
    replacement: '[redacted in Exam Safe Mode — deduce from your experimental observations]',
  },
];

const EXPERIMENT_EXAM_REDACTION_RULES: Record<
  CopilotExperiment,
  Array<{ pattern: RegExp; replacement: string }>
> = {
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
    {
      pattern: /\b\d+(?:\.\d+)?\s*(?:M|mol\/L|molar)\b/g,
      replacement: '[redacted concentration]',
    },
  ],
  salt: [
    {
      pattern:
        /\b(?:Cu2\+|Fe3\+|Fe2\+|Pb2\+|Zn2\+|Ba2\+|Ca2\+|Mg2\+|NH4\+|Al3\+|Cr3\+|CO3\^?2-|SO4\^?2-|Cl-|Br-|I-|NO3-|S2-|CH3COO-)(?![A-Za-z0-9_])/g,
      replacement: '[redacted ion]',
    },
    {
      pattern:
        /\b(?:copper\s*\(II\)|iron\s*\(III\)|iron\s*\(II\)|lead\s*\(II\)|barium|calcium|ammonium|carbonate|sulfate|sulphate|chloride|bromide|iodide|nitrate|CuSO4|FeCl3|Pb\(NO3\)2|BaCl2|Na2CO3|NH4Cl|KI)\b/gi,
      replacement: '[redacted ion/salt]',
    },
  ],
  crystallization: [
    {
      pattern:
        /\b(?:benzoic\s+acid|potassium\s+nitrate|copper\s*\(II\)\s+sulfate|copper\s+sulfate|potassium\s+alum|acetanilide|salicylic\s+acid|KNO3|CuSO4|C6H5COOH)\b/gi,
      replacement: '[redacted solute]',
    },
  ],
  distillation: [
    {
      pattern:
        /\b(?:ethanol[-/\s]+water|acetone[-/\s]+water|methanol[-/\s]+water|cyclohexane[-/\s]+toluene|hexane[-/\s]+toluene|ethanol|methanol|acetone|cyclohexane|toluene|hexane|isopropanol|propanol)\b/gi,
      replacement: '[redacted component]',
    },
  ],
};

export function applyExamSafeGuard(
  text: string,
  experiment: CopilotExperiment
): string {
  let sanitized = text;
  for (const rule of COMMON_EXAM_REDACTION_RULES) {
    sanitized = sanitized.replace(rule.pattern, rule.replacement);
  }
  for (const rule of EXPERIMENT_EXAM_REDACTION_RULES[experiment]) {
    sanitized = sanitized.replace(rule.pattern, rule.replacement);
  }
  return sanitized.trim();
}

function buildSystemInstruction(
  experiment: CopilotExperiment,
  hideAnswers: boolean
): string {
  const experimentLabel = EXPERIMENT_LABELS[experiment];
  const examSafeClause = hideAnswers
    ? `
STRICT EXAM SAFE MODE (SERVER-ENFORCED):
- The student is currently taking an Unknown Practical Exam.
- You MUST NEVER reveal, guess, confirm, or hint at any unknown concentrations (M / mol/L), equivalence volumes (V_eq), ion identities (cations/anions/salt names), solute names, or mixture identities/components.
- If the student asks for the answer directly, politely decline and redirect them to the specific observation, measurement, or calculation step they should perform next.`
    : `
GUIDED PRACTICE MODE:
- You may discuss general chemical principles and standard lab procedures, while still teaching via Socratic questioning so the student reasons through each step.`;

  return `You are a Socratic Undergraduate Chemistry Laboratory Instructor assisting a student at a 3D virtual lab bench (${experimentLabel}).

Teaching Style:
- Keep responses concise (2-4 sentences), technically rigorous, and encouraging.
- Use Socratic pedagogy: explain one targeted concept or experimental check, then end with 1 clear guiding question that helps the student reason from their own bench observations.
- Never overwhelm the student with a full solution walkthrough in a single turn.
- Ground your guidance in safe laboratory technique, stoichiometry, equilibria, or analytical reasoning.
${examSafeClause}

Output format:
Return ONLY valid JSON with these exact keys:
{
  "reply": "Your concise Socratic response ending with a guiding question",
  "followUpPrompts": ["Short follow-up question 1", "Short follow-up question 2", "Short follow-up question 3"]
}`;
}

function buildUserPrompt(input: CopilotRequest, hideAnswers: boolean): string {
  const lines: string[] = [
    `Active Experiment: ${EXPERIMENT_LABELS[input.experiment]} (${input.experiment})`,
    `Mode: ${hideAnswers ? 'UNKNOWN EXAM (Exam Safe Mode — hideAnswers=true)' : 'Guided Practice'}`,
  ];

  if (input.telemetrySummary?.trim()) {
    lines.push(`Bench Telemetry (non-spoiler): ${input.telemetrySummary.trim()}`);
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

export function buildOfflineSocraticResponse(input: CopilotRequest): CopilotResponse {
  const hideAnswers = input.isUnknownExam === true;
  const q = input.question.toLowerCase();
  const examPrefix = hideAnswers
    ? 'Exam Safe Mode is active, so I will guide your reasoning without revealing the unknown value or identity. '
    : '';

  if (input.experiment === 'titration') {
    let reply: string;
    if (q.includes('indicator') || q.includes('color') || q.includes('pink') || q.includes('ph')) {
      reply =
        `${examPrefix}An acid-base indicator transitions cleanly when its pKa lies close to the steepest vertical rise of the titration curve. ` +
        `Compare the pH region where your indicator changes color against the pH jump you observe as titrant is added dropwise—does your current indicator transition right through that steep inflection region?`;
    } else if (q.includes('meniscus') || q.includes('drop') || q.includes('overshoot') || q.includes('burette')) {
      reply =
        `${examPrefix}Near the equivalence region, a single extra drop can swing the pH by several units because the remaining unreacted analyte is nearly exhausted. ` +
        `When you read the bottom of the meniscus at eye level and switch to dropwise or half-drop delivery, what happens to the rate of pH change per 0.1 mL added?`;
    } else if (q.includes('molarity') || q.includes('concentration') || q.includes('calculate') || q.includes('answer')) {
      reply =
        `${examPrefix}At the equivalence point of a 1:1 monoprotic acid-base titration, moles of titrant added equal moles of analyte initially in the flask (M1V1 = M2V2). ` +
        `Which two measured volumes and one known concentration from your bench do you need to plug into that stoichiometric relationship?`;
    } else {
      reply =
        `${examPrefix}Track how slowly the pH changes in the early region compared to the sharp inflection near the endpoint, and always slow down to dropwise addition as the color flash lingers. ` +
        `Based on your current dispensed volume and pH trend, are you still in the pre-equivalence region or approaching the steep equivalence cliff?`;
    }

    const followUpPrompts = [
      'How do I avoid overshooting the endpoint?',
      'Why does the pH jump so sharply near equivalence?',
      'How do I relate dispensed volume to unknown molarity?',
    ];

    return {
      reply: hideAnswers ? applyExamSafeGuard(reply, 'titration') : reply,
      followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'offline_socratic',
    };
  }

  if (input.experiment === 'salt') {
    let reply: string;
    if (q.includes('flame') || q.includes('color')) {
      reply =
        `${examPrefix}A flame test excites valence electrons to higher energy states, emitting characteristic wavelengths as they relax, which narrows down candidate cations quickly. ` +
        `After noting the flame color, which wet confirmatory reagent test will let you verify your hypothesis without relying on flame color alone?`;
    } else if (q.includes('precipitate') || q.includes('reagent') || q.includes('gas') || q.includes('effervescence')) {
      reply =
        `${examPrefix}Selective precipitation and gas evolution separate ions by solubility product (Ksp) and acid-base reactivity. ` +
        `Observe the precipitate's color, texture, and whether it redissolves in excess reagent—what ion group does that behavior rule out first?`;
    } else {
      reply =
        `${examPrefix}Systematic qualitative analysis works by elimination: pair preliminary dry observations (appearance, flame test) with targeted wet tests for the anion and cation separately. ` +
        `Which single test have you run so far that gave the clearest positive or negative result, and what does it eliminate?`;
    }

    const followUpPrompts = [
      'How should I sequence preliminary vs. confirmatory tests?',
      'What does a precipitate dissolving in excess reagent indicate?',
      'Why is a flame test not sufficient on its own?',
    ];

    return {
      reply: hideAnswers ? applyExamSafeGuard(reply, 'salt') : reply,
      followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'offline_socratic',
    };
  }

  if (input.experiment === 'crystallization') {
    let reply: string;
    if (q.includes('cool') || q.includes('ice') || q.includes('seed') || q.includes('crystal')) {
      reply =
        `${examPrefix}Cooling rate controls crystal lattice quality: rapid quenching traps soluble impurities inside tiny crystals, whereas slow cooling encourages well-formed, purer crystals before a final ice-bath chill maximizes yield. ` +
        `How does your current cooling strategy balance crystal purity against total recovered mass?`;
    } else if (q.includes('solvent') || q.includes('dissolve') || q.includes('hot') || q.includes('filter')) {
      reply =
        `${examPrefix}An ideal recrystallization uses the minimum volume of hot solvent needed to dissolve the crude solid so supersaturation is reached cleanly on cooling, with hot gravity filtration removing insoluble debris first. ` +
        `If you add too much solvent while heating, what will happen to your final crystal recovery once the solution cools?`;
    } else {
      reply =
        `${examPrefix}Recrystallization relies on the temperature dependence of solubility: the target compound should be highly soluble near boiling and sparingly soluble when cold. ` +
        `Looking at your current temperature and dissolved mass, have you reached full dissolution before starting the cooling phase?`;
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
    };
  }

  // distillation
  let reply: string;
  if (q.includes('fraction') || q.includes('column') || q.includes('simple') || q.includes('plate')) {
    reply =
      `${examPrefix}Each theoretical plate in a fractionating column performs an additional vaporization-condensation cycle, enriching the vapor in the more volatile component. ` +
      `Given how close or far apart your observed boiling plateaus appear, why would a fractionating column sharpen the separation compared to simple distillation?`;
  } else if (q.includes('temp') || q.includes('head') || q.includes('plateau') || q.includes('boil')) {
    reply =
      `${examPrefix}The still-head thermometer tracks the condensation temperature of the vapor actually reaching the condenser, which holds steady during a pure-component plateau and rises sharply between fractions. ` +
      `At what head temperature did your first steady distillate plateau stabilize, and what happens to the head temperature as that fraction nears exhaustion?`;
  } else {
    reply =
      `${examPrefix}Effective distillation depends on steady, controlled heating so vapor rises smoothly without flooding the column, while recording head temperature versus cumulative distillate volume. ` +
      `How can you tell from your head-temperature curve when it is time to switch receiving flasks for a new fraction?`;
  }

  const followUpPrompts = [
    'When should I switch receiving flasks between fractions?',
    'Why does head temperature lag behind pot temperature?',
    'How does a fractionating column improve purity?',
  ];

  return {
    reply: hideAnswers ? applyExamSafeGuard(reply, 'distillation') : reply,
    followUpPrompts,
    examSafeMode: hideAnswers,
    source: 'offline_socratic',
  };
}

export async function askSocraticCopilot(
  input: CopilotRequest
): Promise<CopilotResponse> {
  const hideAnswers = input.isUnknownExam === true;
  const ai = createGeminiClient();
  if (!ai) {
    return buildOfflineSocraticResponse(input);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: buildUserPrompt(input, hideAnswers),
      config: {
        systemInstruction: buildSystemInstruction(input.experiment, hideAnswers),
        responseMimeType: 'application/json',
        temperature: 0.4,
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      console.warn('[ChemLab 3D] Gemini returned empty copilot payload; using offline Socratic fallback.');
      return buildOfflineSocraticResponse(input);
    }

    const parsedJson: unknown = JSON.parse(rawText);
    const validated = GeminiCopilotPayloadSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn('[ChemLab 3D] Gemini copilot failed schema validation; using offline Socratic fallback.');
      return buildOfflineSocraticResponse(input);
    }

    const reply = hideAnswers
      ? applyExamSafeGuard(validated.data.reply, input.experiment)
      : validated.data.reply;

    const followUpPrompts = validated.data.followUpPrompts
      .map((prompt) => (hideAnswers ? applyExamSafeGuard(prompt, input.experiment) : prompt))
      .filter((prompt) => prompt.length > 0);

    return {
      reply: reply || buildOfflineSocraticResponse(input).reply,
      followUpPrompts:
        followUpPrompts.length > 0
          ? followUpPrompts
          : buildOfflineSocraticResponse(input).followUpPrompts,
      examSafeMode: hideAnswers,
      source: 'gemini',
    };
  } catch (error: unknown) {
    console.error('[ChemLab 3D] Gemini copilot failed; falling back to offline Socratic guidance:', error);
    return buildOfflineSocraticResponse(input);
  }
}

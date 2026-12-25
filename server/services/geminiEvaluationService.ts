import { GoogleGenAI } from '@google/genai';
import {
  EvaluateTitrationRequest,
  TitrationEvaluationResponse,
  TitrationEvaluationResponseSchema,
  buildFallbackTitrationEvaluation,
  resolveAcidCategory,
  resolveIndicatorName,
} from '../models/titrationEvaluation';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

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

function buildTitrationPrompt(input: EvaluateTitrationRequest): string {
  const volumeError = Math.abs(input.dispensedVolume - input.theoreticalVeq);
  const percentError = ((volumeError / input.theoreticalVeq) * 100).toFixed(2);
  const indicatorName = resolveIndicatorName(input.indicatorUsed);
  const acidCategory = resolveAcidCategory(input);
  const titrationKind =
    acidCategory === 'redox_oxalate'
      ? 'Redox Titration (KMnO4 / H2C2O4)'
      : acidCategory === 'diprotic'
      ? 'Diprotic Acid-Base Titration (H2SO4 + 2 NaOH)'
      : acidCategory === 'triprotic'
      ? 'Polyprotic Acid-Base Titration (H3PO4 + 3 NaOH)'
      : 'Acid-Base Titration';

  return `You are a Senior Chemistry Laboratory Instructor evaluating an undergraduate student's 3D Virtual ${titrationKind} experiment.

Experiment Details:
- Title: ${input.experimentName}
- Analyte: ${input.analyte}
- Titrant: ${input.titrant}
- Indicator Used: ${indicatorName}
- Theoretical Equivalence Volume: ${input.theoreticalVeq} mL
- Student Final Dispensed Volume: ${input.dispensedVolume.toFixed(2)} mL
- Absolute Volume Deviation: ${volumeError.toFixed(2)} mL (${percentError}% error)
- Final Solution pH: ${input.finalPh.toFixed(2)}
- Solution Color: ${input.colorObserved}
- Safety & Protocol Integrity: ${input.integrityScore}/100
- Recent Student Actions: ${JSON.stringify(input.actionLog.slice(-10))}

Provide an authoritative, encouraging, and technically rigorous evaluation in valid JSON with these exact keys:
{
  "grade": "Letter grade (A+, A, A-, B+, B, C, or Needs Improvement)",
  "score": number (0 to 100),
  "summary": "1-2 sentence executive assessment of the titration result",
  "stoichiometry": "The balanced chemical and net ionic equation",
  "indicatorMechanism": "Scientific explanation of ${indicatorName} indicator equilibrium, transition behavior, and suitability for this titration",
  "techniqueFeedback": "Specific feedback on titrant delivery rate (dropwise vs stream), meniscus parallax/reading, and endpoint sharpness",
  "safetyNotes": "Crucial lab safety advice regarding corrosive acids and bases"
}`;
}

export async function evaluateTitrationWithAi(
  input: EvaluateTitrationRequest
): Promise<TitrationEvaluationResponse> {
  const ai = createGeminiClient();
  if (!ai) {
    return buildFallbackTitrationEvaluation(input);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: buildTitrationPrompt(input),
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      console.warn('[ChemLab 3D] Gemini returned empty evaluation payload; using deterministic fallback.');
      return buildFallbackTitrationEvaluation(input);
    }

    const parsedJson: unknown = JSON.parse(rawText);
    const validated = TitrationEvaluationResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn(
        '[ChemLab 3D] Gemini evaluation failed schema validation; using deterministic fallback.'
      );
      return buildFallbackTitrationEvaluation(input);
    }

    return validated.data;
  } catch (error: unknown) {
    console.error('[ChemLab 3D] Gemini evaluation failed; falling back to deterministic evaluation:', error);
    return buildFallbackTitrationEvaluation(input);
  }
}

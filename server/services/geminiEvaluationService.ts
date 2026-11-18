import { GoogleGenAI } from '@google/genai';
import {
  EvaluateTitrationRequest,
  TitrationEvaluationResponse,
  buildFallbackTitrationEvaluation,
} from '../models/titrationEvaluation';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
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

  return `You are a Senior Chemistry Laboratory Instructor evaluating an undergraduate student's 3D Virtual Acid-Base Titration experiment.

Experiment Details:
- Title: ${input.experimentName}
- Analyte: ${input.analyte}
- Titrant: ${input.titrant}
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
  "indicatorMechanism": "Scientific explanation of phenolphthalein indicator equilibrium (colorless to light pink at pH 8.2 - 10.0)",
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

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash',
    contents: buildTitrationPrompt(input),
    config: {
      responseMimeType: 'application/json',
    },
  });

  return JSON.parse(response.text || '{}') as TitrationEvaluationResponse;
}

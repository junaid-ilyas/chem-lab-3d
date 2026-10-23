import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

// Initialize Gemini SDK with User-Agent requirement
const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// POST /api/ai/evaluate-titration
app.post('/api/ai/evaluate-titration', async (req, res) => {
  try {
    const {
      experimentName = 'Acid-Base Titration (HCl + NaOH)',
      analyte = '25.00 mL of 0.100 M HCl',
      titrant = '0.100 M NaOH',
      theoreticalVeq = 25.00,
      dispensedVolume = 0,
      finalPh = 7.0,
      theoreticalEqPh = req.body.acidType === 'acetic_acid' ? 8.64 : 7.0,
      colorObserved = 'faint pink',
      actionLog = [],
      integrityScore = 100,
    } = req.body;

    const volumeError = Math.abs(dispensedVolume - theoreticalVeq);
    const percentError = ((volumeError / theoreticalVeq) * 100).toFixed(2);

    const isWeakAcid = req.body.acidType === 'acetic_acid' || (analyte && analyte.includes('CH3COOH'));

    if (!ai) {
      // Deterministic fallback if API key is not yet set
      const score = Math.max(0, Math.min(100, Math.round(100 - volumeError * 8)));
      return res.json({
        grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D',
        score,
        summary: isWeakAcid
          ? `Standardization of CH3COOH (weak acid) with NaOH completed with ${percentError}% equivalence volume error (${dispensedVolume.toFixed(2)} mL dispensed vs ${theoreticalVeq.toFixed(2)} mL theoretical at modeled pH ${theoreticalEqPh.toFixed(2)}).`
          : `Standardization of HCl with NaOH completed with ${percentError}% equivalence volume error (${dispensedVolume.toFixed(2)} mL dispensed vs ${theoreticalVeq.toFixed(2)} mL theoretical).`,
        stoichiometry: isWeakAcid
          ? 'CH3COOH (aq) + NaOH (aq) → CH3COONa (aq) + H2O (l) [Net: CH3COOH + OH- → CH3COO- + H2O]'
          : 'HCl (aq) + NaOH (aq) → NaCl (aq) + H2O (l) [Net: H+ + OH- → H2O]',
        indicatorMechanism: isWeakAcid
          ? `Phenolphthalein is optimal for weak acid titrations because its transition range (pH 8.2 - 10.0) envelops the basic equivalence point (modeled pH ${theoreticalEqPh.toFixed(2)}) caused by acetate ion hydrolysis.`
          : 'Phenolphthalein undergoes structural deprotonation above pH 8.2, converting from its colorless lactone form into a vibrant pink quinoid dianion.',
        techniqueFeedback: volumeError <= 0.2
          ? 'Excellent dropwise precision near the equivalence point. Meniscus was leveled properly with minimal overshoot.'
          : volumeError <= 1.0
          ? 'Good attempt. Near the equivalence region, transition from rapid flow to dropwise addition (+0.1 mL or half-drops) to avoid overshooting the pink endpoint.'
          : isWeakAcid
          ? 'Significant titrant overshoot. The acetate buffer region lies near the pKa; after buffer capacity is exhausted, pH rises sharply through the basic equivalence region.'
          : 'Significant titrant overshoot. Remember that strong acid-strong base titration curves exhibit an extremely steep vertical pH jump between pH 4 and 10 with just a few drops of excess base.',
        safetyNotes: 'Wear chemical splash goggles and nitrile gloves. In case of alkaline or acid splash, flush immediately with eyewash for 15 minutes.'
      });
    }

    const prompt = `You are a Senior Chemistry Laboratory Instructor evaluating an undergraduate student's 3D Virtual Acid-Base Titration experiment.

Experiment Details:
- Title: ${experimentName}
- Analyte: ${analyte}
- Titrant: ${titrant}
- Theoretical Equivalence Volume: ${theoreticalVeq} mL
- Student Final Dispensed Volume: ${dispensedVolume.toFixed(2)} mL
- Absolute Volume Deviation: ${volumeError.toFixed(2)} mL (${percentError}% error)
- Final Solution pH: ${finalPh.toFixed(2)}
- Solution Color: ${colorObserved}
- Safety & Protocol Integrity: ${integrityScore}/100
- Recent Student Actions: ${JSON.stringify(actionLog.slice(-10))}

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

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return res.json(parsed);
  } catch (error: any) {
    console.error('AI Evaluation error:', error);
    return res.status(500).json({
      error: 'Failed to generate AI evaluation dossier',
      details: error.message,
    });
  }
});

// Configure Vite middleware in dev or static files in production
const isProd = process.env.NODE_ENV === 'production';
if (!isProd) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.resolve(__dirname, 'dist')));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
  });
}

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[ChemLab 3D] Full-stack server running on http://0.0.0.0:${PORT}`);
});

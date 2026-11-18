import { Request, Response } from 'express';
import { EvaluateTitrationRequestSchema } from '../models/titrationEvaluation';
import { evaluateTitrationWithAi } from '../services/geminiEvaluationService';

export async function postEvaluateTitration(req: Request, res: Response): Promise<Response> {
  const parsed = EvaluateTitrationRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid titration evaluation payload',
      issues: parsed.error.issues,
    });
  }

  try {
    const evaluation = await evaluateTitrationWithAi(parsed.data);
    return res.json(evaluation);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('AI Evaluation error:', error);
    return res.status(500).json({
      error: 'Failed to generate AI evaluation dossier',
      details: message,
    });
  }
}

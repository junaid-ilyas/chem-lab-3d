import { Request, Response } from 'express';
import { CopilotRequestSchema } from '../models/copilotModels';
import { EvaluateTitrationRequestSchema } from '../models/titrationEvaluation';
import { askSocraticCopilot, checkGeminiApiOnline } from '../services/copilotService';
import { evaluateTitrationWithAi } from '../services/geminiEvaluationService';

export async function postEvaluateTitration(req: Request, res: Response): Promise<Response> {
  const parsed = EvaluateTitrationRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid titration evaluation payload',
      issues: parsed.error.issues,
    });
  }

  const evaluation = await evaluateTitrationWithAi(parsed.data);
  return res.json(evaluation);
}

export async function postCopilot(req: Request, res: Response): Promise<Response> {
  const parsed = CopilotRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid copilot request payload',
      issues: parsed.error.issues,
    });
  }

  const response = await askSocraticCopilot(parsed.data);
  return res.json(response);
}

export async function getAiStatus(_req: Request, res: Response): Promise<Response> {
  const online = await checkGeminiApiOnline();
  return res.json({ online });
}

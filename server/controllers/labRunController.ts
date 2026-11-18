import { Response } from 'express';
import { getStore } from '../config/database';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { CreateLabRunSchema } from '../models/labRunModels';

export async function getLabRuns(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const store = getStore();
  const runs = await store.listLabRunsByUser(req.authUser!.id);
  return res.json({ runs, storageMode: store.storageMode });
}

export async function postLabRun(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const parsed = CreateLabRunSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid lab run payload',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  const run = await store.createLabRun(req.authUser!.id, parsed.data);
  return res.status(201).json({ run });
}

export async function deleteLabRun(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const runIdParam = req.params.id;
  const runId = Array.isArray(runIdParam) ? runIdParam[0] : runIdParam;
  if (!runId) {
    return res.status(400).json({ error: 'Run ID is required' });
  }

  const store = getStore();
  const deleted = await store.deleteLabRun(req.authUser!.id, runId);
  if (!deleted) {
    return res.status(404).json({ error: 'Saved lab run not found' });
  }
  return res.json({ ok: true });
}

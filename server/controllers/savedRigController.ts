import { Response } from 'express';
import { getStore } from '../config/database';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { ExperimentKindSchema } from '../models/labRunModels';
import { SaveRigSchema } from '../models/savedRigModels';

export async function getSavedRigs(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const store = getStore();
  const rawExp = req.query.experiment;
  let experiment: ReturnType<typeof ExperimentKindSchema.parse> | undefined;

  if (typeof rawExp === 'string' && rawExp.length > 0) {
    const parsedExp = ExperimentKindSchema.safeParse(rawExp);
    if (!parsedExp.success) {
      return res.status(400).json({ error: 'Invalid experiment filter' });
    }
    experiment = parsedExp.data;
  }

  const rigs = await store.listSavedRigsByUser(req.authUser!.id, experiment);
  return res.json({ rigs, storageMode: store.storageMode });
}

export async function postSavedRig(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const parsed = SaveRigSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid saved rig payload',
      issues: parsed.error.issues,
    });
  }

  const store = getStore();
  const rig = await store.saveRig(req.authUser!.id, parsed.data);
  return res.status(201).json({ rig });
}

export async function deleteSavedRig(req: AuthenticatedRequest, res: Response): Promise<Response> {
  const rigIdParam = req.params.id;
  const rigId = Array.isArray(rigIdParam) ? rigIdParam[0] : rigIdParam;
  if (!rigId) {
    return res.status(400).json({ error: 'Rig ID is required' });
  }

  const store = getStore();
  const deleted = await store.deleteSavedRig(req.authUser!.id, rigId);
  if (!deleted) {
    return res.status(404).json({ error: 'Saved rig not found' });
  }
  return res.json({ ok: true });
}

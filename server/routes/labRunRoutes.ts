import { Router } from 'express';
import {
  deleteLabRun,
  getLabRuns,
  postLabRun,
} from '../controllers/labRunController';
import { requireAuth } from '../middleware/authMiddleware';

export const labRunRouter = Router();

labRunRouter.use(requireAuth);
labRunRouter.get('/', getLabRuns);
labRunRouter.post('/', postLabRun);
labRunRouter.delete('/:id', deleteLabRun);

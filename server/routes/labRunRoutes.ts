import { Router } from 'express';
import {
  deleteLabRun,
  getLabRuns,
  postLabRun,
} from '../controllers/labRunController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/errorHandler';

export const labRunRouter = Router();

labRunRouter.use(requireAuth);
labRunRouter.get('/', asyncHandler(getLabRuns));
labRunRouter.post('/', asyncHandler(postLabRun));
labRunRouter.delete('/:id', asyncHandler(deleteLabRun));

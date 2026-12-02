import { Router } from 'express';
import {
  deleteLabRun,
  getLabRunCertificate,
  getLabRuns,
  postLabRun,
} from '../controllers/labRunController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/errorHandler';

export const labRunRouter = Router();

labRunRouter.use(requireAuth);
labRunRouter.get('/', asyncHandler(getLabRuns));
labRunRouter.post('/', asyncHandler(postLabRun));
labRunRouter.get('/:id/certificate', asyncHandler(getLabRunCertificate));
labRunRouter.delete('/:id', asyncHandler(deleteLabRun));

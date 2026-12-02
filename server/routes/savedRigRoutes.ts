import { Router } from 'express';
import {
  deleteSavedRig,
  getSavedRigs,
  postSavedRig,
} from '../controllers/savedRigController';
import { requireAuth } from '../middleware/authMiddleware';
import { asyncHandler } from '../middleware/errorHandler';

export const savedRigRouter = Router();

savedRigRouter.use(requireAuth);
savedRigRouter.get('/', asyncHandler(getSavedRigs));
savedRigRouter.post('/', asyncHandler(postSavedRig));
savedRigRouter.delete('/:id', asyncHandler(deleteSavedRig));

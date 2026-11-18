import { Router } from 'express';
import { postEvaluateTitration } from '../controllers/aiController';

export const aiRouter = Router();

aiRouter.post('/evaluate-titration', postEvaluateTitration);

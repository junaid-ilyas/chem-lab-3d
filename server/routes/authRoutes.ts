import { Router } from 'express';
import {
  getMe,
  postLogin,
  postLogout,
  postRegister,
} from '../controllers/authController';

export const authRouter = Router();

authRouter.get('/me', getMe);
authRouter.post('/register', postRegister);
authRouter.post('/login', postLogin);
authRouter.post('/logout', postLogout);

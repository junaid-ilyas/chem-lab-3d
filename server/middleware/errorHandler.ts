import { NextFunction, Request, RequestHandler, Response } from 'express';

type AsyncRequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown> | unknown;

export function asyncHandler(fn: AsyncRequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

interface HttpLikeError {
  status?: number;
  statusCode?: number;
  type?: string;
  code?: number | string;
  message?: string;
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as HttpLikeError;
  if (record.code === 11000) return true;
  if (typeof record.message === 'string' && record.message.includes('E11000')) {
    return true;
  }
  return false;
}

export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (isMongoDuplicateKeyError(err)) {
    res.status(409).json({
      error: 'A record with those unique details already exists.',
    });
    return;
  }

  if (err && typeof err === 'object') {
    const httpErr = err as HttpLikeError;
    if (httpErr.type === 'entity.too.large' || httpErr.status === 413 || httpErr.statusCode === 413) {
      res.status(413).json({
        error: 'Request payload is too large.',
      });
      return;
    }
    if (
      err instanceof SyntaxError &&
      (httpErr.status === 400 || httpErr.statusCode === 400 || httpErr.type === 'entity.parse.failed')
    ) {
      res.status(400).json({
        error: 'Invalid JSON request body.',
      });
      return;
    }
  }

  console.error('[ChemLab 3D] Unhandled server error:', err);
  res.status(500).json({
    error: 'Internal server error.',
  });
}

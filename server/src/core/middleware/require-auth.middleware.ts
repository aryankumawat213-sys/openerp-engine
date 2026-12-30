import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../auth/jwt.js';
import { AppError } from '../errors/app-error.js';

export const requireAuth: RequestHandler = (req, _res, next) => {
  const authHeader = req.header('authorization');

  if (!authHeader) {
    throw AppError.unauthorized('Missing Authorization header');
  }

  const [scheme, token] = authHeader.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw AppError.unauthorized('Authorization header must use Bearer token format');
  }

  const payload = verifyAccessToken(token);

  req.auth = {
    userId: payload.sub,
    email: payload.email,
  };

  next();
};

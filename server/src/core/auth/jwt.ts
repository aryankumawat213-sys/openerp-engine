import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../errors/app-error.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

const JWT_HEADER_ENCODED = Buffer.from(
  JSON.stringify({ alg: 'HS256', typ: 'JWT' })
).toString('base64url');

function signSegment(signingInput: string, secret: string): string {
  return createHmac('sha256', secret).update(signingInput).digest('base64url');
}

export function signAccessToken(
  subject: { userId: string; email: string },
  expiresInSeconds = env.JWT_EXPIRES_IN_SECONDS
): { token: string; expiresIn: number } {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const payload: AccessTokenPayload = {
    sub: subject.userId,
    email: subject.email,
    iat: nowSeconds,
    exp: nowSeconds + expiresInSeconds,
  };

  const payloadEncoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${JWT_HEADER_ENCODED}.${payloadEncoded}`;
  const signature = signSegment(signingInput, env.JWT_SECRET);

  return {
    token: `${signingInput}.${signature}`,
    expiresIn: expiresInSeconds,
  };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw AppError.unauthorized('Invalid access token');
  }

  const [headerEncoded, payloadEncoded, signatureEncoded] = parts;
  if (!headerEncoded || !payloadEncoded || !signatureEncoded) {
    throw AppError.unauthorized('Invalid access token');
  }

  let header: { alg?: unknown; typ?: unknown };
  try {
    header = JSON.parse(Buffer.from(headerEncoded, 'base64url').toString('utf8'));
  } catch {
    throw AppError.unauthorized('Invalid access token');
  }

  if (header.alg !== 'HS256' || header.typ !== 'JWT') {
    throw AppError.unauthorized('Unsupported token algorithm');
  }

  const expectedSignature = signSegment(`${headerEncoded}.${payloadEncoded}`, env.JWT_SECRET);
  const actualBuf = Buffer.from(signatureEncoded, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');

  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    throw AppError.unauthorized('Invalid access token signature');
  }

  let payload: Partial<AccessTokenPayload>;
  try {
    payload = JSON.parse(Buffer.from(payloadEncoded, 'base64url').toString('utf8'));
  } catch {
    throw AppError.unauthorized('Invalid access token payload');
  }

  if (
    typeof payload.sub !== 'string' ||
    typeof payload.email !== 'string' ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number'
  ) {
    throw AppError.unauthorized('Invalid access token payload');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSeconds) {
    throw AppError.unauthorized('Access token has expired');
  }

  return payload as AccessTokenPayload;
}

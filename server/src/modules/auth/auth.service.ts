import { signAccessToken } from '../../core/auth/jwt.js';
import { hashPassword, verifyPassword } from '../../core/auth/password.js';
import { AppError } from '../../core/errors/app-error.js';
import { db } from '../../prisma/db.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function toPublicUser(user: {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export const authService = {
  async register(input: RegisterInput) {
    const passwordHash = await hashPassword(input.password);

    const user = await db.orm.public.User.create({
      email: input.email,
      name: input.name,
      passwordHash,
    });

    const { token, expiresIn } = signAccessToken({
      userId: user.id,
      email: user.email,
    });

    return {
      user: toPublicUser(user),
      accessToken: token,
      tokenType: 'Bearer' as const,
      expiresIn,
    };
  },

  async login(input: LoginInput) {
    const user = await db.orm.public.User.whereUnique({ email: input.email }).first();

    if (!user || !user.passwordHash) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const isValid = await verifyPassword(input.password, user.passwordHash);
    if (!isValid) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const { token, expiresIn } = signAccessToken({
      userId: user.id,
      email: user.email,
    });

    return {
      user: toPublicUser(user),
      accessToken: token,
      tokenType: 'Bearer' as const,
      expiresIn,
    };
  },

  async getCurrentUser(userId: string) {
    const user = await db.orm.public.User.whereUnique({ id: userId })
      .select('id', 'email', 'name', 'createdAt', 'updatedAt')
      .first();

    if (!user) {
      throw AppError.unauthorized('Authenticated user no longer exists');
    }

    const memberships = await db.orm.public.Membership.where({ userId })
      .include('organization')
      .all();

    return {
      ...user,
      memberships,
    };
  },
};

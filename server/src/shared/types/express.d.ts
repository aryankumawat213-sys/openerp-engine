import type { MembershipRole } from '../../core/auth/permissions.js';

export interface AuthContext {
  userId: string;
  email: string;
}

export interface MembershipContext {
  id: string;
  organizationId: string;
  userId: string;
  role: MembershipRole;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      membership?: MembershipContext;
    }
  }
}

export {};

import { UserRole } from '@prisma/client';

export interface JwtPayload {
  sub: string;       // User UUID (Immutable subject)
  role: UserRole;    // User Role (USER | ADMIN)
}

export interface RequestUser {
  id: string;
  role: UserRole;
}

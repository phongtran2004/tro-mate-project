import { UserRole, UserStatus } from '@prisma/client';

export interface UserResponseDto {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  phoneNumber: string | null;
  phoneVerified: boolean;
  hasVerifiedPhone: boolean;
  createdAt: Date;
  wallet?: {
    id: string;
    balance: number;
    status: string;
  } | null;
  isLandlord?: boolean;
  hasActiveListing?: boolean;
  listingCount?: number;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // in seconds
  tokenType: string;
  user: UserResponseDto;
}

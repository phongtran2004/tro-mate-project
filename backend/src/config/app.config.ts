import { registerAs } from '@nestjs/config';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  corsOrigin: string;
  jwt: {
    accessSecret: string;
    accessExpiresIn: string;
    refreshSecret: string;
    refreshExpiresIn: string;
  };
  cloudinary: {
    cloudName: string;
    apiKey: string;
    apiSecret: string;
  };
  payos: {
    clientId: string;
    apiKey: string;
    checksumKey: string;
    mockMode: boolean;
    payoutClientId?: string;
    payoutApiKey?: string;
    payoutChecksumKey?: string;
    fixieUrl?: string;
  };
  ai: {
    geminiApiKey: string;
    provider: string;
    model: string;
  };
  osrm: {
    /** Địa chỉ OSRM tự cài; chuỗi rỗng = tắt, chỉ dùng công thức ước tính. */
    url: string;
    timeoutMs: number;
  };
}

export default registerAs('app', (): AppConfig => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  jwt: {
    accessSecret:
      process.env.JWT_ACCESS_SECRET ||
      'default_jwt_access_secret_tro_mate_2026',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshSecret:
      process.env.JWT_REFRESH_SECRET ||
      'default_jwt_refresh_secret_tro_mate_2026',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  payos: {
    clientId: process.env.PAYOS_CLIENT_ID || '',
    apiKey: process.env.PAYOS_API_KEY || '',
    checksumKey: process.env.PAYOS_CHECKSUM_KEY || '',
    payoutClientId: process.env.PAYOS_PAYOUT_CLIENT_ID || '',
    payoutApiKey: process.env.PAYOS_PAYOUT_API_KEY || '',
    payoutChecksumKey: process.env.PAYOS_PAYOUT_CHECKSUM_KEY || '',
    fixieUrl: process.env.FIXIE_URL || process.env.PAYOS_PAYOUT_PROXY_URL || '',
    mockMode:
      process.env.PAYOS_MOCK_MODE === 'true' ||
      !process.env.PAYOS_CLIENT_ID ||
      !process.env.PAYOS_API_KEY,
  },
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    provider: process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : 'mock'),
    model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
  },
  osrm: {
    // Không khai báo thì dùng OSRM trên máy (cổng 5005); khai báo rỗng để tắt hẳn
    url: process.env.OSRM_URL ?? 'http://localhost:5005',
    timeoutMs: parseInt(process.env.OSRM_TIMEOUT_MS || '1500', 10),
  },
}));


import { createPublicKey, createVerify, KeyObject } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Nơi Google công bố khóa công khai dùng để ký Firebase ID token. */
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SECONDS = 60;
const DEFAULT_KEY_TTL_MS = 60 * 60 * 1000;

interface FirebaseIdTokenPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  phone_number?: string;
}

/**
 * Xác minh Firebase ID token (kết quả của Firebase Phone Auth ở trình duyệt).
 *
 * Token là JWT ký RS256 bằng khóa của Google. Chỉ khi chữ ký hợp lệ, token còn hạn và được
 * phát hành cho đúng dự án Firebase của Trọ Mate thì số điện thoại trong token mới được tin.
 * Thiếu cấu hình hoặc không tải được khóa thì từ chối (fail closed).
 */
@Injectable()
export class FirebaseTokenVerifierService {
  private readonly logger = new Logger(FirebaseTokenVerifierService.name);
  private cachedKeys: Record<string, string> = {};
  private cachedKeysExpireAt = 0;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Trả về số điện thoại đã được Firebase xác minh, ở dạng nội địa (0xxxxxxxxx),
   * hoặc null nếu token không hợp lệ.
   */
  async verifyPhoneNumber(idToken: string | undefined | null): Promise<string | null> {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    if (!idToken || !projectId) {
      if (idToken && !projectId) {
        this.logger.warn(
          'FIREBASE_PROJECT_ID is not configured: Firebase ID tokens are rejected.',
        );
      }
      return null;
    }

    try {
      const parts = idToken.split('.');
      if (parts.length !== 3) return null;
      const [headerB64, payloadB64, signatureB64] = parts;

      const header = this.decodeSegment<{ alg?: string; kid?: string }>(headerB64);
      if (header.alg !== 'RS256' || !header.kid) return null;

      const key = await this.getPublicKey(header.kid);
      if (!key) return null;

      const verifier = createVerify('RSA-SHA256');
      verifier.update(`${headerB64}.${payloadB64}`);
      if (!verifier.verify(key, Buffer.from(signatureB64, 'base64url'))) {
        return null;
      }

      const payload = this.decodeSegment<FirebaseIdTokenPayload>(payloadB64);
      const now = Math.floor(Date.now() / 1000);
      if (payload.aud !== projectId) return null;
      if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
      if (!payload.sub) return null;
      if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
      if (typeof payload.iat !== 'number' || payload.iat > now + CLOCK_SKEW_SECONDS) {
        return null;
      }
      if (!payload.phone_number) return null;

      return payload.phone_number.replace(/^\+84/, '0');
    } catch (error: any) {
      this.logger.warn(`Firebase ID token rejected: ${error?.message}`);
      return null;
    }
  }

  private decodeSegment<T>(segment: string): T {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf-8')) as T;
  }

  private async getPublicKey(kid: string): Promise<KeyObject | null> {
    if (!this.cachedKeys[kid] || Date.now() >= this.cachedKeysExpireAt) {
      const loaded = await this.loadPublicKeys();
      this.cachedKeys = loaded.keys;
      this.cachedKeysExpireAt = Date.now() + loaded.ttlMs;
    }
    const pem = this.cachedKeys[kid];
    return pem ? createPublicKey(pem) : null;
  }

  /** Tải bộ khóa công khai hiện hành của Google; tách riêng để kiểm thử thay thế được. */
  protected async loadPublicKeys(): Promise<{
    keys: Record<string, string>;
    ttlMs: number;
  }> {
    const response = await fetch(FIREBASE_CERTS_URL, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      throw new Error(`Cannot load Firebase public keys (HTTP ${response.status})`);
    }
    const keys = (await response.json()) as Record<string, string>;
    const maxAge = /max-age=(\d+)/.exec(response.headers.get('cache-control') || '');
    return {
      keys,
      ttlMs: maxAge ? Number(maxAge[1]) * 1000 : DEFAULT_KEY_TTL_MS,
    };
  }
}

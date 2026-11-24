import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

/**
 * Xác thực tùy chọn cho các endpoint công khai.
 *
 * Chỉ nhận diện người dùng khi access token có chữ ký hợp lệ và còn hạn. Token sai, hết hạn hoặc tự
 * chế đều được coi là khách vãng lai, nên không ai có thể mạo danh người khác để đọc thông tin cá nhân
 * hay ghi hành vi vào tài khoản của họ.
 */
@Injectable()
export class OptionalUserResolver {
  constructor(private readonly jwtService: JwtService) {}

  resolveUserId(req: Pick<Request, 'headers'>): string | undefined {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
    try {
      const payload = this.jwtService.verify<{ sub?: string }>(
        authHeader.substring(7),
      );
      return typeof payload?.sub === 'string' ? payload.sub : undefined;
    } catch {
      return undefined;
    }
  }
}

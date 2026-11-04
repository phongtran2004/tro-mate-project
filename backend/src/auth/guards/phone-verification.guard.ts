import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { REQUIRE_PHONE_VERIFICATION_KEY } from '../decorators/require-phone-verification.decorator';
import { RequestUser } from '../interfaces/jwt-payload.interface';

@Injectable()
export class PhoneVerificationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isRequired = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_PHONE_VERIFICATION_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If the endpoint does not require phone verification, pass through
    if (!isRequired) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as RequestUser;

    if (!user || !user.id) {
      throw new UnauthorizedException(
        'Yêu cầu xác thực tài khoản trước khi thực hiện thao tác này',
      );
    }

    // Admin role bypasses phone requirement for administrative and moderation operations
    if (user.role === 'ADMIN') {
      return true;
    }

    // Dynamic database check: existence of PhoneNumber is the single source of truth
    const phoneRecord = await this.prisma.phoneNumber.findUnique({
      where: { userId: user.id },
      select: { number: true },
    });

    if (!phoneRecord) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'PHONE_VERIFICATION_REQUIRED',
        message: 'Chức năng này yêu cầu tài khoản đã xác thực số điện thoại.',
      });
    }

    // Attach verified phone number to request for downstream controller handlers
    request.userPhone = phoneRecord.number;

    return true;
  }
}

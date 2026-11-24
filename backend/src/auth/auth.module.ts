import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PhoneVerificationGuard } from './guards/phone-verification.guard';
import { RolesGuard } from './guards/roles.guard';
import { OTP_SERVICE } from './interfaces/otp-service.interface';
import { FirebaseTokenVerifierService } from './services/firebase-token-verifier.service';
import { NotificationOtpService } from './services/notification-otp.service';
import { OptionalUserResolver } from './services/optional-user.resolver';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret:
          configService.get<string>('app.jwt.accessSecret') ||
          'default_jwt_access_secret_tro_mate_2026',
        signOptions: {
          expiresIn: (configService.get<string>('app.jwt.accessExpiresIn') ||
            '15m') as any,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    PhoneVerificationGuard,
    FirebaseTokenVerifierService,
    OptionalUserResolver,
    {
      provide: OTP_SERVICE,
      useClass: NotificationOtpService,
    },
  ],
  exports: [
    AuthService,
    JwtAuthGuard,
    RolesGuard,
    PhoneVerificationGuard,
    JwtModule,
    OptionalUserResolver,
  ],
})
export class AuthModule {}

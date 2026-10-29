import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import appConfig from './config/app.config';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { PhoneVerificationGuard } from './auth/guards/phone-verification.guard';
import { PropertiesModule } from './properties/properties.module';
import { ListingsModule } from './listings/listings.module';
import { CatalogModule } from './catalog/catalog.module';
import { EngagementModule } from './engagement/engagement.module';
import { AccountsModule } from './accounts/accounts.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { UploadModule } from './upload/upload.module';
import { RealtimeModule } from './realtime/realtime.module';
import { AiModule } from './ai/ai.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
      validate: validateEnv,
      envFilePath: ['.env.local', '.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    PrismaModule,
    HealthModule,
    AuthModule,
    RealtimeModule,
    UploadModule,
    PropertiesModule,
    ListingsModule,
    CatalogModule,
    EngagementModule,
    AccountsModule,
    DiscoveryModule,
    AiModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PhoneVerificationGuard },
  ],
})
export class AppModule {}

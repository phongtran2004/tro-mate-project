import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ListingsController } from './listings.controller';
import { ListingsService } from './listings.service';
import { QueryParserService } from './search/query-parser.service';
import { AutoRepostCronService } from './auto-repost.cron';
import { DuplicateDetectionService } from './duplicate/duplicate-detection.service';
import { AvailabilityCheckService } from './availability/availability-check.service';
import { LandlordStatsService } from './stats/landlord-stats.service';
import { AccountsModule } from '../accounts/accounts.module';
import { AiModule } from '../ai/ai.module';
import { AuthModule } from '../auth/auth.module';
import { DiscoveryModule } from '../discovery/discovery.module';
import { PropertiesModule } from '../properties/properties.module';

@Module({
  imports: [ScheduleModule.forRoot(), AccountsModule, AiModule, AuthModule, DiscoveryModule, PropertiesModule],
  controllers: [ListingsController],
  providers: [ListingsService, QueryParserService, AutoRepostCronService, DuplicateDetectionService, AvailabilityCheckService, LandlordStatsService],
})
export class ListingsModule {}

import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ListingsController } from './listings.controller';
import { ListingsService } from './listings.service';
import { QueryParserService } from './search/query-parser.service';
import { AutoRepostCronService } from './auto-repost.cron';
import { AccountsModule } from '../accounts/accounts.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [ScheduleModule.forRoot(), AccountsModule, AiModule],
  controllers: [ListingsController],
  providers: [ListingsService, QueryParserService, AutoRepostCronService],
})
export class ListingsModule {}

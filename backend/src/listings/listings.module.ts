import { Module } from '@nestjs/common';
import { ListingsController } from './listings.controller';
import { ListingsService } from './listings.service';
import { QueryParserService } from './search/query-parser.service';
@Module({
  controllers: [ListingsController],
  providers: [ListingsService, QueryParserService],
})
export class ListingsModule {}

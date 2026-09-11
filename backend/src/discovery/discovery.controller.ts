import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DiscoveryService } from './discovery.service';
import { CreateSearchQueryDto, DiscoveryQueryDto } from './dto/search.dto';
@ApiTags('Discovery')
@ApiBearerAuth('JWT-auth')
@Controller()
export class DiscoveryController {
  constructor(private readonly service: DiscoveryService) {}
  @Get('searches')
  @ApiOperation({ summary: 'List my search history and criteria' })
  searches(@CurrentUser('id') id: string, @Query() q: DiscoveryQueryDto) {
    return this.service.searches(id, q);
  }
  @Post('searches')
  @ApiOperation({ summary: 'Save a search query and criteria' })
  createSearch(
    @CurrentUser('id') id: string,
    @Body() dto: CreateSearchQueryDto,
  ) {
    return this.service.createSearch(id, dto);
  }
  @Get('recommendations')
  @ApiOperation({ summary: 'List active listing recommendations for me' })
  recommendations(
    @CurrentUser('id') id: string,
    @Query() q: DiscoveryQueryDto,
  ) {
    return this.service.recommendations(id, q);
  }
}

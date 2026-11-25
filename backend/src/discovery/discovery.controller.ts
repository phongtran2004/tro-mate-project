import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { topAreas } from './areas/top-areas';
import { ListingSnapshotService } from './snapshot/listing-snapshot.service';
import { DiscoveryService } from './discovery.service';
import { CreateSearchQueryDto, DiscoveryQueryDto } from './dto/search.dto';
@ApiTags('Discovery')
@ApiBearerAuth('JWT-auth')
@Controller()
export class DiscoveryController {
  constructor(
    private readonly service: DiscoveryService,
    private readonly snapshots: ListingSnapshotService,
  ) {}

  @Public()
  @Get('discovery/top-areas')
  @ApiOperation({ summary: 'Các tỉnh thành có nhiều tin đang hiển thị nhất, kèm số tin thật và ảnh của một tin ở đó' })
  async topAreas() {
    const snapshot = await this.snapshots.getSnapshot();
    return topAreas(snapshot.candidates, 5);
  }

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

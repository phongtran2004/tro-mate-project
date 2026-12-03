import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { CreateInteractionDto } from '../dto/engagement.dto';
import { RenterActivityListQueryDto, RenterRangeQueryDto } from './dto/renter-activity.dto';
import { InteractionsService } from './interactions.service';
@ApiTags('Listing Interactions')
@ApiBearerAuth('JWT-auth')
@Controller('interactions')
export class InteractionsController {
  constructor(private readonly service: InteractionsService) {}
  @Post() @ApiOperation({ summary: 'Record a listing interaction' }) create(
    @CurrentUser('id') id: string,
    @Body() dto: CreateInteractionDto,
  ) {
    return this.service.create(id, dto);
  }

  @Get('me/renter-overview')
  @ApiOperation({ summary: 'Renter dashboard: viewed rooms, landlord replies and upcoming viewings for a time range' })
  renterOverview(@CurrentUser('id') id: string, @Query() query: RenterRangeQueryDto) {
    return this.service.renterOverview(id, query.range);
  }

  @Get('me/viewed')
  @ApiOperation({ summary: 'Distinct listings the renter viewed in a time range (paginated, latest view first)' })
  viewed(@CurrentUser('id') id: string, @Query() query: RenterActivityListQueryDto) {
    return this.service.viewedListings(id, query.range, query.page, query.limit);
  }

  @Get('me/replies')
  @ApiOperation({ summary: 'Landlord replies to the renter in a time range (answered questions, confirmed/rejected viewings)' })
  replies(@CurrentUser('id') id: string, @Query() query: RenterActivityListQueryDto) {
    return this.service.replies(id, query.range, query.page, query.limit);
  }
}

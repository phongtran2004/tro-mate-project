import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { IdParamDto } from '../../common/dto/id-param.dto';
import { EngagementQueryDto } from '../dto/engagement.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('JWT-auth')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}
  @Get() @ApiOperation({ summary: 'List my notifications' }) findAll(
    @CurrentUser('id') id: string,
    @Query() q: EngagementQueryDto,
  ) {
    return this.service.findAll(id, q);
  }
  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all my notifications as read' })
  markAllRead(@CurrentUser('id') id: string) {
    return this.service.markAllRead(id);
  }
  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one notification as read' })
  markRead(@CurrentUser('id') id: string, @Param() p: IdParamDto) {
    return this.service.markRead(p.id, id);
  }
}

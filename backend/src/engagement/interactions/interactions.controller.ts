import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { CreateInteractionDto } from '../dto/engagement.dto';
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
}

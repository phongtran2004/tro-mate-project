import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { UpsertPreferenceDto } from '../dto/engagement.dto';
import { PreferencesService } from './preferences.service';

@ApiTags('Preferences')
@ApiBearerAuth('JWT-auth')
@Controller('preferences')
export class PreferencesController {
  constructor(private readonly service: PreferencesService) {}
  @Get('me') @ApiOperation({ summary: 'Get my room preferences' }) findMine(
    @CurrentUser('id') id: string,
  ) {
    return this.service.findMine(id);
  }
  @Put('me')
  @ApiOperation({ summary: 'Create or replace my room preferences' })
  upsert(@CurrentUser('id') id: string, @Body() dto: UpsertPreferenceDto) {
    return this.service.upsert(id, dto);
  }
}

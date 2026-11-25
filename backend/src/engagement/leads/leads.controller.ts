import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Public } from '../../auth/decorators/public.decorator';
import { RequirePhoneVerification } from '../../auth/decorators/require-phone-verification.decorator';
import { RequestUser } from '../../auth/interfaces/jwt-payload.interface';
import { IdParamDto } from '../../common/dto/id-param.dto';
import {
  BookViewingDto,
  CreateAppointmentDto,
  CreateLeadDto,
  EngagementQueryDto,
  LeadQueryDto,
  UpdateAppointmentDto,
  UpdateLeadDto,
} from '../dto/engagement.dto';
import { LeadsService } from './leads.service';

@ApiTags('Leads & Appointments')
@ApiBearerAuth('JWT-auth')
@Controller()
export class LeadsController {
  constructor(private readonly service: LeadsService) {}
  @Get('leads') @ApiOperation({ summary: 'List my leads' }) leads(
    @CurrentUser('id') id: string,
    @Query() q: LeadQueryDto,
  ) {
    return this.service.findAll(id, q);
  }
  @Post('leads')
  @ApiOperation({ summary: 'Create or update interest in a listing' })
  createLead(@CurrentUser('id') id: string, @Body() dto: CreateLeadDto) {
    return this.service.create(id, dto);
  }
  @Patch('leads/:id') @ApiOperation({ summary: 'Update my lead' }) updateLead(
    @CurrentUser('id') id: string,
    @Param() p: IdParamDto,
    @Body() dto: UpdateLeadDto,
  ) {
    return this.service.update(p.id, id, dto);
  }
  @Get('appointments')
  @ApiOperation({ summary: 'List appointments visible to me' })
  appointments(
    @CurrentUser() user: RequestUser,
    @Query() q: EngagementQueryDto,
  ) {
    return this.service.appointments(user.id, user.role, q);
  }
  @Public()
  @Get('listings/:listingId/busy-slots')
  @ApiOperation({
    summary: 'Get confirmed busy time-slots for a listing on a specific date',
  })
  getBusySlots(
    @Param('listingId') listingId: string,
    @Query('date') date: string,
  ) {
    return this.service.getBusySlots(listingId, date);
  }

  @RequirePhoneVerification()
  @Post('appointments')
  @ApiOperation({ summary: 'Book a viewing appointment' })
  createAppointment(
    @CurrentUser('id') id: string,
    @Body() dto: CreateAppointmentDto,
  ) {
    return this.service.createAppointment(id, dto);
  }
  @RequirePhoneVerification()
  @Post('appointments/quick')
  @ApiOperation({ summary: 'Book a viewing for a listing in one step (creates the lead if needed)' })
  bookViewing(@CurrentUser('id') id: string, @Body() dto: BookViewingDto) {
    return this.service.bookViewing(id, dto);
  }
  @Patch('appointments/:id')
  @ApiOperation({ summary: 'Update appointment status or schedule' })
  updateAppointment(
    @CurrentUser() user: RequestUser,
    @Param() p: IdParamDto,
    @Body() dto: UpdateAppointmentDto,
  ) {
    return this.service.updateAppointment(p.id, user.id, user.role, dto);
  }
}

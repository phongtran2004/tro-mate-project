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
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { RequestUser } from '../../auth/interfaces/jwt-payload.interface';
import { IdParamDto } from '../../common/dto/id-param.dto';
import {
  CreateReportDto,
  ReportQueryDto,
  ResolveReportDto,
} from '../dto/engagement.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth('JWT-auth')
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}
  @Post() @ApiOperation({ summary: 'Report a listing' }) create(
    @CurrentUser('id') id: string,
    @Body() dto: CreateReportDto,
  ) {
    return this.service.create(id, dto);
  }
  @Get()
  @ApiOperation({ summary: 'List my reports; admin lists all reports' })
  findAll(@CurrentUser() user: RequestUser, @Query() q: ReportQueryDto) {
    return this.service.findAll(user.id, user.role, q);
  }
  @Roles(UserRole.ADMIN)
  @Patch(':id/resolve')
  @ApiOperation({ summary: 'Resolve or reject a report (admin)' })
  resolve(@Param() p: IdParamDto, @Body() dto: ResolveReportDto) {
    return this.service.resolve(p.id, dto);
  }
}

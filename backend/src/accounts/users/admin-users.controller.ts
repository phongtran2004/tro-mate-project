import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../../auth/decorators/roles.decorator';
import { IdParamDto } from '../../common/dto/id-param.dto';
import { UpdateUserStatusDto, UserQueryDto } from '../dto/account.dto';
import { AdminUsersService } from './admin-users.service';
@ApiTags('Admin Users')
@ApiBearerAuth('JWT-auth')
@Roles(UserRole.ADMIN)
@Controller('users')
export class AdminUsersController {
  constructor(private readonly service: AdminUsersService) {}
  @Get() @ApiOperation({ summary: 'List users (admin)' }) findAll(
    @Query() q: UserQueryDto,
  ) {
    return this.service.findAll(q);
  }

  @Get('admin/stats')
  @ApiOperation({ summary: 'Get overview dashboard metrics (admin)' })
  getStats() {
    return this.service.getStats();
  }

  @Get('admin/transactions')
  @ApiOperation({ summary: 'List platform transactions (admin)' })
  getTransactions(@Query() q: any) {
    return this.service.getTransactions(q);
  }

  @Get(':id') @ApiOperation({ summary: 'Get user details (admin)' }) findOne(
    @Param() p: IdParamDto,
  ) {
    return this.service.findOne(p.id);
  }
  @Patch(':id/status')
  @ApiOperation({ summary: 'Change user status (admin)' })
  updateStatus(@Param() p: IdParamDto, @Body() dto: UpdateUserStatusDto) {
    return this.service.updateStatus(p.id, dto);
  }
}

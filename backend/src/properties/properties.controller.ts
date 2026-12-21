import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { RequirePhoneVerification } from '../auth/decorators/require-phone-verification.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { IdParamDto } from '../common/dto/id-param.dto';
import {
  CreatePropertyDto,
  CreateRoomDto,
  PropertyQueryDto,
  UpdatePropertyDto,
  UpdateRoomDto,
} from './dto/property.dto';
import { RoomOccupancyService } from './occupancy/room-occupancy.service';
import { PropertiesService } from './properties.service';

@ApiTags('Properties')
@ApiBearerAuth('JWT-auth')
@Controller('properties')
export class PropertiesController {
  constructor(
    private readonly service: PropertiesService,
    private readonly occupancy: RoomOccupancyService,
  ) {}
  @Public()
  @Get()
  @ApiOperation({ summary: 'Search active properties' })
  findAll(@Query() query: PropertyQueryDto) {
    return this.service.findAll(query);
  }
  @Get('mine')
  @ApiOperation({ summary: 'List properties owned by me' })
  findMine(
    @CurrentUser('id') userId: string,
    @Query() query: PropertyQueryDto,
  ) {
    return this.service.findMine(userId, query);
  }
  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get property and rooms' })
  findOne(@Param() params: IdParamDto) {
    return this.service.findOne(params.id);
  }
  @RequirePhoneVerification()
  @Post()
  @ApiOperation({ summary: 'Create a property' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreatePropertyDto) {
    return this.service.create(userId, dto);
  }
  @RequirePhoneVerification()
  @Patch(':id') update(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdatePropertyDto,
  ) {
    return this.service.update(params.id, user.id, user.role, dto);
  }
  @RequirePhoneVerification()
  @Delete(':id') @HttpCode(200) remove(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.remove(params.id, user.id, user.role);
  }
  @RequirePhoneVerification() @Post(':id/rooms') createRoom(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateRoomDto,
  ) {
    return this.service.createRoom(params.id, user.id, user.role, dto);
  }
  @RequirePhoneVerification()
  @Patch('rooms/:id') updateRoom(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateRoomDto,
  ) {
    return this.service.updateRoom(params.id, user.id, user.role, dto);
  }
  @RequirePhoneVerification()
  @Post('rooms/:id/occupy')
  @HttpCode(200)
  @ApiOperation({ summary: 'Record that a room has been rented (hides its listings, cancels other viewings)' })
  occupyRoom(@Param() params: IdParamDto, @CurrentUser('id') userId: string) {
    return this.occupancy.occupy(params.id, userId);
  }
  @RequirePhoneVerification()
  @Post('rooms/:id/vacate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Record that the tenant has moved out (room becomes vacant again)' })
  vacateRoom(@Param() params: IdParamDto, @CurrentUser('id') userId: string) {
    return this.occupancy.vacate(params.id, userId);
  }
  @RequirePhoneVerification()
  @Delete('rooms/:id') @HttpCode(200) removeRoom(
    @Param() params: IdParamDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.removeRoom(params.id, user.id, user.role);
  }
}

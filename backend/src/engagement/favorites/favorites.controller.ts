import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { IdParamDto } from '../../common/dto/id-param.dto';
import { CreateFavoriteDto, EngagementQueryDto } from '../dto/engagement.dto';
import { FavoritesService } from './favorites.service';

@ApiTags('Favorites')
@ApiBearerAuth('JWT-auth')
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly service: FavoritesService) {}
  @Get() @ApiOperation({ summary: 'List my favorite listings' }) findAll(
    @CurrentUser('id') id: string,
    @Query() query: EngagementQueryDto,
  ) {
    return this.service.findAll(id, query);
  }
  @Post() @ApiOperation({ summary: 'Add a listing to favorites' }) create(
    @CurrentUser('id') id: string,
    @Body() dto: CreateFavoriteDto,
  ) {
    return this.service.create(id, dto);
  }
  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remove a listing from favorites' })
  remove(@CurrentUser('id') id: string, @Param() params: IdParamDto) {
    return this.service.remove(id, params.id);
  }
}

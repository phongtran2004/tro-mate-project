import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpsertPreferenceDto } from '../dto/engagement.dto';

@Injectable()
export class PreferencesService {
  constructor(private readonly prisma: PrismaService) {}
  findMine(userId: string) {
    return this.prisma.userPreference.findUnique({ where: { userId } });
  }
  upsert(userId: string, dto: UpsertPreferenceDto) {
    if (
      dto.minPrice !== undefined &&
      dto.maxPrice !== undefined &&
      dto.minPrice > dto.maxPrice
    )
      throw new BadRequestException('minPrice must not exceed maxPrice');
    return this.prisma.userPreference.upsert({
      where: { userId },
      create: { ...dto, userId },
      update: dto,
    });
  }
}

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
      throw new BadRequestException('Khoảng giá không hợp lệ: Giá tối thiểu không được lớn hơn giá tối đa');
    return this.prisma.userPreference.upsert({
      where: { userId },
      create: { ...dto, userId },
      update: dto,
    });
  }
}
